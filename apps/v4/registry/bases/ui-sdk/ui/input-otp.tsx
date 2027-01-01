"use client"

import * as React from "react"
import * as OTPInputPrimitive from "@ui-sdk/react/otp-input"
import { cn } from "cn"

import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const REGEXP_ONLY_DIGITS = /^\d+$/
const REGEXP_ONLY_CHARS = /^[a-zA-Z]+$/
const REGEXP_ONLY_DIGITS_AND_CHARS = /^[a-zA-Z0-9]+$/

function InputOTP({
  className,
  containerClassName,
  ...props
}: React.ComponentProps<typeof OTPInputPrimitive.OTPInput> & {
  containerClassName?: string
}) {
  return (
    <OTPInputPrimitive.OTPInput
      className={cn(
        "cn-input-otp flex items-center has-disabled:opacity-50 data-disabled:cursor-not-allowed data-disabled:opacity-50",
        containerClassName,
        className
      )}
      {...props}
    />
  )
}

function InputOTPGroup({
  className,
  ...props
}: React.ComponentProps<typeof OTPInputPrimitive.OTPInputGroup>) {
  return (
    <OTPInputPrimitive.OTPInputGroup
      className={cn("cn-input-otp-group flex items-center", className)}
      {...props}
    />
  )
}

function InputOTPSlot({
  className,
  ...props
}: React.ComponentProps<typeof OTPInputPrimitive.OTPInputSlot>) {
  return (
    <OTPInputPrimitive.OTPInputSlot
      className={cn(
        "cn-input-otp-slot relative flex items-center justify-center data-[active=true]:z-10",
        className
      )}
      render={(slotProps, state) => (
        <div {...slotProps} data-active={state.active ? "true" : undefined} />
      )}
      {...props}
    >
      {(state) => (
        <>
          {state.char}
          {state.hasFakeCaret && (
            <div className="cn-input-otp-caret pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="cn-input-otp-caret-line" />
            </div>
          )}
        </>
      )}
    </OTPInputPrimitive.OTPInputSlot>
  )
}

function InputOTPSeparator({
  ...props
}: React.ComponentProps<typeof OTPInputPrimitive.OTPInputSeparator>) {
  return (
    <OTPInputPrimitive.OTPInputSeparator
      className="cn-input-otp-separator flex items-center"
      {...props}
    >
      <IconPlaceholder
        lucide="MinusIcon"
        tabler="IconMinus"
        hugeicons="MinusSignIcon"
        phosphor="MinusIcon"
        remixicon="RiSubtractLine"
        qingicon="QiCharMinusL"
      />
    </OTPInputPrimitive.OTPInputSeparator>
  )
}

export {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
  InputOTPSeparator,
  REGEXP_ONLY_CHARS,
  REGEXP_ONLY_DIGITS,
  REGEXP_ONLY_DIGITS_AND_CHARS,
}
