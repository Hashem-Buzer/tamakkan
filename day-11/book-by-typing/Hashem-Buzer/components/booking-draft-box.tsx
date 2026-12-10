'use client'

import { useMutation } from '@tanstack/react-query'
import { useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { ApiError, type BookingDraft, draftBooking } from '@/lib/api'
import { apiErrorMessage, fieldErrorMessage } from '@/lib/i18n'
import { useT } from '@/lib/i18n/client'

/** The same cap as the server (server/routers/booking-draft.ts). */
const maxLength = 500

/** What the box hands to the booking form. Nothing here books anything. */
export type DraftFill = {
  /** The matched active space, or null when no space matched. */
  spaceId: string | null
  /** YYYY-MM-DD, or null when the sentence gave no date. */
  date: string | null
  /** Times and people as one line for the note, or '' when there are none. */
  noteLine: string
  /** The line this box wrote last time, so a second draft replaces it. */
  previousNoteLine: string
}

type MissingKey = 'space' | 'date' | 'start' | 'end' | 'people'

/**
 * The model writes missing items in English ("end time", "number of
 * people"). Known ones get a key, so they can be shown in Arabic too.
 */
function missingKey(item: string): MissingKey | null {
  const text = item.toLowerCase()
  if (/people|person|guest|attendee|how many|number/.test(text)) return 'people'
  if (/start|from|begin/.test(text)) return 'start'
  if (/end|until|finish/.test(text)) return 'end'
  if (/space|room|area|seat|desk/.test(text)) return 'space'
  if (/date|day/.test(text)) return 'date'
  return null
}

/** HH:MM, without seconds. */
function shortTime(time: string) {
  return time.slice(0, 5)
}

/**
 * Puts the draft's line into the note. Text the subscriber typed stays; the
 * line from an earlier draft is replaced rather than added twice.
 */
export function mergeNote(
  current: string,
  previousLine: string,
  nextLine: string
) {
  if (previousLine && current.includes(previousLine))
    return current.replace(previousLine, nextLine).trim()
  if (!nextLine) return current
  const kept = current.trimEnd()
  return kept ? `${kept}\n${nextLine}` : nextLine
}

/**
 * "Type your booking": a sentence goes to POST /api/bookings/draft and the
 * answer fills the booking form below through onFill. It never submits the
 * form. The subscriber checks it and presses Book, and POST /api/bookings
 * still checks the date and the capacity.
 */
export function BookingDraftBox({
  onFill,
}: {
  onFill: (fill: DraftFill) => void
}) {
  const t = useT('home')
  const tc = useT('common')
  const id = useId()
  const textId = `${id}-text`
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const [text, setText] = useState('')
  const [emptyError, setEmptyError] = useState(false)
  const lastNoteLine = useRef('')

  /** Times and people as one line of the note, skipping what is null. */
  function noteLine(draft: BookingDraft) {
    const parts: string[] = []
    const start = draft.start ? shortTime(draft.start) : null
    const end = draft.end ? shortTime(draft.end) : null
    if (start && end) parts.push(t('draft.timeRange', { start, end }))
    else if (start) parts.push(t('draft.from', { time: start }))
    else if (end) parts.push(t('draft.until', { time: end }))
    if (draft.people) parts.push(t.plural('draft.people', draft.people))
    return parts.join(t('draft.noteSeparator'))
  }

  const draft = useMutation({
    mutationFn: draftBooking,
    onSuccess: (result) => {
      const line = noteLine(result.draft)
      onFill({
        spaceId: result.spaceId,
        date: result.draft.date,
        noteLine: line,
        previousNoteLine: lastNoteLine.current,
      })
      if (line) lastNoteLine.current = line
    },
  })

  // What is still missing: the model's list, plus a space it named that is
  // not one of ours and a date it could not read.
  const missing: string[] = []
  if (draft.isSuccess) {
    const { draft: result, spaceId } = draft.data
    const items = [...result.missing]
    if (!spaceId) items.push('space')
    if (!result.date) items.push('date')
    for (const item of items) {
      const key = missingKey(item)
      const label = key ? t(`draft.missing.${key}`) : item.trim()
      if (label && !missing.includes(label)) missing.push(label)
    }
  }

  const error = draft.error instanceof ApiError ? draft.error : null
  // FieldErrors is typed for the booking form; this route sends { text }.
  const fieldErrors = (
    error?.fieldErrors as Record<string, string[] | undefined> | undefined
  )?.text
  const textErrors = emptyError
    ? [{ message: tc('errors.fields.draftEmpty') }]
    : fieldErrors?.map((message) => ({
        message: fieldErrorMessage(tc, message),
      }))
  const invalid = Boolean(textErrors?.length)

  return (
    <form
      className="flex flex-col gap-(--rhythm-3) border-b border-(--rule) pb-(--rhythm-4)"
      onSubmit={(event) => {
        event.preventDefault()
        if (draft.isPending) return
        if (!text.trim()) {
          setEmptyError(true)
          return
        }
        draft.mutate(text.trim())
      }}
      noValidate
    >
      <Field data-invalid={invalid}>
        <FieldLabel htmlFor={textId}>{t('draft.label')}</FieldLabel>
        <FieldDescription id={hintId}>{t('draft.hint')}</FieldDescription>
        <Textarea
          id={textId}
          name="draft"
          maxLength={maxLength}
          className="rounded-3xl px-(--rhythm-4) py-(--rhythm-3)"
          placeholder={t('draft.placeholder')}
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            setEmptyError(false)
          }}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${hintId} ${errorId}` : hintId}
        />
        {invalid && <FieldError id={errorId} errors={textErrors} />}
      </Field>

      <Button
        type="submit"
        variant="outline"
        disabled={draft.isPending}
        aria-busy={draft.isPending}
        className="press h-11 w-full rounded-full px-(--rhythm-4) text-sm font-medium sm:w-auto sm:self-start"
      >
        {draft.isPending ? t('draft.filling') : t('draft.fill')}
      </Button>

      {/* Field errors show on the textarea; everything else shows here. */}
      {error && error.status !== 400 && (
        <p role="alert" className="text-sm text-destructive">
          {apiErrorMessage(tc, error)}
        </p>
      )}
      {draft.isError && !error && (
        <p role="alert" className="text-sm text-destructive">
          {tc('errors.generic')}
        </p>
      )}

      <div role="status" className="flex flex-col gap-(--rhythm-1) text-sm">
        {draft.isSuccess && (
          <>
            <p className="text-foreground">{t('draft.filled')}</p>
            {missing.length > 0 && (
              <p className="text-muted-foreground">
                {t('draft.pleaseAdd', {
                  items: missing.join(t('draft.listSeparator')),
                })}
              </p>
            )}
            <p className="text-muted-foreground">{t('draft.check')}</p>
          </>
        )}
      </div>
    </form>
  )
}
