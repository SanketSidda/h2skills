import { useState } from 'react'
import { Calendar, Check, Clock, Copy, MessageCircle, Sparkles, Trash2 } from 'lucide-react'
import { apiFetch } from '../api'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export default function WeekPlan({ vendor, token, onVendorUpdated, showToast }) {
  const [selectedDays, setSelectedDays] = useState(['Tue', 'Thu', 'Sat'])
  const [generating, setGenerating] = useState(false)
  const [busyPostId, setBusyPostId] = useState(null)

  const weekPlan = vendor?.week_plan || []

  function toggleDay(day) {
    setSelectedDays((prev) => {
      if (prev.includes(day)) {
        return prev.length > 1 ? prev.filter((d) => d !== day) : prev
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), day]
      }
      return [...prev, day]
    })
  }

  async function handleGenerateWeek() {
    setGenerating(true)
    try {
      const res = await apiFetch(
        `/api/vendors/${vendor.id}/generate-week-plan`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ days: selectedDays }),
        },
        token
      )
      if (!res.ok) throw new Error('Could not generate week plan')
      const data = await res.json()
      onVendorUpdated({ ...vendor, week_plan: data.week_plan || [] })
      showToast('3-post week ready!')
    } catch {
      showToast('Could not generate week plan')
    } finally {
      setGenerating(false)
    }
  }

  async function handleTogglePosted(post) {
    setBusyPostId(post.id)
    try {
      const res = await apiFetch(
        `/api/vendors/${vendor.id}/week-plan/${post.id}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ posted: !post.posted }),
        },
        token
      )
      if (!res.ok) throw new Error('Failed to update')
      const data = await res.json()
      onVendorUpdated({ ...vendor, week_plan: data.week_plan || [] })
      showToast(!post.posted ? 'Marked as posted!' : 'Marked as upcoming')
    } catch {
      showToast('Could not update post status')
    } finally {
      setBusyPostId(null)
    }
  }

  async function handleRemovePost(postId) {
    setBusyPostId(postId)
    try {
      const res = await apiFetch(
        `/api/vendors/${vendor.id}/week-plan/${postId}`,
        { method: 'DELETE' },
        token
      )
      if (!res.ok) throw new Error('Failed to remove')
      const data = await res.json()
      onVendorUpdated({ ...vendor, week_plan: data.week_plan || [] })
      showToast('Removed')
    } catch {
      showToast('Could not remove post')
    } finally {
      setBusyPostId(null)
    }
  }

  async function handleCopy(post) {
    const text = [post.headline, post.caption].filter(Boolean).join('\n\n')
    try {
      await navigator.clipboard.writeText(text)
      showToast('Copied!')
    } catch {
      showToast('Copy failed — select text manually')
    }
  }

  return (
    <div className="space-y-4">
      {/* Step 1 & 2: Pick Slow Days + Generate */}
      <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm space-y-3">
        <div>
          <h1 className="text-lg font-bold text-stone-900">Weekly Mini-Plan</h1>
          <p className="text-xs text-stone-500">
            Tap 2–3 slow days for {vendor.name} and get ready-to-copy posts.
          </p>
        </div>

        <div role="group" aria-label="Select slow days" className="flex flex-wrap gap-1.5">
          {DAYS.map((day) => {
            const active = selectedDays.includes(day)
            return (
              <button
                key={day}
                type="button"
                aria-pressed={active}
                onClick={() => toggleDay(day)}
                className={`min-h-[44px] min-w-[46px] px-3 rounded-xl text-xs font-semibold border transition ${
                  active
                    ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                    : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                }`}
              >
                {day}
              </button>
            )
          })}
        </div>

        <button
          type="button"
          onClick={handleGenerateWeek}
          disabled={generating}
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition disabled:opacity-60"
        >
          <Sparkles className="w-4 h-4" />
          {generating ? 'Planning your week...' : 'Generate 3-Post Week'}
        </button>
      </div>

      {/* Loading Skeletons */}
      {generating && (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm animate-pulse space-y-2.5"
            >
              <div className="flex gap-2">
                <div className="h-5 w-14 bg-stone-200 rounded-full" />
                <div className="h-5 w-20 bg-stone-100 rounded-full" />
              </div>
              <div className="h-4 w-2/3 bg-stone-200 rounded" />
              <div className="h-12 w-full bg-stone-100 rounded-xl" />
            </div>
          ))}
        </div>
      )}

      {/* Scheduled & Saved Posts */}
      {!generating && weekPlan.length === 0 && (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center space-y-2">
          <Calendar className="w-7 h-7 text-emerald-600 mx-auto" />
          <p className="text-sm font-semibold text-stone-800">
            No posts scheduled yet
          </p>
          <p className="text-xs text-stone-500">
            Tap &ldquo;Generate 3-Post Week&rdquo; above or save a post from the
            Promo tab.
          </p>
        </div>
      )}

      {!generating && weekPlan.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold uppercase tracking-wide text-stone-500">
              Your Schedule ({weekPlan.length})
            </span>
            <span className="text-xs text-stone-500">
              {weekPlan.filter((p) => p.posted).length} posted
            </span>
          </div>

          {weekPlan.map((post) => (
            <div
              key={post.id}
              className={`rounded-2xl border p-4 shadow-sm space-y-3 transition ${
                post.posted
                  ? 'border-emerald-200 bg-emerald-50/40'
                  : 'border-stone-200/80 bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-stone-900 text-white">
                    {post.day}
                  </span>
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/60">
                    {post.channel}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs text-stone-500">
                  <Clock className="w-3.5 h-3.5 text-emerald-600" />
                  {post.best_time || '3:30 PM'}
                </span>
              </div>

              <div>
                {post.headline && (
                  <h3 className="text-sm font-bold text-stone-900">
                    {post.headline}
                  </h3>
                )}
                <p className="text-sm text-stone-700 mt-1 leading-relaxed">
                  {post.caption}
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-stone-100">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-label={`Copy ${post.day} ${post.channel} post`}
                    onClick={() => handleCopy(post)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(post.caption || '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Share ${post.day} ${post.channel} post on WhatsApp`}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold transition"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    Share on WhatsApp
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={Boolean(post.posted)}
                    disabled={busyPostId === post.id}
                    onClick={() => handleTogglePosted(post)}
                    className={`min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition ${
                      post.posted
                        ? 'border-emerald-600 bg-emerald-100 text-emerald-800'
                        : 'border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-800'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    {post.posted ? 'Posted ✓' : 'Mark Posted'}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${post.day} ${post.channel} post`}
                    disabled={busyPostId === post.id}
                    onClick={() => handleRemovePost(post.id)}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-400 hover:text-red-600 hover:border-red-200 transition"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
