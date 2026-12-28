"use client"

import * as React from "react"
import { toast } from "sonner"

import { Button } from "@/styles/radix-nova/ui/button"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/styles/radix-nova/ui/drawer"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/styles/radix-nova/ui/field"
import { Input } from "@/styles/radix-nova/ui/input"

const fields = [
  { name: "name", label: "Full name", autoComplete: "name" },
  { name: "street", label: "Street address", autoComplete: "address-line1" },
  { name: "city", label: "City", autoComplete: "address-level2" },
  { name: "postalCode", label: "Postal code", autoComplete: "postal-code" },
]

function keepInputVisible(container: HTMLDivElement | null) {
  if (!container) {
    return
  }

  const observer = new ResizeObserver(() => {
    container.querySelector("input:focus")?.scrollIntoView({ block: "nearest" })
  })
  observer.observe(container)
  return () => observer.disconnect()
}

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
      <DrawerTrigger asChild>
        <Button variant="outline">Add address</Button>
      </DrawerTrigger>
      <DrawerContent>
        <form
          className="mx-auto flex min-h-0 w-full max-w-md flex-col"
          onSubmit={handleSubmit}
          noValidate
        >
          <DrawerHeader className="shrink-0 pb-0">
            <DrawerTitle>Delivery address</DrawerTitle>
            <DrawerDescription>All fields are required.</DrawerDescription>
          </DrawerHeader>
          <div
            ref={keepInputVisible}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4"
          >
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
          <DrawerFooter className="shrink-0 flex-row pt-0">
            <DrawerClose asChild>
              <Button type="button" variant="outline" className="flex-1">
                Cancel
              </Button>
            </DrawerClose>
            <Button type="submit" className="flex-1">
              Save address
            </Button>
          </DrawerFooter>
        </form>
      </DrawerContent>
    </Drawer>
  )
}
