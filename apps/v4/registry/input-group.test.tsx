import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { useForm } from "react-hook-form"
import { describe, expect, it } from "vitest"

import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/registry/new-york-v4/ui/form"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupTextarea,
} from "@/registry/new-york-v4/ui/input-group"

function extractTag(html: string, pattern: RegExp): string {
  const match = html.match(pattern)
  if (!match) {
    throw new Error(`Could not find tag matching ${pattern} in:\n${html}`)
  }
  return match[0]
}

function getAttr(tag: string, name: string): string | undefined {
  const match = tag.match(new RegExp(`\\b${name}="([^"]*)"`))
  return match?.[1]
}

describe("InputGroup + FormControl", () => {
  it("forwards id and ARIA attributes from FormControl wrapping InputGroup to InputGroupInput", () => {
    function Demo() {
      const form = useForm({
        defaultValues: { password: "" },
        errors: {
          password: { type: "manual", message: "Password is required" },
        },
      })

      return (
        <Form {...form}>
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <InputGroup>
                    <InputGroupInput {...field} type="password" />
                    <InputGroupAddon align="inline-end">Toggle</InputGroupAddon>
                  </InputGroup>
                </FormControl>
                <FormDescription>Enter a strong password.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </Form>
      )
    }

    const html = renderToStaticMarkup(<Demo />)
    const labelTag = extractTag(html, /<label\b[^>]*>/)
    const groupTag = extractTag(html, /<div\b[^>]*role="group"[^>]*>/)
    const inputTag = extractTag(html, /<input\b[^>]*>/)
    const descriptionTag = extractTag(
      html,
      /<p\b[^>]*data-slot="form-description"[^>]*>/
    )
    const messageTag = extractTag(
      html,
      /<p\b[^>]*data-slot="form-message"[^>]*>/
    )

    const labelFor = getAttr(labelTag, "for")
    expect(labelFor).toBeTruthy()

    expect(getAttr(groupTag, "data-slot")).toBe("input-group")
    expect(getAttr(groupTag, "id")).toBeUndefined()
    expect(getAttr(groupTag, "aria-invalid")).toBeUndefined()
    expect(getAttr(groupTag, "aria-describedby")).toBeUndefined()

    expect(getAttr(inputTag, "data-slot")).toBe("input-group-control")
    expect(getAttr(inputTag, "id")).toBe(labelFor)
    expect(getAttr(inputTag, "aria-invalid")).toBe("true")
    expect(getAttr(inputTag, "aria-describedby")).toBe(
      `${getAttr(descriptionTag, "id")} ${getAttr(messageTag, "id")}`
    )
  })

  it("forwards id and ARIA attributes from FormControl wrapping InputGroup to InputGroupTextarea", () => {
    function Demo() {
      const form = useForm({
        defaultValues: { bio: "" },
        errors: { bio: { type: "manual", message: "Bio is required" } },
      })

      return (
        <Form {...form}>
          <FormField
            control={form.control}
            name="bio"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Bio</FormLabel>
                <FormControl>
                  <InputGroup>
                    <InputGroupTextarea {...field} />
                  </InputGroup>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </Form>
      )
    }

    const html = renderToStaticMarkup(<Demo />)
    const labelTag = extractTag(html, /<label\b[^>]*>/)
    const groupTag = extractTag(html, /<div\b[^>]*role="group"[^>]*>/)
    const textareaTag = extractTag(html, /<textarea\b[^>]*>/)

    expect(getAttr(groupTag, "data-slot")).toBe("input-group")
    expect(getAttr(groupTag, "id")).toBeUndefined()
    expect(getAttr(groupTag, "aria-invalid")).toBeUndefined()

    expect(getAttr(textareaTag, "data-slot")).toBe("input-group-control")
    expect(getAttr(textareaTag, "id")).toBe(getAttr(labelTag, "for"))
    expect(getAttr(textareaTag, "aria-invalid")).toBe("true")
  })

  it("preserves data-slot=input-group-control when FormControl wraps InputGroupInput directly", () => {
    function Demo() {
      const form = useForm({
        defaultValues: { username: "" },
      })

      return (
        <Form {...form}>
          <FormField
            control={form.control}
            name="username"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Username</FormLabel>
                <InputGroup>
                  <FormControl>
                    <InputGroupInput {...field} />
                  </FormControl>
                </InputGroup>
              </FormItem>
            )}
          />
        </Form>
      )
    }

    const html = renderToStaticMarkup(<Demo />)
    const labelTag = extractTag(html, /<label\b[^>]*>/)
    const inputTag = extractTag(html, /<input\b[^>]*>/)

    expect(getAttr(inputTag, "data-slot")).toBe("input-group-control")
    expect(getAttr(inputTag, "id")).toBe(getAttr(labelTag, "for"))
  })

  it("keeps id and ARIA props on the group container when not wrapped in FormControl", () => {
    const html = renderToStaticMarkup(
      <InputGroup id="search-group" aria-describedby="hint" aria-invalid="true">
        <InputGroupInput id="search-input" />
      </InputGroup>
    )
    const groupTag = extractTag(html, /<div\b[^>]*role="group"[^>]*>/)
    const inputTag = extractTag(html, /<input\b[^>]*>/)

    expect(getAttr(groupTag, "id")).toBe("search-group")
    expect(getAttr(groupTag, "aria-describedby")).toBe("hint")
    expect(getAttr(groupTag, "aria-invalid")).toBe("true")
    expect(getAttr(inputTag, "id")).toBe("search-input")
    expect(getAttr(inputTag, "data-slot")).toBe("input-group-control")
  })
})
