// Proves the hardening of lib/ai/booking-draft.ts with live calls:
// 1. no token: a clear "No Claude token" message, before anything runs
// 2. a timeout: a clear "took longer than" message, not a crash
// 3. a wrong token: the error never contains the token it was given
// 4. the real token: a typed, Zod-checked draft
// After every case the temporary home folder must be gone.
// The real token is read from .env and never printed.
// Run: npm run test:ai-draft
import { readdir } from 'node:fs/promises'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'

// lib/ai uses extensionless relative imports (for Next). Node's type
// stripping needs the .ts, so retry relative imports with it added.
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context)
    } catch (e) {
      const relative = specifier.startsWith('./') || specifier.startsWith('../')
      if (!relative || /\.[cm]?[jt]s$/.test(specifier)) throw e
      return next(`${specifier}.ts`, context)
    }
  },
})

const { draftFromText, DraftConfigError, DraftTimeoutError } = await import(
  '../../ai/booking-draft.ts'
)

const spaces = [
  { name: 'Room 1', seats: 12 },
  { name: 'Open area', seats: 40 },
]
const today = '2026-12-09'
const text = 'Room 1 for 8 people next Tuesday from 10 to 12.'
const token = process.env.CLAUDE_CODE_OAUTH_TOKEN || undefined

const draftFolders = async () =>
  new Set((await readdir(tmpdir())).filter((n) => n.startsWith('draft-')))

let failed = 0
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`)
  if (!ok) failed++
}

async function run(name: string, opts: Record<string, unknown>) {
  const before = await draftFolders()
  let result: unknown = null
  let error: unknown = null
  try {
    result = await draftFromText({ text, spaces, today, token, ...opts })
  } catch (e) {
    error = e
  }
  // After a timeout the folder is removed once the CLI has exited, a moment
  // after the caller got its answer, so wait up to 15 seconds for it.
  let left: string[] = []
  for (let i = 0; i < 30; i++) {
    left = [...(await draftFolders())].filter((n) => !before.has(n))
    if (left.length === 0) break
    await new Promise((r) => setTimeout(r, 500))
  }
  check(`${name}: temporary home removed`, left.length === 0, left.join(', '))
  return { result, error }
}

// 1. No token.
{
  const { error } = await run('no token', { token: undefined })
  check(
    'no token: clear message',
    error instanceof DraftConfigError &&
      error.message.startsWith('No Claude token.'),
    error instanceof Error ? error.message : String(error)
  )
}

if (!token) {
  console.log('SKIP  cases 2 to 4: no CLAUDE_CODE_OAUTH_TOKEN in .env')
} else {
  // 2. Timeout: far too short for any model call.
  {
    const { error } = await run('timeout', { timeoutMs: 1500 })
    check(
      'timeout: clear message',
      error instanceof DraftTimeoutError &&
        error.message === 'The draft took longer than 2 seconds. Try again.',
      error instanceof Error ? error.message : String(error)
    )
  }

  // 3. A wrong token must never come back in the error text.
  {
    const fake = `sk-ant-oat01-proof-${crypto.randomUUID()}`
    const { result, error } = await run('wrong token', {
      token: fake,
      timeoutMs: 30_000,
    })
    const message = error instanceof Error ? error.message : ''
    check('wrong token: refused', result === null && error !== null)
    check('wrong token: not in the error', !message.includes(fake))
  }

  // 4. The real token gives a typed draft.
  {
    const { result, error } = await run('real token', {})
    const draft = (result as { draft?: Record<string, unknown> } | null)?.draft
    check(
      'real token: draft',
      draft?.space === 'Room 1' &&
        draft?.date === '2026-12-15' &&
        draft?.start === '10:00' &&
        draft?.end === '12:00' &&
        draft?.people === 8,
      error instanceof Error ? error.message : JSON.stringify(draft)
    )
  }
}

console.log(failed ? `${failed} check(s) failed` : 'All checks passed')
process.exit(failed ? 1 : 0)
