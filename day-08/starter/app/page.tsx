'use client'

import { type FormEvent, useState } from 'react'

// The starting state. Two problems, both fixed today:
// 1. The booking is saved in localStorage: only this browser can see it,
//    so reception never sees it and two people can take the last seat.
// 2. The API answers 200 to everything, so the form always says "booked".
const spaces = [
  { id: 'open-seat', name: 'Open seat' },
  { id: 'fixed-desk', name: 'Fixed desk' },
  { id: 'meeting-room', name: 'Meeting room' },
]

export default function BookPage() {
  const [booked, setBooked] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))

    const saved = JSON.parse(localStorage.getItem('bookings') ?? '[]')
    localStorage.setItem('bookings', JSON.stringify([...saved, values]))

    await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    })
    setBooked(true)
  }

  if (booked) return <p>Booked! Show your QR at reception.</p>

  return (
    <form onSubmit={onSubmit} style={{ display: 'grid', gap: 12 }}>
      <h1>Book a space</h1>
      <label>
        Full name
        <input name="name" style={{ display: 'block', width: '100%' }} />
      </label>
      <label>
        Email
        <input name="email" style={{ display: 'block', width: '100%' }} />
      </label>
      <label>
        Space
        <select name="spaceId" style={{ display: 'block', width: '100%' }}>
          {spaces.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Date
        <input
          name="date"
          type="date"
          style={{ display: 'block', width: '100%' }}
        />
      </label>
      <button type="submit">Book</button>
    </form>
  )
}
