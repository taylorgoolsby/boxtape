
#!/usr/bin/env node

import { spawn } from 'child_process'

const tapeArgs = process.argv.slice(2)
const quiet = tapeArgs.includes('--quiet')
const args = tapeArgs.filter((arg) => arg !== '--quiet')

const env = {
  ...process.env,
  FORCE_COLOR: '1',
}

const tape = spawn('tape', args, { env })

const formatter = spawn(
  'tap-pretty',
  quiet ? ['--quiet'] : [],
  { env }
)

tape.stdout.pipe(formatter.stdin)
tape.stderr.pipe(process.stderr)

formatter.stdout.pipe(process.stdout)
formatter.stderr.pipe(process.stderr)

let tapeExitCode = 0
let formatterExitCode = 0

tape.on('error', (error) => {
  console.error(error)
  process.exitCode = 1
})

formatter.on('error', (error) => {
  console.error(error)
  process.exitCode = 1
})

tape.on('close', (code) => {
  tapeExitCode = code ?? 1
})

formatter.on('close', (code) => {
  formatterExitCode = code ?? 1

  if (tapeExitCode !== 0 || formatterExitCode !== 0) {
    process.exitCode = 1
  }
})
