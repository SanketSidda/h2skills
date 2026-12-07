import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Clock,
  Copy,
  MessageCircle,
  Scissors,
  Sparkles,
  Users,
} from 'lucide-react'
import { apiFetch } from '../api'

const STEPS = [
  { id: 1, label: '1. Offer' },
  { id: 2, label: '2. Vibe' },
  { id: 3, label: '3. Share' },
]

const TONES = ['Warm & Cozy', 'Fun & Punny', 'Short & Punchy']
const LANGUAGES = ['English', 'Hinglish', 'Hindi']
const CHANNELS = ['WhatsApp', 'Instagram', 'Google Maps']

export default function PromoFlow({
  vendor,
  token,
  prefillOffer,
  onClearPrefill,
  onVendorUpdated,
  showToast,
}) {
  const [step, setStep] = useState(1)

  // Step 1 state
  const [selectedProduct, setSelectedProduct] = useState('')
  const [customItem, setCustomItem] = useState('')
  const [offerText, setOfferText] = useState('')
  const [loadingSuggestions, setLoadingSuggestions] = useState(false)
  const [suggestions, setSuggestions] = useState([])

  // Step 2 state
  const [tone, setTone] = useState('Warm & Cozy')
  const [language, setLanguage] = useState('English')
  const [selectedChannels, setSelectedChannels] = useState(['WhatsApp', 'Instagram'])

  // Step 3 state
  const [loadingPosts, setLoadingPosts] = useState(false)
  const [posts, setPosts] = useState([])
  const [shorteningIdx, setShorteningIdx] = useState(null)
  const [savingIdx, setSavingIdx] = useState(null)

  useEffect(() => {
    const firstProduct = vendor?.products?.[0]?.name || ''
    setSelectedProduct(firstProduct)
    setCustomItem('')
    setOfferText('')
    setSuggestions([])
    setPosts([])
    setLanguage('English')
    setStep(1)
  }, [vendor?.id])

  useEffect(() => {
    if (prefillOffer) {
      setOfferText(prefillOffer)
      setStep(1)
      if (onClearPrefill) onClearPrefill()
    }
  }, [prefillOffer, onClearPrefill])

  const activeItemName = customItem.trim() || selectedProduct || 'House Special'

  async function handleSuggestOffer() {
    setLoadingSuggestions(true)
    try {
      const res = await apiFetch(
        '/api/suggest-offer',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            vendor_id: vendor.id,
            product_name: activeItemName,
          }),
        },
        token
      )
      if (!res.ok) throw new Error('Could not load suggestions')
      const data = await res.json()
      setSuggestions(data.suggestions || [])
    } catch {
      showToast('Could not load AI suggestions')
    } finally {
      setLoadingSuggestions(false)
    }
  }

  function toggleChannel(ch) {
    setSelectedChannels((prev) => {
      if (prev.includes(ch)) {
        return prev.length > 1 ? prev.filter((c) => c !== ch) : prev
      }
      return [...prev, ch]
    })
  }

  async function handleGeneratePosts() {
    setStep(3)
    setLoadingPosts(true)
    try {
      const res = await apiFetch(
        '/api/generate-promo',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            vendor_id: vendor.id,
            offer: offerText.trim() || `${activeItemName} — special neighborhood deal today`,
            tone,
            language,
            channels: selectedChannels,
          }),
        },
        token
      )
      if (!res.ok) throw new Error('Could not generate posts')
      const data = await res.json()
      setPosts(data.posts || [])
    } catch {
      showToast('Could not generate posts')
    } finally {
      setLoadingPosts(false)
    }
  }

  async function handleMakeShorter(idx) {
    const post = posts[idx]
    if (!post) return
    setShorteningIdx(idx)
    try {
      const res = await apiFetch(
        '/api/generate-promo',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            vendor_id: vendor.id,
            offer: offerText.trim() || activeItemName,
            tone,
            language,
            channels: [post.channel || 'WhatsApp'],
            shorter: true,
            caption: post.caption,
          }),
        },
        token
      )
      if (!res.ok) throw new Error('Failed to shorten')
      const data = await res.json()
      const shortened = data.posts?.[0]
      if (shortened) {
        setPosts((prev) => prev.map((p, i) => (i === idx ? shortened : p)))
        showToast('Shortened!')
      }
    } catch {
      showToast('Could not shorten post')
    } finally {
      setShorteningIdx(null)
    }
  }

  async function handleSaveToWeekPlan(idx) {
    const post = posts[idx]
    if (!post) return
    setSavingIdx(idx)
    try {
      const res = await apiFetch(
        `/api/vendors/${vendor.id}/week-plan`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            day: 'Thu',
            channel: post.channel || 'WhatsApp',
            headline: post.headline,
            caption: post.caption,
            best_time: post.best_time || '3:30 PM',
          }),
        },
        token
      )
      if (!res.ok) throw new Error('Failed to save')
      const savedEntry = await res.json()
      onVendorUpdated({
        ...vendor,
        week_plan: [...(vendor.week_plan || []), savedEntry],
      })
      showToast('Saved!')
    } catch {
      showToast('Could not save to Week Plan')
    } finally {
      setSavingIdx(null)
    }
  }

  async function handleCopyPost(post) {
    const tags = Array.isArray(post.hashtags) ? post.hashtags.join(' ') : ''
    const text = [post.headline, post.caption, tags].filter(Boolean).join('\n\n')
    try {
      await navigator.clipboard.writeText(text)
      showToast('Copied!')
    } catch {
      showToast('Copy failed — select text manually')
    }
  }

  return (
    <div className="space-y-4">
      {/* 3-Step Progress Pill Bar */}
      <div className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-2xl">
        {STEPS.map((s) => {
          const isActive = step === s.id
          const isPast = step > s.id
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                if (s.id < step) setStep(s.id)
              }}
              className={`flex-1 min-h-[40px] rounded-xl text-xs font-semibold transition ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : isPast
                    ? 'bg-white text-emerald-700'
                    : 'text-stone-500'
              }`}
            >
              {s.label}
            </button>
          )
        })}
      </div>

      {/* STEP 1: Pick Item & Offer */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm space-y-3">
            <div>
              <h2 className="text-base font-bold text-stone-900">
                What do you want to promote?
              </h2>
              <p className="text-xs text-stone-500">
                Pick an item from your shop or type a quick one below.
              </p>
            </div>

            {vendor.products?.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {vendor.products.map((item) => {
                  const active = !customItem.trim() && selectedProduct === item.name
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedProduct(item.name)
                        setCustomItem('')
                      }}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition text-left ${
                        active
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      {item.name} · ₹{item.price}
                    </button>
                  )
                })}
              </div>
            )}

            <div className="space-y-1">
              <label htmlFor="promo-custom-item" className="block text-xs font-medium text-stone-700">
                Or type a quick item
              </label>
              <input
                id="promo-custom-item"
                type="text"
                placeholder="Or type a quick item (e.g. Cold Brew Bottle)"
                value={customItem}
                onChange={(e) => setCustomItem(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <button
              type="button"
              onClick={handleSuggestOffer}
              disabled={loadingSuggestions}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 text-sm font-semibold transition disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4 text-emerald-600" />
              {loadingSuggestions ? 'Thinking of deals...' : 'Suggest Audience & Offer'}
            </button>
          </div>

          {/* AI Loading Skeleton */}
          {loadingSuggestions && (
            <div className="space-y-2.5">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm animate-pulse space-y-2"
                >
                  <div className="h-4 w-1/2 bg-stone-200 rounded-full" />
                  <div className="h-4 w-3/4 bg-stone-200 rounded" />
                  <div className="h-3 w-full bg-stone-100 rounded" />
                </div>
              ))}
            </div>
          )}

          {/* Customer Groups + Tappable Offer Cards */}
          {!loadingSuggestions && suggestions.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-600">
                <Users className="w-4 h-4 text-emerald-600" />
                Who this brings in (tap a deal to use it):
              </div>

              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((s, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200/70"
                  >
                    {s.customer_group}
                  </span>
                ))}
              </div>

              <div className="space-y-2.5">
                {suggestions.map((s, i) => {
                  const chosen = offerText === s.offer_title
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setOfferText(s.offer_title)}
                      className={`w-full text-left rounded-2xl border p-3.5 shadow-sm transition ${
                        chosen
                          ? 'border-emerald-600 bg-emerald-50/70'
                          : 'border-stone-200/80 bg-white hover:border-emerald-300'
                      }`}
                    >
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                        {s.customer_group}
                      </p>
                      <p className="text-sm font-bold text-stone-900 mt-0.5">
                        {s.offer_title}
                      </p>
                      <p className="text-xs text-stone-600 mt-1">{s.why_it_works}</p>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Offer Input + Next */}
          <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm space-y-3">
            <label htmlFor="promo-offer-text" className="block text-xs font-semibold text-stone-700">
              Your deal in plain words
            </label>
            <input
              id="promo-offer-text"
              type="text"
              placeholder={`e.g. ₹149 ${activeItemName} combo from 2–5 PM`}
              value={offerText}
              onChange={(e) => setOfferText(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition"
            >
              Next: Pick Vibe
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Vibe & Channels */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm space-y-4">
            <div>
              <h2 className="text-base font-bold text-stone-900">
                How should it sound?
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Pick a vibe that feels like your shop.
              </p>
              <div className="flex flex-wrap gap-2 mt-3">
                {TONES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={tone === t}
                    onClick={() => setTone(t)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold border transition ${
                      tone === t
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-stone-100">
              <h2 className="text-base font-bold text-stone-900">
                Which language works best?
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Pick the language your neighborhood customers read most.
              </p>
              <div role="group" aria-label="Post language" className="flex flex-wrap gap-2 mt-3">
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    aria-pressed={language === lang}
                    onClick={() => setLanguage(lang)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold border transition ${
                      language === lang
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-stone-100">
              <h2 className="text-base font-bold text-stone-900">
                Where will you post it?
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Pick one or more places your regulars check.
              </p>
              <div className="flex flex-wrap gap-2 mt-3">
                {CHANNELS.map((ch) => {
                  const selected = selectedChannels.includes(ch)
                  return (
                    <button
                      key={ch}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleChannel(ch)}
                      className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold border transition ${
                        selected
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      {ch}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="min-h-[44px] px-4 rounded-xl border border-stone-200 bg-white text-sm font-semibold text-stone-700 hover:bg-stone-50 inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <button
              type="button"
              onClick={handleGeneratePosts}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition"
            >
              <Sparkles className="w-4 h-4" />
              Create My Posts
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Ready to Share */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-stone-900">Ready to Share</h2>
              <p className="text-xs text-stone-500">
                Copy a post, shorten it, or save it for later this week.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="min-h-[44px] px-3 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              Edit Vibe
            </button>
          </div>

          {loadingPosts && (
            <div className="space-y-3">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm animate-pulse space-y-3"
                >
                  <div className="flex justify-between">
                    <div className="h-5 w-24 bg-stone-200 rounded-full" />
                    <div className="h-5 w-28 bg-stone-100 rounded-full" />
                  </div>
                  <div className="h-4 w-2/3 bg-stone-200 rounded" />
                  <div className="h-14 w-full bg-stone-100 rounded-xl" />
                </div>
              ))}
            </div>
          )}

          {!loadingPosts &&
            posts.map((post, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200/60">
                    {post.channel || selectedChannels[idx] || 'WhatsApp'}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-stone-100 text-stone-600">
                    <Clock className="w-3.5 h-3.5 text-emerald-600" />
                    {post.best_time || 'Today at 3:30 PM'}
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-stone-900">
                    {post.headline}
                  </h3>
                  <p className="text-sm text-stone-700 mt-1.5 whitespace-pre-line leading-relaxed">
                    {post.caption}
                  </p>
                  {Array.isArray(post.hashtags) && post.hashtags.length > 0 && (
                    <p className="text-xs font-medium text-emerald-700 mt-2">
                      {post.hashtags.join(' ')}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-stone-100">
                  <button
                    type="button"
                    aria-label={`Copy ${post.channel || 'promo'} post`}
                    onClick={() => handleCopyPost(post)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(post.caption || '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Share ${post.channel || 'promo'} post on WhatsApp`}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold transition"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    Share on WhatsApp
                  </a>
                  <button
                    type="button"
                    aria-label={`Save ${post.channel || 'promo'} post to Week Plan`}
                    disabled={savingIdx === idx}
                    onClick={() => handleSaveToWeekPlan(idx)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-800 text-xs font-semibold transition disabled:opacity-60"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    {savingIdx === idx ? 'Saving...' : 'Save to Plan'}
                  </button>
                  <button
                    type="button"
                    aria-label={`Make ${post.channel || 'promo'} post shorter`}
                    disabled={shorteningIdx === idx}
                    onClick={() => handleMakeShorter(idx)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-800 text-xs font-semibold transition disabled:opacity-60"
                  >
                    <Scissors className="w-3.5 h-3.5 text-stone-600" aria-hidden="true" />
                    {shorteningIdx === idx ? '...' : 'Shorter'}
                  </button>
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  )
}
