# Stage 1 · Foundation & Design

## 1. Locked Tech Stack (Fastest Hackathon Combination)

| Layer | Choice | Why It's Fastest |
| :--- | :--- | :--- |
| **Frontend** | **React (Vite + Tailwind CSS)** | Instant dev server, mobile-first utility classes, zero-boilerplate component build. |
| **Backend** | **Python Flask** | Minimal 1-file API (`app.py`), native `google-genai` SDK support, clean JSON endpoints. |
| **Database** | **Firebase (Firestore)** | Zero-ops setup, no schema migrations, instant persistence for vendor profiles & saved promos. |
| **AI** | **Gemini API (`gemini-2.5-flash`)** | Fast, low-latency generation with structured JSON output for captions, hashtags, and timing tips. |

---

## 2. Concrete Demo Vendor Personas

### Vendor 1: **Chai & Crumb** (Neighborhood Café)
- **Owner:** Priya (34) — runs a 12-seat corner café near offices and a college campus.
- **Reality:** No marketing background; manages counter + kitchen. Dislikes terms like *CTR*, *ROAS*, or *ad sets*.
- **Signature Items:** Filter coffee, masala chai, bun maska, fresh croissants.
- **Primary Goal:** Fill slow weekday afternoons (2:00–5:00 PM) with a quick *"₹149 Chai + Bun Maska"* combo.
- **Channels:** Instagram Story/Post, WhatsApp Broadcast, Google Business update.

### Vendor 2: **Oven & Oat** (Home Bakery)
- **Owner:** Rohan (29) — bakes small-batch sourdough, fudge brownies, and custom celebration cakes from home.
- **Reality:** Takes orders via WhatsApp & Instagram DMs; struggles to write engaging pre-order reminders every Thursday.
- **Signature Items:** Dark chocolate brownie boxes, country sourdough, festive gift hampers.
- **Primary Goal:** Sell out 20 weekend brownie boxes before Friday 8:00 PM.
- **Channels:** WhatsApp Status, Instagram Post/Reel caption.

---

## 3. Mobile-Friendly, Jargon-Free UX (3-Step Flows)

### Core UX Rules
1. **No Marketing Jargon:** Replace *"Campaign Objective / Target Audience / Ad Copy"* with *"What do you want to happen?"*, *"Who's nearby?"*, and *"Your ready-to-share post"*.
2. **Mobile-First Layout:** Single-column `max-w-md` shell, large tap targets (`>= 44px`), sticky bottom primary button, and 1 decision per screen.
3. **Instant Demo Mode + Editable Shop (Core Req 1):** Top pill switcher (`Demo: Chai & Crumb | Oven & Oat`) for 15-second testing, plus a **My Shop** screen where vendors can create/edit their business profile (name, neighborhood, category, hours) and add/edit products or services (`name`, `price`, `short description`).

### Flow A: Create a Promo (3 Steps · Core Reqs 4 & 5)
1. **Step 1 · Pick a product & let AI suggest the deal**
   - Choose a saved product/service (or tap **AI Suggest Offer & Audience**).
   - Gemini identifies **2–3 local customer groups** (e.g., *College students*, *Remote workers*, *Weekend families*) and recommends **ready-to-use offers/discounts** (e.g., *"₹149 Rainy-Day Chai + Bun Maska (2–5 PM)"*).
   - Tap any AI suggestion to pre-fill, or write your own 1-line offer.
2. **Step 2 · Pick tone & where to post**
   - Tone chips: **Warm & Cozy**, **Fun & Punny**, **Short & Punchy**.
   - Channel chips: **WhatsApp**, **Instagram**, **Google Maps**.
3. **Step 3 · Ready to share**
   - Displays 2–3 tailored post cards (headline, caption, local hashtags, and *"Best time to post"* tip).
   - One-tap **Copy Text**, **Save**, or quick tweak buttons (**"Make it shorter"**, **"Add emoji"**).

### Flow B: Weekly Mini-Plan (3 Steps)
1. **Step 1 · Your Shop** — Pre-filled from vendor profile (name, neighborhood, top 3 items).
2. **Step 2 · Pick Slow Days** — Tap 2–3 days needing extra footfall (e.g., `Tue`, `Thu`, `Sat`).
3. **Step 3 · Your 3-Post Week** — Clean 3-card list with ready-to-copy posts and a simple **Posted ✓** toggle.

### Flow C: Simple Results & AI Improvement Loop (Core Reqs 6 & 7)
1. **Step 1 · Pick a Past Promo** — View active/past promos with seeded sample results (and simulated updates for newly saved promos).
2. **Step 2 · See What Worked (Jargon-Free Metrics)** — 3 clean stat cards: **Views** (*People who saw it*), **Clicks** (*People who tapped*), and **Redemptions** (*Deals claimed*).
3. **Step 3 · What to Tweak Next (AI Coach)** — Tap **"Suggest Improvements"** to have Gemini analyze the campaign results and return 2–3 plain-English next steps (e.g., *"WhatsApp got 2x more redemptions than Instagram—try posting your next student combo on Thursday at 3:30 PM."*).
