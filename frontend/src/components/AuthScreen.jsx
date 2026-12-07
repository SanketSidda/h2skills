import { useState } from 'react'
import { ArrowRight, LogIn, Sparkles, Store, UserPlus } from 'lucide-react'

export default function AuthScreen({ onAuthSuccess, onEnterDemo }) {
  const [mode, setMode] = useState('login') // 'login' | 'register'
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    shop_name: '',
    category: 'Neighborhood Café',
    neighborhood: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function switchMode(nextMode) {
    setMode(nextMode)
    setError('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (mode === 'register' && form.password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    setLoading(true)
    try {
      const endpoint =
        mode === 'register' ? '/api/auth/register' : '/api/auth/login'
      const body =
        mode === 'register'
          ? form
          : { email: form.email, password: form.password }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Could not sign in. Please try again.')
      }
      onAuthSuccess(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-stone-50 flex justify-center px-4 py-8">
      <main className="w-full max-w-md flex flex-col justify-center space-y-5">
        {/* Warm Welcome Header */}
        <header className="text-center space-y-2">
          <div
            aria-hidden="true"
            className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-sm"
          >
            <Store className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-stone-900 tracking-tight">
            Welcome to MarketMate AI
          </h1>
          <p className="text-sm text-stone-600">
            Let&apos;s grow your shop today — no marketing jargon, just 3 simple
            steps.
          </p>
        </header>

        {/* Auth Card */}
        <section
          aria-label="Vendor account authentication"
          className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm space-y-4"
        >
          {/* Sign In / Create Account Toggle */}
          <div
            role="tablist"
            aria-label="Account mode"
            className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                mode === 'login'
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                mode === 'register'
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              Create Account
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-medium text-stone-700 mb-1"
                >
                  Your Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  placeholder="e.g. Priya Sharma"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-stone-700 mb-1"
              >
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                placeholder="you@yourshop.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-stone-700 mb-1"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                placeholder={
                  mode === 'register' ? 'At least 6 characters' : 'Your password'
                }
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {mode === 'register' && (
              <>
                <div className="pt-1 border-t border-stone-100">
                  <label
                    htmlFor="auth-shop-name"
                    className="block text-xs font-medium text-stone-700 mb-1"
                  >
                    Shop Name
                  </label>
                  <input
                    id="auth-shop-name"
                    type="text"
                    required
                    placeholder="e.g. Bloom & Brew"
                    value={form.shop_name}
                    onChange={(e) =>
                      setForm({ ...form, shop_name: e.target.value })
                    }
                    className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="auth-category"
                      className="block text-xs font-medium text-stone-700 mb-1"
                    >
                      Shop Type
                    </label>
                    <input
                      id="auth-category"
                      type="text"
                      required
                      placeholder="e.g. Home Bakery"
                      value={form.category}
                      onChange={(e) =>
                        setForm({ ...form, category: e.target.value })
                      }
                      className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="auth-neighborhood"
                      className="block text-xs font-medium text-stone-700 mb-1"
                    >
                      Neighborhood
                    </label>
                    <input
                      id="auth-neighborhood"
                      type="text"
                      required
                      placeholder="e.g. Koramangala"
                      value={form.neighborhood}
                      onChange={(e) =>
                        setForm({ ...form, neighborhood: e.target.value })
                      }
                      className="w-full min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600"
            >
              {loading
                ? mode === 'register'
                  ? 'Creating your shop...'
                  : 'Signing in...'
                : mode === 'register'
                  ? 'Create My Shop Account'
                  : 'Sign In to My Shop'}
              {!loading && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
            </button>
          </form>
        </section>

        {/* Try Live Demo CTA */}
        <div className="text-center space-y-2">
          <button
            type="button"
            onClick={onEnterDemo}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-white hover:bg-stone-100 text-stone-800 text-sm font-semibold shadow-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600"
          >
            <Sparkles className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            Try Live Demo (No Sign-Up)
          </button>
          <p className="text-[11px] text-stone-500">
            Explore pre-loaded shops (Chai &amp; Crumb &bull; Oven &amp; Oat)
          </p>
        </div>
      </main>
    </div>
  )
}
