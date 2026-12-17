"use client"

import * as React from "react"
import { ArrowUpIcon, MicIcon, MicOffIcon, SquareIcon } from "lucide-react"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
  InputGroupTextarea,
} from "@/styles/aria-rhea/ui/input-group"
import { Spinner } from "@/styles/aria-rhea/ui/spinner"

type DictationStatus =
  | "idle"
  | "listening"
  | "transcribing"
  | "error"
  | "blocked"

type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult:
    | ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void)
    | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike

const SILENCE_TIMEOUT = 30_000
const SILENCE_LEVEL = 0.02
const STOP_TIMEOUT = 3_000
const FALLBACK_ERRORS = ["network", "not-allowed", "service-not-allowed"]
const BAR_WEIGHTS = [0.6, 1, 0.8, 0.5]

const statusText: Record<DictationStatus, string> = {
  idle: "",
  listening: "Listening...",
  transcribing: "Transcribing...",
  error: "Something went wrong. Try again.",
  blocked: "Microphone blocked. Allow it in your browser settings.",
}

function getSpeechRecognition() {
  const scope = window as typeof window & {
    SpeechRecognition?: SpeechRecognitionConstructor
    webkitSpeechRecognition?: SpeechRecognitionConstructor
  }
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition
}

async function transcribe(audio: Blob) {
  const response = await fetch("/api/transcribe", {
    method: "POST",
    body: audio,
  })
  if (!response.ok) {
    throw new Error("Transcription failed")
  }
  const { text } = (await response.json()) as { text: string }
  return text
}

function join(...parts: string[]) {
  return parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ")
}

// Put the transcript after the words that were there when recording started, and
// before anything typed since.
function insertTranscript(current: string, base: string, transcript: string) {
  if (!transcript.trim()) {
    return current
  }
  const index = current.startsWith(base) ? base.length : current.length
  const typed = current.slice(index).trimStart()
  return join(current.slice(0, index), transcript) + (typed && ` ${typed}`)
}

function getLevel(samples: Float32Array) {
  let sum = 0
  for (const sample of samples) {
    sum += sample ** 2
  }
  return Math.sqrt(sum / samples.length)
}

async function isSilent(audio: Blob) {
  try {
    const context = new OfflineAudioContext(1, 1, 44_100)
    const buffer = await context.decodeAudioData(await audio.arrayBuffer())
    const samples = buffer.getChannelData(0)
    for (let index = 0; index < samples.length; index += 256) {
      if (getLevel(samples.subarray(index, index + 256)) > SILENCE_LEVEL) {
        return false
      }
    }
    return true
  } catch {
    // If the browser can't decode the clip, let the route decide.
    return false
  }
}

function useDictation(setText: React.Dispatch<React.SetStateAction<string>>) {
  const [status, setStatus] = React.useState<DictationStatus>("idle")
  const activeRef = React.useRef(false)
  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null)
  const recorderRef = React.useRef<MediaRecorder | null>(null)
  const streamRef = React.useRef<Promise<MediaStream> | null>(null)
  const audioContextRef = React.useRef<AudioContext | null>(null)
  const frameRef = React.useRef(0)
  const silenceRef = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const barsRef = React.useRef<(HTMLSpanElement | null)[]>([])

  function getStream() {
    streamRef.current ??= navigator.mediaDevices.getUserMedia({ audio: true })
    return streamRef.current
  }

  function release() {
    cancelAnimationFrame(frameRef.current)
    clearTimeout(silenceRef.current)
    audioContextRef.current?.close()
    audioContextRef.current = null
    streamRef.current?.then(
      (stream) => stream.getTracks().forEach((track) => track.stop()),
      () => {}
    )
    streamRef.current = null
  }

  function resetSilence() {
    clearTimeout(silenceRef.current)
    silenceRef.current = setTimeout(stop, SILENCE_TIMEOUT)
  }

  function fail(error: unknown) {
    activeRef.current = false
    recognitionRef.current = null
    recorderRef.current = null
    release()
    const blocked =
      error instanceof DOMException &&
      (error.name === "NotAllowedError" || error.name === "SecurityError")
    setStatus(blocked ? "blocked" : "error")
  }

  function watchLevel(stream: MediaStream) {
    if (!activeRef.current || audioContextRef.current) {
      return
    }

    const context = new AudioContext()
    const analyser = context.createAnalyser()
    analyser.fftSize = 256
    context.createMediaStreamSource(stream).connect(analyser)
    audioContextRef.current = context

    const samples = new Float32Array(analyser.fftSize)
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches

    const tick = () => {
      analyser.getFloatTimeDomainData(samples)
      const level = getLevel(samples)

      if (level > SILENCE_LEVEL) {
        resetSilence()
      }
      if (!reducedMotion) {
        barsRef.current.forEach((bar, index) => {
          const scale = Math.min(1, 0.3 + level * 8 * BAR_WEIGHTS[index])
          bar?.style.setProperty("scale", `1 ${scale}`)
        })
      }
      frameRef.current = requestAnimationFrame(tick)
    }
    tick()
  }

  async function startRecorder(base: string) {
    let stream: MediaStream
    try {
      stream = await getStream()
    } catch (error) {
      fail(error)
      return
    }

    if (!activeRef.current) {
      release()
      return
    }

    watchLevel(stream)
    const recorder = new MediaRecorder(stream)
    const chunks: Blob[] = []
    recorder.ondataavailable = (event) => chunks.push(event.data)
    recorder.onstop = async () => {
      release()
      setStatus("transcribing")
      const audio = new Blob(chunks, { type: recorder.mimeType })
      try {
        if (audio.size > 0 && !(await isSilent(audio))) {
          const transcript = await transcribe(audio)
          setText((current) => insertTranscript(current, base, transcript))
        }
        setStatus("idle")
      } catch {
        setStatus("error")
      }
    }
    recorderRef.current = recorder
    recorder.start()
    resetSilence()
  }

  function startSpeech(
    Recognition: SpeechRecognitionConstructor,
    base: string
  ) {
    const recognition = new Recognition()
    recognition.lang = document.documentElement.lang || navigator.language
    recognition.continuous = true
    recognition.interimResults = true

    let committed = base
    let latest = base

    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) {
        return
      }
      let transcript = ""
      for (let index = 0; index < event.results.length; index++) {
        transcript += event.results[index][0].transcript
      }
      latest = join(committed, transcript)
      setText(latest)
      if (activeRef.current) {
        resetSilence()
      }
    }
    recognition.onerror = (event) => {
      if (
        recognitionRef.current !== recognition ||
        event.error === "no-speech"
      ) {
        return
      }
      recognitionRef.current = null
      if (activeRef.current && FALLBACK_ERRORS.includes(event.error)) {
        startRecorder(latest)
      } else {
        fail(event.error)
      }
    }
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) {
        return
      }
      if (!activeRef.current) {
        recognitionRef.current = null
        cancelSpeech()
        return
      }
      committed = latest
      try {
        recognition.start()
      } catch {
        cancelSpeech()
      }
    }

    recognitionRef.current = recognition
    recognition.start()
    resetSilence()
  }

  function start(base: string) {
    if (activeRef.current) {
      return
    }

    activeRef.current = true
    setStatus("listening")

    const Recognition = getSpeechRecognition()
    if (Recognition) {
      try {
        startSpeech(Recognition, base)
        getStream().then(watchLevel, () => {})
        return
      } catch {
        recognitionRef.current = null
      }
    }
    startRecorder(base)
  }

  function cancelSpeech() {
    activeRef.current = false
    const recognition = recognitionRef.current
    // Clear the ref first so a late `end` event can't restart recognition.
    recognitionRef.current = null
    recognition?.abort()
    release()
    setStatus("idle")
  }

  function stop() {
    if (!activeRef.current) {
      return
    }

    activeRef.current = false

    if (recognitionRef.current) {
      // Unlike `abort()`, `stop()` still delivers the last words before `end`.
      release()
      setStatus("transcribing")
      recognitionRef.current.stop()
      silenceRef.current = setTimeout(cancelSpeech, STOP_TIMEOUT)
      return
    }

    const recorder = recorderRef.current
    recorderRef.current = null
    if (recorder && recorder.state !== "inactive") {
      recorder.stop()
    } else {
      release()
      setStatus("idle")
    }
  }

  // Typing takes over: late speech results must not overwrite the typed text.
  function interrupt() {
    if (recognitionRef.current) {
      cancelSpeech()
    } else if (activeRef.current) {
      stop()
    } else {
      setStatus((current) => (current === "transcribing" ? current : "idle"))
    }
  }

  React.useEffect(() => {
    return () => {
      activeRef.current = false
      const recognition = recognitionRef.current
      // Clear the ref first so a late `end` event can't restart recognition.
      recognitionRef.current = null
      recognition?.abort()
      if (recorderRef.current) {
        recorderRef.current.onstop = null
        recorderRef.current.stop()
      }
      release()
    }
  }, [])

  return { status, start, stop, interrupt, barsRef }
}

export function PromptInputVoice() {
  const [text, setText] = React.useState("")
  const formRef = React.useRef<HTMLFormElement>(null)
  const actionRef = React.useRef<HTMLButtonElement>(null)
  const dictation = useDictation(setText)
  const listening = dictation.status === "listening"
  const transcribing = dictation.status === "transcribing"
  const canSend = text.trim().length > 0 && !listening && !transcribing
  const canRetry =
    canSend && (dictation.status === "error" || dictation.status === "blocked")

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSend) {
      dictation.stop()
      return
    }

    dictation.interrupt()
    setText("")
  }

  function onAction() {
    if (listening) {
      dictation.stop()
    } else if (canSend) {
      formRef.current?.requestSubmit()
    } else if (!transcribing) {
      dictation.start(text)
    }
  }

  function onRetry() {
    dictation.start(text)
    // The retry button unmounts, so keep focus in the form.
    actionRef.current?.focus()
  }

  return (
    <div className="mx-auto w-full max-w-lg py-6">
      <form
        ref={formRef}
        onSubmit={onSubmit}
        onKeyDown={(event) => {
          if (event.key === "Escape" && listening) {
            event.preventDefault()
            dictation.stop()
          }
        }}
      >
        <InputGroup>
          <InputGroupTextarea
            value={text}
            onChange={(event) => {
              dictation.interrupt()
              setText(
                typeof event === "string" ? event : event.currentTarget.value
              )
            }}
            placeholder="Ask the agent to change your code..."
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault()
                formRef.current?.requestSubmit()
              }
            }}
            className="p-3"
          />
          <InputGroupAddon align="block-end">
            <InputGroupText aria-live="polite" className="ml-auto text-xs">
              {listening && (
                <span aria-hidden className="flex h-4 items-center gap-0.5">
                  {BAR_WEIGHTS.map((_, index) => (
                    <span
                      key={index}
                      ref={(bar) => {
                        dictation.barsRef.current[index] = bar
                      }}
                      className="h-full w-0.5 scale-y-30 rounded-full bg-primary transition-[scale] duration-75"
                    />
                  ))}
                </span>
              )}
              {statusText[dictation.status]}
            </InputGroupText>
            {canRetry && (
              <InputGroupButton
                size="icon-sm"
                variant="outline"
                className="rounded-full"
                aria-label="Start dictation"
                onPress={onRetry}
              >
                <MicIcon />
              </InputGroupButton>
            )}
            <InputGroupButton
              ref={actionRef}
              size="icon-sm"
              variant={canSend || listening ? "default" : "outline"}
              className="rounded-full aria-disabled:opacity-50"
              isPending={transcribing}
              aria-label={
                canSend
                  ? "Send"
                  : listening
                    ? "Stop dictation"
                    : transcribing
                      ? "Transcribing"
                      : "Start dictation"
              }
              onPress={onAction}
            >
              {canSend ? (
                <ArrowUpIcon />
              ) : listening ? (
                <SquareIcon className="fill-current" />
              ) : transcribing ? (
                <Spinner />
              ) : dictation.status === "blocked" ? (
                <MicOffIcon />
              ) : (
                <MicIcon />
              )}
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </form>
    </div>
  )
}
