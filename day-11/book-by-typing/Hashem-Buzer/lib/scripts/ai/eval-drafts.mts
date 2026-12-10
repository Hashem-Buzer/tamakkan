// Cycle 2 eval for the booking drafter in lib/ai/booking-draft.ts.
// Runs the ten fixture sentences in booking-requests-10.json (a copy of the
// course's day-11 file) through draftFromText, one at a time, and scores the
// five fields space, date, start, end and people as the fixture says:
// - a wrong value is 1 error
// - a value where the right answer is null is 1 error, counted as a guess
// - null where the right answer has a value is 1 error, counted as a miss
// The wording of missing is ignored. A request that throws scores 5 errors.
//
// Uses CLAUDE_CODE_OAUTH_TOKEN from .env when set. Without it, the CLI uses
// the Claude Code login already on this machine (useLocalLogin, eval only).
// The token is never printed.
//
// Run:  npm run eval:drafts -- [label]       writes docs/ai/eval-runs/<label>.json
//       npm run eval:drafts -- --dry         scores the right answers against
//                                            themselves, no model call, 0 errors
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { registerHooks } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// lib/ai imports './booking-draft-schema' without an extension, as the app
// (bundled by Next) expects. Node's type stripping needs the extension, so
// retry relative imports from inside the repo with .ts added.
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

type Field = 'space' | 'date' | 'start' | 'end' | 'people'
type Value = string | number | null
type Answer = Record<Field, Value>
type Verdict = 'ok' | 'wrong' | 'guess' | 'miss' | 'fail'

type Fixture = {
  today: string
  spaces: { name: string; seats: number }[]
  requests: { id: string; text: string; right: Answer; trap: string }[]
}

type Usage = {
  inputTokens: number
  outputTokens: number
  costUsd?: number
  durationMs: number
  model?: string
}

type Row = {
  id: string
  text: string
  right: Answer
  draft: Answer | null
  verdicts: Record<Field, Verdict>
  errors: number
  usage: Usage | null
  failure?: string
}

const fields: Field[] = ['space', 'date', 'start', 'end', 'people']
const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..', '..')

const args = process.argv.slice(2)
const dry = args.includes('--dry')
const label = (args.find((a) => !a.startsWith('--')) ?? (dry ? 'dry' : 'run'))
  .replace(/[^\w.-]/g, '-')
  .slice(0, 80)

const fixture: Fixture = JSON.parse(
  await readFile(join(here, 'booking-requests-10.json'), 'utf8')
)

function verdict(right: Value, got: Value): Verdict {
  if (right === got) return 'ok'
  if (right === null) return 'guess'
  if (got === null) return 'miss'
  return 'wrong'
}

function score(right: Answer, draft: Answer | null) {
  const verdicts = {} as Record<Field, Verdict>
  for (const f of fields) {
    verdicts[f] = draft ? verdict(right[f], draft[f]) : 'fail'
  }
  const errors = fields.filter((f) => verdicts[f] !== 'ok').length
  return { verdicts, errors }
}

const token = process.env.CLAUDE_CODE_OAUTH_TOKEN || undefined
const mode = dry
  ? 'dry (right answers scored against themselves, no model call)'
  : token
    ? 'token (CLAUDE_CODE_OAUTH_TOKEN from .env)'
    : 'local login (no token in .env, using this machine’s Claude Code login)'
console.log(`eval-drafts: ${fixture.requests.length} requests, mode: ${mode}`)
console.log(`today: ${fixture.today}, label: ${label}`)

// Imported after the hook above is in place. Also proves in dry mode that the
// module loads under plain node.
const { draftFromText } = await import('../../ai/booking-draft.ts')

const rows: Row[] = []
for (const req of fixture.requests) {
  let draft: Answer | null = null
  let usage: Usage | null = null
  let failure: string | undefined
  if (dry) {
    draft = { ...req.right }
  } else {
    try {
      const result = await draftFromText({
        text: req.text,
        token,
        spaces: fixture.spaces,
        today: fixture.today,
        useLocalLogin: !token,
      })
      draft = result.draft
      usage = result.usage
    } catch (e) {
      // draftFromText already scrubs the token from its errors.
      const name = e instanceof Error ? e.name : 'Error'
      const message = e instanceof Error ? e.message : String(e)
      failure = `${name}: ${message}`
      console.log(`${req.id} failed: ${failure}`)
    }
  }
  rows.push({
    id: req.id,
    text: req.text,
    right: req.right,
    draft,
    ...score(req.right, draft),
    usage,
    failure,
  })
}

// Table: one line per request.
const mark = (v: Verdict) => (v === 'ok' ? 'ok' : `x ${v}`)
const widths = [4, ...fields.map(() => 8), 6]
const line = (cells: string[]) =>
  cells.map((c, i) => c.padEnd(widths[i])).join(' ')
console.log('')
console.log(line(['id', ...fields, 'errors']))
for (const r of rows) {
  console.log(
    line([r.id, ...fields.map((f) => mark(r.verdicts[f])), String(r.errors)])
  )
}

const count = (v: Verdict) =>
  rows.reduce((n, r) => n + fields.filter((f) => r.verdicts[f] === v).length, 0)
const used = rows.flatMap((r) => (r.usage ? [r.usage] : []))
const totals = {
  errors: rows.reduce((n, r) => n + r.errors, 0),
  wrong: count('wrong'),
  guesses: count('guess'),
  misses: count('miss'),
  failedRequests: rows.filter((r) => r.failure).length,
  inputTokens: used.reduce((n, u) => n + u.inputTokens, 0),
  outputTokens: used.reduce((n, u) => n + u.outputTokens, 0),
  costUsd: used.reduce((n, u) => n + (u.costUsd ?? 0), 0),
  avgMs: used.length
    ? Math.round(used.reduce((n, u) => n + u.durationMs, 0) / used.length)
    : 0,
}

console.log('')
console.log(
  `errors: ${totals.errors} (wrong ${totals.wrong}, guesses ${totals.guesses}, misses ${totals.misses}, failed requests ${totals.failedRequests})`
)
console.log(
  `tokens: ${totals.inputTokens + totals.outputTokens} (${totals.inputTokens} in / ${totals.outputTokens} out)`
)
console.log(`cost: $${totals.costUsd.toFixed(4)}, avg: ${totals.avgMs} ms`)

const outDir = join(root, 'docs', 'ai', 'eval-runs')
await mkdir(outDir, { recursive: true })
const outFile = join(outDir, `${label}.json`)
const report = {
  label,
  mode: dry ? 'dry' : token ? 'token' : 'local-login',
  model: used.find((u) => u.model)?.model ?? null,
  ranAt: new Date().toISOString(),
  today: fixture.today,
  totals,
  rows,
}
await writeFile(outFile, `${JSON.stringify(report, null, 2)}\n`)
console.log(`written: ${outFile}`)
