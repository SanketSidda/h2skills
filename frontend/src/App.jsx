import { useCallback, useEffect, useState } from 'react'
import {
  Store,
  Sparkles,
  Calendar,
  BarChart3,
  CheckCircle2,
  LogOut,
  LogIn,
} from 'lucide-react'
import AuthScreen from './components/AuthScreen'
import MyShop from './components/MyShop'
import PromoFlow from './components/PromoFlow'
import WeekPlan from './components/WeekPlan'
import ResultsDashboard from './components/ResultsDashboard'
import { apiFetch } from './api'

const TOKEN_KEY = 'marketmate_token'

const INITIAL_DEMO_VENDORS = [
  { id: 'chai-and-crumb', label: 'Chai & Crumb' },
  { id: 'oven-and-oat', label: 'Oven & Oat' },
]

const TABS = [
  { id: 'shop', label: 'My Shop', icon: Store },
  { id: 'promo', label: 'Promo', icon: Sparkles },
  { id: 'week', label: 'Week Plan', icon: Calendar },
  { id: 'results', label: 'Results', icon: BarChart3 },
]

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '')
  const [user, setUser] = useState(null)
  const [demoMode, setDemoMode] = useState(false)
  const [authChecking, setAuthChecking] = useState(() =>
    Boolean(localStorage.getItem(TOKEN_KEY))
  )

  const [vendorChoices, setVendorChoices] = useState(INITIAL_DEMO_VENDORS)
  const [selectedVendorId, setSelectedVendorId] = useState('chai-and-crumb')
  const [vendor, setVendor] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('shop')
  const [toast, setToast] = useState('')
  const [prefillOffer, setPrefillOffer] = useState('')

  const showToast = useCallback((msg) => {
    setToast(msg)
    window.clearTimeout(window.__localPromoToastTimer)
    window.__localPromoToastTimer = window.setTimeout(() => setToast(''), 2200)
  }, [])

  // Restore logged-in session from localStorage
  useEffect(() => {
    if (!token) {
      setAuthChecking(false)
      return
    }
    let cancelled = false
    setAuthChecking(true)
    apiFetch('/api/auth/me', {}, token)
      .then((res) => {
        if (!res.ok) throw new Error('Session expired')
        return res.json()
      })
      .then((data) => {
        if (!cancelled) {
          setUser(data.user)
          setVendor(data.vendor)
          setDemoMode(false)
        }
      })
      .catch(() => {
        if (!cancelled) {
          localStorage.removeItem(TOKEN_KEY)
          setToken('')
          setUser(null)
          setVendor(null)
        }
      })
      .finally(() => {
        if (!cancelled) setAuthChecking(false)
      })

    return () => {
      cancelled = true
    }
  }, [token])

  // Load demo vendor when in Demo Mode
  useEffect(() => {
    if (!demoMode || user) return
    let cancelled = false
    setLoading(true)
    setError('')

    fetch(`/api/vendors/${selectedVendorId}`)
      .then((res) => {
        if (!res.ok) throw new Error('Could not load shop details')
        return res.json()
      })
      .then((data) => {
        if (!cancelled) setVendor(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [demoMode, user, selectedVendorId])

  function handleAuthSuccess(data) {
    localStorage.setItem(TOKEN_KEY, data.token)
    setToken(data.token)
    setUser(data.user)
    setVendor(data.vendor)
    setDemoMode(false)
    setActiveTab('shop')
    showToast(`Welcome, ${data.user.name}!`)
  }

  function handleEnterDemo() {
    setDemoMode(true)
    setSelectedVendorId('chai-and-crumb')
    setActiveTab('shop')
  }

  function handleLogout() {
    localStorage.removeItem(TOKEN_KEY)
    setToken('')
    setUser(null)
    setVendor(null)
    setDemoMode(false)
    setActiveTab('shop')
    showToast('Signed out')
  }

  function handleVendorUpdated(updated) {
    setVendor(updated)
    if (demoMode) {
      setVendorChoices((prev) =>
        prev.map((v) => (v.id === updated.id ? { ...v, label: updated.name } : v))
      )
    }
  }

  function handleVendorCreated(created) {
    setVendorChoices((prev) => [...prev, { id: created.id, label: created.name }])
    setVendor(created)
    setSelectedVendorId(created.id)
  }

  function handleUseIdea(ideaText) {
    setPrefillOffer(ideaText)
    setActiveTab('promo')
    showToast('Idea loaded into Promo!')
  }

  const clearPrefill = useCallback(() => setPrefillOffer(''), [])

  if (authChecking) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm animate-pulse space-y-3">
          <div className="h-5 w-1/2 bg-stone-200 rounded mx-auto" />
          <div className="h-10 w-full bg-stone-100 rounded-xl" />
        </div>
      </div>
    )
  }

  if (!user && !demoMode) {
    return (
      <AuthScreen
        onAuthSuccess={handleAuthSuccess}
        onEnterDemo={handleEnterDemo}
      />
    )
  }

  return (
    <div className="min-h-screen bg-stone-50 flex justify-center">
      <div className="w-full max-w-md min-h-screen bg-stone-50 flex flex-col relative">
        {/* Subtle Toast */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-stone-900 text-white text-xs font-semibold shadow-lg"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            {toast}
          </div>
        )}

        {/* Top Header */}
        <header className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-stone-200/80 px-4 pt-4 pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-base font-bold tracking-tight text-stone-900">
                MarketMate AI
              </span>
              {user ? (
                <p className="text-xs font-medium text-emerald-700 truncate">
                  Welcome, {user.name}
                </p>
              ) : (
                <p className="text-[11px] font-medium text-stone-500">
                  Live Demo Mode
                </p>
              )}
            </div>

            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-700 shrink-0 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                Log Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setDemoMode(false)}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200/70 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 shrink-0 transition"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
            )}
          </div>

          {/* Demo Switcher (only shown in Demo Mode) */}
          {!user && demoMode && (
            <div
              role="group"
              aria-label="Demo vendor switcher"
              className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-xl overflow-x-auto mt-2.5"
            >
              <span className="text-xs font-medium text-stone-500 pl-2 pr-1 shrink-0">
                Demo:
              </span>
              {vendorChoices.map((item) => {
                const isSelected = item.id === selectedVendorId
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedVendorId(item.id)}
                    className={`flex-1 min-h-[36px] py-1.5 px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                      isSelected
                        ? 'bg-white text-stone-900 shadow-sm'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>
          )}
        </header>

        {/* Main Content Area */}
        <main className="flex-1 px-4 py-5 pb-28">
          {loading && (
            <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm animate-pulse space-y-3">
              <div className="h-4 w-1/3 bg-stone-200 rounded" />
              <div className="h-6 w-2/3 bg-stone-200 rounded" />
              <div className="h-20 w-full bg-stone-100 rounded-xl" />
            </div>
          )}

          {!loading && error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error} — make sure the Flask backend is running on port 5000.
            </div>
          )}

          {!loading && !error && vendor && (
            <>
              {activeTab === 'shop' && (
                <MyShop
                  vendor={vendor}
                  token={token}
                  allowNewShop={!user}
                  onVendorUpdated={handleVendorUpdated}
                  onVendorCreated={handleVendorCreated}
                  showToast={showToast}
                />
              )}

              {activeTab === 'promo' && (
                <PromoFlow
                  vendor={vendor}
                  token={token}
                  prefillOffer={prefillOffer}
                  onClearPrefill={clearPrefill}
                  onVendorUpdated={handleVendorUpdated}
                  showToast={showToast}
                />
              )}

              {activeTab === 'week' && (
                <WeekPlan
                  vendor={vendor}
                  token={token}
                  onVendorUpdated={handleVendorUpdated}
                  showToast={showToast}
                />
              )}

              {activeTab === 'results' && (
                <ResultsDashboard
                  vendor={vendor}
                  token={token}
                  onUseIdea={handleUseIdea}
                  showToast={showToast}
                />
              )}
            </>
          )}
        </main>

        {/* Bottom Navigation */}
        <nav
          aria-label="Primary navigation"
          className="fixed bottom-0 w-full max-w-md bg-white/95 backdrop-blur border-t border-stone-200/80 px-2 py-1.5 flex justify-around"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center min-h-[48px] py-1.5 px-3 rounded-xl min-w-[68px] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                  isActive
                    ? 'text-emerald-700 bg-emerald-50 font-semibold'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <Icon className="w-5 h-5 mb-0.5" aria-hidden="true" />
                <span className="text-[11px]">{tab.label}</span>
              </button>
            )
          })}
        </nav>
      </div>
    </div>
  )
}
