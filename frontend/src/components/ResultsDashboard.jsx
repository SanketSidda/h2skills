import { useEffect, useState } from 'react'
import {
  ArrowRight,
  BarChart3,
  Eye,
  MousePointerClick,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react'
import { apiFetch } from '../api'

export default function ResultsDashboard({ vendor, token, onUseIdea, showToast }) {
  const campaigns = vendor?.campaigns || []
  const [viewMode, setViewMode] = useState('analytics')
  const [selectedIdx, setSelectedIdx] = useState(0)
  const [summary, setSummary] = useState(null)
  const [loadingSummary, setLoadingSummary] = useState(true)
  const [loadingTips, setLoadingTips] = useState(false)
  const [tips, setTips] = useState([])

  useEffect(() => {
    setSelectedIdx(0)
    setTips([])
    setLoadingSummary(true)

    let cancelled = false
    apiFetch(`/api/vendors/${vendor.id}/analytics-summary`, {}, token)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setSummary(data)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingSummary(false)
      })

    return () => {
      cancelled = true
    }
  }, [vendor?.id])

  const totals = summary?.totals || { views: 0, clicks: 0, redemptions: 0 }
  const segments = summary?.customer_segments || []
  const activeCampaign = campaigns[selectedIdx] || {
    title: `${vendor.name} Recent Promo`,
    channel: summary?.top_channel || 'WhatsApp',
    metrics: totals,
  }

  async function handleSuggestImprovements() {
    setLoadingTips(true)
    try {
      const res = await apiFetch(
        '/api/improve-campaign',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            vendor_id: vendor.id,
            campaign: activeCampaign,
          }),
        },
        token
      )
      if (!res.ok) throw new Error('Could not get AI tips')
      const data = await res.json()
      setTips(data.tips || [])
    } catch {
      showToast('Could not load improvement tips')
    } finally {
      setLoadingTips(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-stone-900">Results & Insights</h1>
        <p className="text-xs text-stone-500">
          Plain-English numbers and buyer groups for {vendor.name}.
        </p>
      </div>

      {/* 2-Pill Sub-Tab Switcher */}
      <div role="tablist" aria-label="Results view" className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-2xl">
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'analytics'}
          onClick={() => setViewMode('analytics')}
          className={`flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition ${
            viewMode === 'analytics'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <BarChart3 className="w-4 h-4" aria-hidden="true" />
          Performance Analytics
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'segments'}
          onClick={() => setViewMode('segments')}
          className={`flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition ${
            viewMode === 'segments'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Users className="w-4 h-4" aria-hidden="true" />
          Customer Segments
        </button>
      </div>

      {/* TAB 1: PERFORMANCE ANALYTICS */}
      {viewMode === 'analytics' && (
        <div className="space-y-4">
          {/* Plain-English Insight Banner */}
          {loadingSummary ? (
            <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm animate-pulse">
              <div className="h-4 w-5/6 bg-stone-200 rounded" />
            </div>
          ) : (
            summary?.plain_english_summary && (
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-3.5 text-xs font-medium text-emerald-950 leading-relaxed">
                {summary.plain_english_summary}
              </div>
            )
          )}

          {/* 3-Metric Overview */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-stone-200/80 bg-white p-3.5 shadow-sm">
              <div className="w-7 h-7 rounded-lg bg-stone-100 flex items-center justify-center mb-2">
                <Eye className="w-4 h-4 text-stone-600" />
              </div>
              <p className="text-xl font-bold text-stone-900">{totals.views}</p>
              <p className="text-[11px] font-semibold text-stone-600">Views</p>
              <p className="text-[10px] text-stone-400">People reached</p>
            </div>

            <div className="rounded-2xl border border-stone-200/80 bg-white p-3.5 shadow-sm">
              <div className="w-7 h-7 rounded-lg bg-emerald-50 flex items-center justify-center mb-2">
                <MousePointerClick className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-xl font-bold text-stone-900">{totals.clicks}</p>
              <p className="text-[11px] font-semibold text-stone-600">Clicks</p>
              <p className="text-[10px] text-stone-400">
                {summary?.taps_per_100_viewers ?? 0} per 100 views
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 shadow-sm">
              <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center mb-2">
                <Ticket className="w-4 h-4 text-emerald-700" />
              </div>
              <p className="text-xl font-bold text-emerald-800">
                {totals.redemptions}
              </p>
              <p className="text-[11px] font-semibold text-emerald-800">
                Redemptions
              </p>
              <p className="text-[10px] text-emerald-700/80">Deals used</p>
            </div>
          </div>

          {/* Python-Generated Chart Card */}
          <div className="rounded-2xl border border-stone-200/80 bg-white p-3.5 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-stone-800">
                Channel Breakdown
              </h2>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-stone-100 text-stone-600 border border-stone-200">
                Generated by Python (matplotlib)
              </span>
            </div>
            <img
              src={`/api/vendors/${vendor.id}/analytics-chart.png?v=${vendor.campaigns?.length || 0}${
                token ? `&token=${encodeURIComponent(token)}` : ''
              }`}
              alt={`Bar chart comparing Views, Clicks, and Deals Used across marketing channels for ${vendor.name}`}
              className="w-full h-auto rounded-xl border border-stone-100 bg-stone-50"
            />
          </div>

          {/* Campaign Focus Selector */}
          {campaigns.length > 0 && (
            <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-stone-800">
                  Recent Promos
                </h2>
                <span className="text-[11px] text-stone-400">Tap to focus AI tips</span>
              </div>
              <div className="space-y-2">
                {campaigns.map((camp, idx) => {
                  const selected = idx === selectedIdx
                  return (
                    <button
                      key={camp.id}
                      type="button"
                      onClick={() => setSelectedIdx(idx)}
                      className={`w-full min-h-[44px] text-left rounded-xl px-3 py-2 border transition flex items-center justify-between gap-2 ${
                        selected
                          ? 'border-emerald-500 bg-emerald-50/50'
                          : 'border-stone-100 bg-stone-50/70 hover:bg-stone-50'
                      }`}
                    >
                      <span className="text-xs font-semibold text-stone-800 truncate">
                        {camp.channel} · {camp.title}
                      </span>
                      <span className="text-xs font-bold text-emerald-700 shrink-0">
                        {camp.metrics?.redemptions || 0} used
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* What to Tweak Next (AI Improvement Loop) */}
          <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm space-y-3">
            <div>
              <h2 className="text-sm font-bold text-stone-900">
                What to Tweak Next
              </h2>
              <p className="text-xs text-stone-500">
                AI looks at &ldquo;{activeCampaign.title}&rdquo; and suggests
                easy improvements.
              </p>
            </div>

            <button
              type="button"
              onClick={handleSuggestImprovements}
              disabled={loadingTips}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              {loadingTips ? 'Checking your results...' : 'What to Tweak Next'}
            </button>

            {loadingTips && (
              <div className="space-y-2.5 pt-1">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="rounded-xl border border-stone-200 bg-stone-50 p-3.5 animate-pulse space-y-2"
                  >
                    <div className="h-3.5 w-full bg-stone-200 rounded" />
                    <div className="h-3.5 w-2/3 bg-stone-200 rounded" />
                  </div>
                ))}
              </div>
            )}

            {!loadingTips && tips.length > 0 && (
              <div className="space-y-2.5 pt-1">
                {tips.map((tip, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 space-y-2.5"
                  >
                    <p className="text-xs text-stone-800 leading-relaxed font-medium">
                      {tip}
                    </p>
                    <button
                      type="button"
                      onClick={() => onUseIdea(tip)}
                      className="min-h-[44px] w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-white border border-emerald-200 text-emerald-800 hover:bg-emerald-50 text-xs font-semibold transition"
                    >
                      Use This Idea
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CUSTOMER SEGMENTS */}
      {viewMode === 'segments' && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-stone-900">
              Who Buys From {vendor.name}
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Tap any buyer group below to launch a matching promo in 3 steps.
            </p>
          </div>

          {loadingSummary ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm animate-pulse space-y-2"
                >
                  <div className="h-4 w-1/2 bg-stone-200 rounded" />
                  <div className="h-2.5 w-full bg-stone-100 rounded-full" />
                  <div className="h-10 w-full bg-stone-100 rounded-xl" />
                </div>
              ))}
            </div>
          ) : (
            segments.map((grp) => (
              <div
                key={grp.name}
                className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-stone-900">
                    {grp.name}
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/60 shrink-0">
                    {grp.share_pct}% of visits
                  </span>
                </div>

                {/* Share Bar */}
                <div className="w-full h-2 rounded-full bg-stone-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{ width: `${grp.share_pct}%` }}
                  />
                </div>

                <div className="space-y-1 text-xs">
                  <p className="text-stone-600">
                    <span className="font-semibold text-stone-800">
                      Why they buy:{' '}
                    </span>
                    {grp.why_they_buy}
                  </p>
                  <p className="text-stone-600">
                    <span className="font-semibold text-stone-800">
                      Best deal type:{' '}
                    </span>
                    {grp.best_offer_type}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onUseIdea(grp.suggested_offer)}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition"
                >
                  Create Promo for This Group
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
