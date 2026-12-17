#!/usr/bin/env node

import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const tapeArgs = process.argv.slice(2)
const quiet = tapeArgs.includes('--quiet')
const args = tapeArgs.filter(arg => arg !== '--quiet')

const env = {
  ...process.env,
  FORCE_COLOR: '1',
}

const tape = spawn('tape', args, { env })

const formatter = spawn(
  process.execPath,
  [
    fileURLToPath(new URL('./lib/tap-pretty-with-errors/bin/tap-pretty', import.meta.url)),
    ...(quiet ? ['--quiet'] : []),
  ],
  { env }
)

tape.stdout.pipe(formatter.stdin)
tape.stderr.pipe(process.stderr)

formatter.stdout.pipe(process.stdout)
formatter.stderr.pipe(process.stderr)

function waitForClose(child) {
  return new Promise((resolve, reject) => {
    child.on('error', reject)
    child.on('close', code => resolve(code ?? 1))
  })
}

try {
  const [tapeExitCode, formatterExitCode] = await Promise.all([
    waitForClose(tape),
    waitForClose(formatter),
  ])

  if (tapeExitCode !== 0 || formatterExitCode !== 0) {
    process.exitCode = 1
  }
} catch (error) {
  console.error(error)
  process.exitCode = 1
}
