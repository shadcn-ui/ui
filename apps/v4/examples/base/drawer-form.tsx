"use client"

import * as React from "react"
import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer"
import { toast } from "sonner"

import { Button } from "@/styles/base-rhea/ui/button"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/styles/base-rhea/ui/drawer"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/styles/base-rhea/ui/field"
import { Input } from "@/styles/base-rhea/ui/input"

const fields = [
  { name: "name", label: "Full name", autoComplete: "name" },
  { name: "street", label: "Street address", autoComplete: "address-line1" },
  { name: "city", label: "City", autoComplete: "address-level2" },
  { name: "postalCode", label: "Postal code", autoComplete: "postal-code" },
]

export function DrawerForm() {
  const [open, setOpen] = React.useState(false)
  const [errors, setErrors] = React.useState<string[]>([])

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const invalid = Array.from(
      event.currentTarget.querySelectorAll<HTMLInputElement>("input:invalid")
    )

    if (invalid.length) {
      setErrors(invalid.map((input) => input.name))
      // Wait for the inline errors to take up space before scrolling.
      requestAnimationFrame(() => {
        invalid[0].focus()
        invalid[0].scrollIntoView({ block: "center" })
      })
      return
    }

    setOpen(false)
    toast("Delivery address saved")
  }

  return (
    <Drawer
      open={open}
      onOpenChange={(open) => {
        setOpen(open)
        setErrors([])
      }}
    >
      <DrawerTrigger render={<Button variant="outline" />}>
        Add address
      </DrawerTrigger>
      <DrawerPrimitive.VirtualKeyboardProvider>
        <DrawerContent
          style={{
            bottom: "var(--drawer-keyboard-inset, 0px)",
            maxHeight:
              "calc(100dvh - var(--drawer-keyboard-inset, 0px) - 2rem)",
          }}
        >
          <form
            className="mx-auto flex min-h-0 w-full max-w-md flex-col"
            onSubmit={handleSubmit}
            noValidate
          >
            <DrawerHeader className="shrink-0 pb-0">
              <DrawerTitle>Delivery address</DrawerTitle>
              <DrawerDescription>All fields are required.</DrawerDescription>
            </DrawerHeader>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
              <FieldGroup className="gap-4">
                {fields.map(({ name, label, autoComplete }) => {
                  const id = `drawer-${name}`
                  const invalid = errors.includes(name)

                  return (
                    <Field key={name} data-invalid={invalid}>
                      <FieldLabel htmlFor={id}>{label}</FieldLabel>
                      <Input
                        id={id}
                        name={name}
                        autoComplete={autoComplete}
                        required
                        aria-invalid={invalid}
                        aria-describedby={invalid ? `${id}-error` : undefined}
                        className="scroll-mb-10 text-base md:text-sm"
                        onChange={(event) => {
                          if (invalid && event.target.validity.valid) {
                            setErrors((errors) =>
                              errors.filter((field) => field !== name)
                            )
                          }
                        }}
                      />
                      {invalid && (
                        <FieldError id={`${id}-error`}>
                          Enter your {label.toLowerCase()}.
                        </FieldError>
                      )}
                    </Field>
                  )
                })}
              </FieldGroup>
            </div>
            <DrawerFooter
              className="shrink-0 flex-row pt-0"
              onPointerDownCapture={(event) => {
                // Keep the keyboard from moving the button before the tap completes.
                if (event.pointerType === "touch") {
                  event.preventDefault()
                }
              }}
            >
              <DrawerClose
                render={
                  <Button type="button" variant="outline" className="flex-1" />
                }
              >
                Cancel
              </DrawerClose>
              <Button type="submit" className="flex-1">
                Save address
              </Button>
            </DrawerFooter>
          </form>
        </DrawerContent>
      </DrawerPrimitive.VirtualKeyboardProvider>
    </Drawer>
  )
}
