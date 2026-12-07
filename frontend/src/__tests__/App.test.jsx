import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import App from '../App'

const MOCK_VENDOR = {
  id: 'chai-and-crumb',
  name: 'Chai & Crumb',
  owner: 'Priya',
  category: 'Neighborhood Café',
  neighborhood: 'Indiranagar 12th Main',
  hours: '8:00 AM – 9:30 PM',
  products: [
    {
      id: 'p1',
      name: 'Masala Chai + Bun Maska',
      price: 149,
      description: 'Hot masala chai with toasted bun maska.',
    },
  ],
  campaigns: [
    {
      id: 'c1',
      title: 'Rainy-Day Chai',
      channel: 'WhatsApp',
      metrics: { views: 420, clicks: 68, redemptions: 24 },
    },
  ],
  week_plan: [
    {
      id: 'wp-1',
      day: 'Tue',
      channel: 'WhatsApp',
      headline: 'Tue Chai Special',
      caption: 'Aaj shaam chai pe milte hain!',
      best_time: '4:00 PM',
      posted: false,
    },
  ],
}

const MOCK_SUMMARY = {
  totals: { views: 420, clicks: 68, redemptions: 24 },
  top_channel: 'WhatsApp',
  taps_per_100_viewers: 16,
  plain_english_summary: 'Out of 100 people who saw your posts, 16 tapped to check the deal.',
  customer_segments: [
    {
      name: 'College Students Nearby',
      share_pct: 44,
      why_they_buy: 'Affordable afternoon combos.',
      best_offer_type: 'Combo deal',
      suggested_offer: 'Student Afternoon Deal',
    },
  ],
}

describe('MarketMate AI App', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    global.fetch = vi.fn((url) => {
      const target = String(url)
      if (target.includes('/analytics-summary')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(MOCK_SUMMARY),
        })
      }
      if (target.includes('/api/generate-promo')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              language: 'Hinglish',
              posts: [
                {
                  channel: 'WhatsApp',
                  headline: 'Aaj Chai & Crumb par khaas offer!',
                  caption: '2-5 PM Chai Combo — aaj hi aaiye!',
                  hashtags: ['#LocalLove', '#ChaiTime', '#AajKaOffer'],
                  best_time: '4:00 PM',
                },
              ],
            }),
        })
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(MOCK_VENDOR),
      })
    })
  })

  it('renders AuthScreen when signed out with Sign In, Create Account, and Demo Mode', () => {
    render(<App />)
    expect(screen.getByText(/Welcome to MarketMate AI/i)).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Sign In/i })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Create Account/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Try Live Demo/i })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /Create Account/i }))
    expect(screen.getByLabelText(/Your Name/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Shop Name/i)).toBeInTheDocument()
  })

  it('opens 4-tab shell in Demo Mode, supports Hinglish & WhatsApp share, and navigates cleanly', async () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: /Try Live Demo/i }))

    await waitFor(() => {
      expect(screen.getByDisplayValue('Chai & Crumb')).toBeInTheDocument()
    })

    const nav = screen.getByRole('navigation', { name: /Primary navigation/i })
    expect(nav).toBeInTheDocument()

    // Tab 1: My Shop is active
    const shopTab = screen.getByRole('button', { name: 'My Shop' })
    expect(shopTab).toHaveAttribute('aria-current', 'page')

    // Tab 2: Switch to Promo & test language chips + WhatsApp share
    const promoTab = screen.getByRole('button', { name: 'Promo' })
    fireEvent.click(promoTab)
    expect(promoTab).toHaveAttribute('aria-current', 'page')
    fireEvent.click(screen.getByRole('button', { name: /Next: Pick Vibe/i }))

    const hinglishBtn = screen.getByRole('button', { name: 'Hinglish' })
    expect(screen.getByRole('button', { name: 'English' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hindi' })).toBeInTheDocument()
    fireEvent.click(hinglishBtn)
    expect(hinglishBtn).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByRole('button', { name: /Create My Posts/i }))
    await waitFor(() => {
      const waLink = screen.getByRole('link', { name: /Share WhatsApp post on WhatsApp/i })
      expect(waLink).toHaveAttribute(
        'href',
        expect.stringContaining('https://wa.me/?text=')
      )
    })

    // Tab 3: Switch to Week Plan & verify WhatsApp share on scheduled posts
    const weekTab = screen.getByRole('button', { name: 'Week Plan' })
    fireEvent.click(weekTab)
    expect(weekTab).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { name: /Weekly Mini-Plan/i })).toBeInTheDocument()
    const weekWaLink = screen.getByRole('link', { name: /Share Tue WhatsApp post on WhatsApp/i })
    expect(weekWaLink).toHaveAttribute(
      'href',
      expect.stringContaining('https://wa.me/?text=')
    )

    // Tab 4: Switch to Results
    const resultsTab = screen.getByRole('button', { name: 'Results' })
    fireEvent.click(resultsTab)
    expect(resultsTab).toHaveAttribute('aria-current', 'page')
    await waitFor(() => {
      expect(screen.getByText(/Results & Insights/i)).toBeInTheDocument()
      expect(screen.getByAltText(/Bar chart comparing Views, Clicks, and Deals Used/i)).toBeInTheDocument()
    })
  })
})
