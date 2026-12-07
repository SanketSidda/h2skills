# MarketMate AI – Smart Marketing Assistant for Small Businesses

> **A mobile-first, jargon-free AI marketing co-pilot built for neighborhood shops, cafés, restaurants, and home-based businesses.**

## What's New in v2.0

- **1-Tap WhatsApp Share:** Every generated promo card in **Promo** and **Week Plan** now includes a **Share on WhatsApp** button (`wa.me/?text=...`) right next to Copy.
- **English / Hinglish / Hindi Toggle:** Vendors can pick `English`, `Hinglish`, or `Hindi` in Step 2 of Flow A so Gemini crafts neighborhood-ready captions in the language their customers read most.
- **Versioned Health Check & Release:** Bumped to `v2.0.0` across `GET /api/health` and `frontend/package.json`.

---

## 1. Problem Statement & Objective

Small local businesses (cafés, home bakeries, salons, florists, neighborhood stores) rely on footfall and repeat neighborhood buyers—yet existing marketing tools like Meta Ads Manager and Google Ads are built for agencies and loaded with jargon (*CTR, ROAS, CPM, bid strategies*). Owners lack both the time and marketing background to plan campaigns, write engaging promos, or interpret analytics.

**MarketMate AI** replaces complex ad-manager dashboards with **3-step workflows** (`Offer → Vibe → Share`), plain-English insights, and a closed-loop AI improvement coach—supporting **50+ independent vendor accounts** with per-member data isolation alongside instant 1-click demo personas (**Chai & Crumb** and **Oven & Oat**).

---

## 2. Alignment with All 7 Core Requirements

| # | Core Requirement | Implementation in MarketMate AI | Files / Endpoints |
| :--- | :--- | :--- | :--- |
| **1** | **Business & Product Input** | Vendors sign up with their own shop or edit shop profile (`name`, `category`, `neighborhood`, `hours`) and manage products/services (`name`, `₹ price`, `description`) with full CRUD. | [MyShop.jsx](frontend/src/components/MyShop.jsx), `GET/PUT /api/vendors/<id>`, `POST /api/auth/register` |
| **2** | **Multi-User Onboarding & Isolation** | Independent vendor registration, login, Bearer token sessions, and strict `vendor_id` isolation across all data collections. | [AuthScreen.jsx](frontend/src/components/AuthScreen.jsx), [db_service.py](backend/db_service.py), `/api/auth/*` |
| **3** | **3-Step Jargon-Free Promo Flow** | Clean `1. Offer → 2. Vibe → 3. Share` mobile flow (`Warm & Cozy`, `Fun & Punny`, `Short & Punchy`) generating WhatsApp, Instagram, and Google Maps copy with **Copy**, **Save**, and **Shorter** actions. | [PromoFlow.jsx](frontend/src/components/PromoFlow.jsx), `POST /api/generate-promo` |
| **4** | **Customer Group Identification** | AI identifies 3 local buyer segments (e.g., *College Students Nearby*, *Afternoon Remote Workers*, *Weekend Families*) tailored to the vendor's item and area. | [PromoFlow.jsx](frontend/src/components/PromoFlow.jsx), [analytics_service.py](backend/analytics_service.py), `POST /api/suggest-offer` |
| **5** | **AI Offer & Discount Recommendations** | One-tap **Suggest Audience & Offer** recommends ready-to-use local deals that auto-fill the promo builder. | [PromoFlow.jsx](frontend/src/components/PromoFlow.jsx), `POST /api/suggest-offer` |
| **6** | **Weekly Mini-Plan & Scheduling** | Pick 2–3 slow days (`Mon`–`Sun`) to generate a 3-post weekly schedule, copy posts, toggle **Posted ✓**, or save posts from Flow A. | [WeekPlan.jsx](frontend/src/components/WeekPlan.jsx), `POST /api/vendors/<id>/generate-week-plan`, `PUT/DELETE /api/vendors/<id>/week-plan/<post_id>` |
| **7** | **Basic Analytics & AI Improvement Loop** | Plain-English **Views**, **Clicks**, and **Redemptions**, Python `matplotlib` channel chart, **Customer Segments** view, and **What to Tweak Next** AI tips that pre-fill Flow A via **Use This Idea**. | [ResultsDashboard.jsx](frontend/src/components/ResultsDashboard.jsx), [analytics_service.py](backend/analytics_service.py), `GET /api/vendors/<id>/analytics-summary`, `GET /api/vendors/<id>/analytics-chart.png`, `POST /api/improve-campaign` |

---

## 3. Mapping the 6 Expected Prototype Features

1. **Vendor Onboarding & Profile Management** → [AuthScreen.jsx](frontend/src/components/AuthScreen.jsx) + [MyShop.jsx](frontend/src/components/MyShop.jsx) (plus 1-click Demo Mode for `Chai & Crumb` and `Oven & Oat`).
2. **AI Audience & Offer Discovery** → Step 1 of [PromoFlow.jsx](frontend/src/components/PromoFlow.jsx) powered by `gemini-3.5-flash-lite` via `POST /api/suggest-offer`.
3. **Multi-Channel Copy & Promo Generator** → Steps 2–3 of [PromoFlow.jsx](frontend/src/components/PromoFlow.jsx) (`POST /api/generate-promo`) with automatic logging to `promo_history` (`GET /api/vendors/<id>/promo-history`).
4. **Weekly Promo Planner** → [WeekPlan.jsx](frontend/src/components/WeekPlan.jsx) (`POST /api/vendors/<id>/generate-week-plan`).
5. **Performance Analytics Dashboard (Python + Matplotlib)** → [ResultsDashboard.jsx](frontend/src/components/ResultsDashboard.jsx) + [analytics_service.py](backend/analytics_service.py) rendering high-DPI PNG charts (`GET /api/vendors/<id>/analytics-chart.png`).
6. **Customer Segmentation Dashboard & AI Coach Loop** → **Customer Segments** sub-tab + **What to Tweak Next** (`POST /api/improve-campaign`) with **Use This Idea** pre-fill back into Flow A.

---

## 4. Business Model & Strategy (5 Business Requirements)

1. **Target Customers:** Independent local businesses (1–15 staff) such as neighborhood cafés (*Priya — Chai & Crumb*), home bakeries (*Rohan — Oven & Oat*), salons, florists, and specialty stores.
2. **Revenue Model:**
   - **Free Starter Tier:** 1 shop profile + up to 4 AI promos/month so owners see footfall before paying.
   - **Growth Plan (₹299/month):** Unlimited AI promos, weekly 3-post mini-plans, and AI "What to Tweak Next" coaching.
   - **Festival & Seasonal Packs (₹99 one-off):** Ready-made Diwali, monsoon, and holiday promo bundles.
3. **Vendor Benefits:** 30-second 3-step workflows, zero marketing jargon, and channel-ready copy for WhatsApp, Instagram, and Google Maps.
4. **Competitor Comparison:**

| Platform | Built For | Jargon Level | Shop Memory + AI Coach Loop |
| :--- | :--- | :--- | :--- |
| Meta / Google Ads | Agencies & enterprises | High (*ROAS, CPM, pixels*) | No |
| Canva | Graphic designers | Medium | No weekly footfall loop |
| Raw ChatGPT | General prompting | Variable | No persistent catalog or analytics loop |
| **MarketMate AI** | **Neighborhood shops** | **None (plain language)** | **Yes (Shop → Deal → Week Plan → Results Loop)** |

5. **Expansion Plan:**
   - **Phase 1:** WhatsApp/Instagram/Google Maps copy + weekly planner + Python analytics & AI coach.
   - **Phase 2:** Regional Indian language generation (Hindi, Kannada, Tamil, Marathi) + QR coupon tracking at the counter.
   - **Phase 3:** Direct WhatsApp Business API & Google Business Profile publishing + neighborhood cross-promotions.

---

## 5. Tech Stack

- **Frontend:** React 19, Vite 6, Tailwind CSS, `lucide-react`, accessible WCAG landmarks/labels (`max-w-md` mobile-first UI).
- **Backend:** Python Flask, `google-genai` (`gemini-3.5-flash-lite` structured JSON output with deterministic demo fallback), `matplotlib` (Agg backend for PNG chart generation), `werkzeug.security` + `itsdangerous` auth.
- **Database:** Supports **Supabase (PostgreSQL)** (`backend/supabase_schema.sql`), **Firebase Firestore**, and automatic **local JSON** persistence (`backend/vendors_db.json`) via [db_service.py](backend/db_service.py).
- **Deployment:** Configured for multi-service deployment on Vercel via [vercel.json](vercel.json).

---

## 6. Local Setup & Verification

### Backend (Flask · Port `5000`)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
# Add GEMINI_API_KEY (and optionally SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY) in .env
python app.py
```

### Frontend (Vite · Port `5173`)
```powershell
cd frontend
npm install
npm run dev
```

### Running Automated Tests
```powershell
# Backend API & Isolation Tests (pytest)
cd backend
.\.venv\Scripts\pytest.exe -v

# Frontend Component & Accessibility Tests (Vitest)
cd frontend
npm test

# Production Build Check
cd frontend
npm run build
```
