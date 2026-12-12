<div align="center">

# 🌾 FasalNiti

### A net value-engine for every harvest

**FasalNiti connects Indian farmers directly with the end buyers of their crop — mills, processors, exporters and bulk buyers — and shows, before they sell, exactly how much money will really reach their hand.**

[![Next.js 16](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3ecf8e?logo=supabase&logoColor=white)](https://supabase.com)
[![AGMARKNET](https://img.shields.io/badge/Prices-AGMARKNET%20(Govt.%20of%20India)-orange)](https://www.data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi)
[![Voice](https://img.shields.io/badge/Voice-Sarvam%20AI-6b4fbb)](https://www.sarvam.ai)
[![Languages](https://img.shields.io/badge/Languages-8%20app%20%C2%B7%2011%20voice-2f6f3a)](#-in-the-farmers-own-language)
[![License](https://img.shields.io/badge/License-Proprietary-c2410c)](LICENSE)

<img src="docs/screenshots/home.png" alt="FasalNiti home page" width="900" />

</div>

---

## The problem: the highest price is not the most money

Most farmers sell to whoever quotes the highest price per quintal. But a buyer further away adds costs on the way — **transport, moisture and grading cuts, loading labour, storage, mandi fees** — and long chains of middlemen take a share at every step. The buyer with the best headline price often leaves the farmer with **less** money.

> **Example — 20 quintals of wheat near Sonipat, Haryana**
>
> | | Nearby mandi | Far-away mill | Direct end buyer via FasalNiti |
> | :--- | :---: | :---: | :---: |
> | Quoted price | ₹2,200 / qtl | **₹2,450 / qtl** (highest) | ₹2,400 / qtl |
> | Costs on the way | −₹1,000 | −₹6,600 | −₹1,700 |
> | **Money in hand** | ₹43,000 | **₹42,400** (least) | **₹46,300** (most) |
>
> The highest quote left the least money. Selling direct to the end buyer kept **₹3,300 more** than the mandi.
> *(Illustrative numbers — this example is also built into the app.)*

**FasalNiti fixes this** by calculating the real *money in hand* for every option, and by connecting the farmer straight to the end buyer.

---

## ✨ What FasalNiti does

| | Feature | What the farmer gets |
| :---: | :--- | :--- |
| 📊 | **Profit dashboard** | Pick a crop and quantity, compare nearby mandis on today's official prices after transport (by tractor, tempo or truck), hamali, storage and aadhat — the mandi leaving the most money gets a golden badge. Includes a 7-day price trend and a "sell now or hold" hint. |
| 🏆 | **Best price** | Every buyer ranked by money in hand, with a full cost breakdown, a kept-vs-cut bar, and profit after the cost of growing. |
| 🎙️ | **Talk to FasalNiti** | A hands-free voice conversation in a natural Indian voice — ask anything about selling, in your own language. |
| 📈 | **Government mandi prices** | Official AGMARKNET prices for **every commodity the government reports**, with report dates, by state, district and variety. |
| 🤝 | **Connect to verified buyers** | Lock a deal with a KYC-verified buyer after an SMS OTP; the phone number stays encrypted until the buyer accepts. |
| 📦 | **List my produce** | Tell buyers what crop, how much, its quality and the expected price. |
| 🧪 | **Quality check** | Enter moisture / dirt / damaged-grain readings → grade (A/B/C) and the expected weight and money cut. |
| 🏬 | **Find storage** | Warehouses by state and crop — free space, rent, facilities (WDRA-registered, insured, CCTV, pest control, loans). |
| ⚖️ | **Sell now or store?** | Selling today vs storing and selling later, after rent and loan interest — plus the break-even price. |
| 🏦 | **Loan on stored crop** | Estimate the loan, interest and repayment against crop kept in a registered warehouse. |
| 🗃️ | **My stock** | Value of every stored lot today, rent and interest so far, and what's left if sold today. |
| 🛒 | **Produce for sale** (for buyers) | Mills, processors and exporters filter lots by crop, state and quantity, and send offers. |

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/best-price.png" alt="Best price — buyers ranked by money in hand" /><br /><sub><b>Best price</b> — every buyer ranked by the money that reaches the farmer's hand.</sub></td>
    <td width="50%"><img src="docs/screenshots/mandi-prices.png" alt="Official government mandi prices" /><br /><sub><b>Government mandi prices</b> — official AGMARKNET data with report dates.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/voice-assistant.png" alt="Voice assistant in Hindi" /><br /><sub><b>Talk to FasalNiti</b> — natural Indian voice, here in Hindi.</sub></td>
    <td width="50%" align="center"><img src="docs/screenshots/mobile.png" alt="FasalNiti on a phone, in Punjabi" width="300" /><br /><sub><b>Made for phones</b> — here in Punjabi.</sub></td>
  </tr>
</table>

---

## 🎙️ Talk to FasalNiti — a voice that sounds like home

Tap **Talk to FasalNiti** and just speak. FasalNiti **greets you and asks first**, listens, answers out loud in a **natural Indian voice**, then asks a follow-up question and listens again — a real conversation, hands-free. It remembers the last ~8 exchanges, so it never asks twice for something you already said.

- **11 conversation languages:** the app's 8, plus **Gujarati, Malayalam and Odia** (voice only), each with a native conversational voice.

- **Natural voices for every language** (Sarvam AI Bulbul) — e.g. `simran_hi_conversation` for Hindi, `anand_pa_conversation` for Punjabi. No robotic phone voice.
- **Understands Indian speech** (Sarvam Saaras) in Chrome, Android, Firefox and iPhone Safari — including quantities said in words (*"साढ़े बारह क्विंटल"*, *"ਵੀਹ ਕੁਇੰਟਲ"*).
- **Answers from real data only.** The AI is given the farmer's ranked buyers and official mandi prices; the **app** (not the AI) works out which option is best and by how much. It never invents a price, always mentions report dates, and says clearly when something is only an example.
- **Fast.** The text answer appears in under a second, and speech starts with the first sentence while the rest is still being voiced.
- **Updates the calculator** — say *"20 quintal wheat"* and the Best price page follows.

## 📈 Official mandi prices (AGMARKNET)

- **Source:** *Current Daily Price of Various Commodities from Various Markets (Mandi)* — Directorate of Marketing & Inspection, Ministry of Agriculture and Farmers Welfare, via [data.gov.in](https://www.data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi) (Government Open Data License – India).
- **Every commodity** — common crops first, then a search box that works in all 8 languages (*"प्याज"*, *"வெங்காயம்"* and *"onion"* all find Onion).
- **Daily, not "live":** mandis report once a day; every price shows its report date and older reports are labelled.
- **Never invented:** each record is validated (dates, missing or zero prices, min ≤ modal ≤ max, unit errors, outliers, duplicates). If no reliable price exists, the app says so.
- **Reference, not an offer:** a mandi price is a reference, kept separate from verified buyer offers. Farmers can add any mandi to their comparison with their own costs.

## 🌐 In the farmer's own language

The entire app — every screen, button and voice answer — works in **8 languages**:

**English · हिन्दी · ਪੰਜਾਬੀ · বাংলা · मराठी · தமிழ் · తెలుగు · ಕನ್ನಡ**

Crop names are shown in the farmer's language too, with the official government name as a fallback.

---

## 🧮 The net value engine

All numbers are deterministic and fully itemised — no hidden deductions.

```
Gross revenue   = Quantity × Price
Sale costs      = Transport + Grading + Handling + Storage + Fees + Other
Money in hand   = Gross revenue − Sale costs        ← what really reaches the farmer
Profit          = Money in hand − Cost of growing
```

The same engine runs in the browser and on the server, and a test checks that both always give identical results.

---

## 🏗️ Architecture

```mermaid
flowchart TD
    A["📱 Farmer / buyer<br/>Next.js 16 static site on Firebase Hosting<br/>8 languages · works on low-end phones"]
    A -->|"public key, read-only (RLS)"| D
    A -->|"connect: offerId, quantity, phone, OTP"| C
    A -->|"crop + place"| P
    A -->|"voice + question"| V
    C["⚙️ request-otp · connect-buyer · buyer-deal<br/>OTP check · server-side net value · HMAC + AES-256-GCM"] --> R["🛡️ Upstash Redis<br/>rate limits per IP and phone"]
    P["📈 mandi-prices<br/>cache · retries · validation"] --> G["🏛️ data.gov.in (AGMARKNET)"]
    V["🎙️ voice-assistant<br/>speech-to-text · AI answers · natural voices"] --> S["🗣️ Sarvam AI"]
    C --> D
    P --> D
    D[("🗄️ Supabase Postgres · Row-Level Security<br/>buyer_profiles · buyer_offers · deal_requests (immutable)<br/>user_pii_vault (encrypted) · mandi_prices (cache)")]
```

- **Browser:** static Next.js site. It reads verified offers with the public key and calls the server functions. All API keys stay on the server.
- **Server:** Supabase Edge Functions (Deno) — `request-otp`, `connect-buyer`, `buyer-deal`, `mandi-prices`, `voice-assistant`.
- **Database:** Postgres with Row-Level Security on every table. Deal records are immutable; farmer phone numbers live only in an encrypted vault that no client can read.

## 🔒 Security & privacy

- **No secrets in the browser** — data.gov.in, Sarvam, Supabase service and Upstash keys are server-side only.
- **Phone numbers** are stored only AES-256-GCM encrypted (with an HMAC for lookup). A buyer sees one only after accepting the farmer's deal request.
- **Server-authoritative deals** — prices sent by a browser are ignored; the server reads the offer from the database and calculates.
- **Abuse protection** — at most 3 OTPs per phone per 15 minutes; requests are refused if the rate limiter is unavailable.
- **The farmer's own entries** (custom buyers, listings, stock) stay on their phone.

---

## 🚀 Getting started

**Requirements:** Node.js 24+, npm.

```bash
git clone https://github.com/jaydevLamror11/FasalNiti.git
cd FasalNiti
npm install
cp .env.example .env.local   # then fill in the values you have
npm run dev                  # http://localhost:3000
```

### Environment variables

| Variable | Where | Needed for |
| :--- | :--- | :--- |
| `DATA_GOV_IN_API_KEY` | `.env.local` (server-only) | Official mandi prices — free key from [data.gov.in → My Account](https://www.data.gov.in) |
| `SARVAM_API_KEY` | `.env.local` (server-only) | Natural voice + AI answers — key from [dashboard.sarvam.ai](https://dashboard.sarvam.ai) |
| `MANDI_CACHE_TTL_MINUTES` | `.env.local` | How long mandi prices are reused (default 60) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `.env.local` (public) | Verified buyers, OTP connect and server functions on the live site |

Everything degrades gracefully: without keys the app runs in **demo mode** with clearly labelled example data, says when official prices are unavailable, and uses the phone's own voice.

> Never put a secret in a `NEXT_PUBLIC_` variable, and never commit `.env.local` (it is git-ignored).

### Scripts

```bash
npm run dev                         # local development (includes local API routes for prices and voice)
npm test                            # 48 tests: net value engine, AGMARKNET pipeline, voice backend, profit dashboard
npx tsc --noEmit && npx eslint src  # type-check and lint
OUTPUT_EXPORT=true npm run build    # static production build (what Firebase serves)
```

### Deploying

- **Website:** every push to `main` is type-checked, linted, tested and built by GitHub Actions. It deploys to **Firebase Hosting** once the `FIREBASE_SERVICE_ACCOUNT_FASALNITI_SEVA` secret is added to the repository.
- **Backend:** database, security rules and server functions are set up with the Supabase CLI — step by step in **[SUPABASE_SETUP.md](SUPABASE_SETUP.md)**.

---

## 📁 Project structure

```
src/
  app/                      pages: /, /app (sell), /prices, /storage, /buyers, /about, /contact, /privacy
  app/api/*/route.dev.ts    local-only API routes (exist only under `next dev`, never in the static build)
  components/               app shell, assistant, crop picker, dialogs, page bodies
  lib/                      net value engine, mandi + voice clients, stores, translations (8 languages)
supabase/
  functions/                Edge Functions + _shared (AGMARKNET, Sarvam, crypto, rate limits, OTP)
  migrations/               Postgres schema, Row-Level Security, immutable deals, price cache
test/                       engine, features, AGMARKNET and voice tests
docs/screenshots/           images used in this README
```

## 🗺️ Status & roadmap

**Working today:** net value engine · official AGMARKNET prices for every commodity · natural voice assistant in 8 languages · quality check · sell-or-store · loan estimate · stock tracking · buyer marketplace · OTP-verified buyer connect (backend ready).

**Next:**
- Onboard real KYC-verified buyers and partner warehouses (these currently use labelled example data)
- Buyer dashboard — accept deals and see the farmer's contact after mutual acceptance
- Toll-free phone line for farmers without smartphones
- e-NAM integration once official API access is available

---

## 👤 Founder

**Jaydev Lamror** — Founder, FasalNiti

📧 [fasalniti@gmail.com](mailto:fasalniti@gmail.com)

---

<div align="center">

**FasalNiti** · Made in India, for Indian farmers 🇮🇳

© 2026 FasalNiti. All rights reserved.

</div>

---

## 📄 Licence

**Proprietary — all rights reserved.** © 2026 Jaydev Lamror. The code is public so it can be viewed and evaluated; copying, running, hosting or reusing any part of it needs written permission. See [LICENSE](LICENSE). Mandi price data is AGMARKNET (Govt. of India) under the Government Open Data License – India.

Found a security problem? Please report it privately — see [SECURITY.md](SECURITY.md).
