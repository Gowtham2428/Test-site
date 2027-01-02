import { useState, type FormEvent } from 'react'
import { api } from './lib/api'

export default function PurchaseReview({ productId, name }: { productId: string; name: string }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      await api.reviews.create(productId, Number(form.get('rating')), String(form.get('comment')).trim())
      setSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit your review')
    } finally {
      setBusy(false)
    }
  }

  if (sent) return <p role="status">Review submitted for approval.</p>
  return <div className="purchase-review">
    <button type="button" aria-expanded={open} disabled={busy} onClick={() => setOpen(!open)}>
      {open ? 'Close review form' : 'Write a review'}
    </button>
    {open && <form aria-label={'Review ' + name} onSubmit={submit}>
      <label>Rating<select required name="rating" defaultValue="">
        <option value="" disabled>Select a rating</option>
        {[1,2,3,4,5].map(stars => <option key={stars} value={stars}>{stars} / 5</option>)}
      </select></label>
      <label>Your review<textarea required minLength={3} maxLength={2000} name="comment" rows={3}/></label>
      {error && <p role="alert">{error}</p>}
      <button className="button button-dark" disabled={busy}>{busy ? 'Submitting…' : 'Submit review'}</button>
    </form>}
  </div>
}
