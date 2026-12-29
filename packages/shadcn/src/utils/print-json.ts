// Printing JSON and exiting straight away loses the tail of the payload when
// stdout is a pipe: `process.exit()` does not wait for the write to drain, so
// anything past the pipe buffer is dropped. Commands that print JSON for
// machines await this before they exit.
export function printJson(value: unknown) {
  return writeStdout(`${JSON.stringify(value, null, 2)}\n`)
}

export function writeStdout(data: string) {
  return new Promise<void>((resolve, reject) => {
    process.stdout.write(data, (error) => {
      if (error) {
        reject(error)
        return
      }

      resolve()
    })
  })
}
