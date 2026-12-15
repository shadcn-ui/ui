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
  abort: () => void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike

const SILENCE_TIMEOUT = 30_000
const SILENCE_LEVEL = 0.02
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

    const samples = new Uint8Array(analyser.fftSize)
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches

    const tick = () => {
      analyser.getByteTimeDomainData(samples)
      let sum = 0
      for (const sample of samples) {
        sum += ((sample - 128) / 128) ** 2
      }
      const level = Math.sqrt(sum / samples.length)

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

  async function startRecorder() {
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
      const audio = new Blob(chunks, { type: recorder.mimeType })
      if (audio.size === 0) {
        setStatus("idle")
        return
      }

      setStatus("transcribing")
      try {
        const transcript = await transcribe(audio)
        setText((current) => join(current, transcript))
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
      resetSilence()
    }
    recognition.onerror = (event) => {
      if (
        recognitionRef.current !== recognition ||
        event.error === "no-speech"
      ) {
        return
      }
      recognitionRef.current = null
      if (FALLBACK_ERRORS.includes(event.error)) {
        startRecorder()
      } else {
        fail(event.error)
      }
    }
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) {
        return
      }
      committed = latest
      try {
        recognition.start()
      } catch {
        stop()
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
    startRecorder()
  }

  function stop() {
    if (!activeRef.current) {
      return
    }

    activeRef.current = false
    recognitionRef.current?.abort()
    recognitionRef.current = null

    const recorder = recorderRef.current
    recorderRef.current = null
    if (recorder && recorder.state !== "inactive") {
      recorder.stop()
    } else {
      release()
      setStatus("idle")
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

  return { status, start, stop, barsRef }
}

export function PromptInputVoice() {
  const [text, setText] = React.useState("")
  const formRef = React.useRef<HTMLFormElement>(null)
  const dictation = useDictation(setText)
  const listening = dictation.status === "listening"
  const transcribing = dictation.status === "transcribing"
  const canSend = text.trim().length > 0 && !listening && !transcribing

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    dictation.stop()
    if (!canSend) {
      return
    }

    setText("")
  }

  function onAction() {
    if (listening) {
      dictation.stop()
    } else if (!canSend) {
      dictation.start(text)
    }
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
              dictation.stop()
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
            <InputGroupButton
              type={canSend ? "submit" : "button"}
              size="icon-sm"
              variant={canSend || listening ? "default" : "outline"}
              className="rounded-full"
              isDisabled={transcribing}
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
