# Connecting FasalNiti to Supabase (real OTP)

This guide connects the FasalNiti site to your Supabase project, so that farmers can confirm their phone with a real SMS code and send a locked deal request to a verified buyer.

It takes about 20 minutes. Run every command from the project folder (`MAIN FasalNiti`).

> **Keep secrets out of chat, email and git.** Only the Project URL and the anon / publishable key are public. Everything else in this guide is secret.

---

## 1. Copy your public keys into the site

1. Open the Supabase Dashboard, choose your FasalNiti project and go to **Project Settings → API** (or **API Keys**).
2. Copy the **Project URL** and the **anon / publishable** key. Do **not** use the `service_role` or secret key here.
3. In the project folder, copy `.env.example` to a new file called `.env.local` and fill it in:

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-or-publishable-key
   ```

4. Note your **project ref**: the part of the URL before `.supabase.co`.

## 2. Link the Supabase CLI and create the database

Install the CLI once with Homebrew:

```bash
brew install supabase/tap/supabase
```

Then:

```bash
supabase login                                # opens your browser to sign in
supabase link --project-ref YOUR-PROJECT-REF  # asks for your database password
supabase db push                              # creates the tables and security rules
```

This creates `buyer_profiles`, `buyer_offers`, `deal_requests` and `user_pii_vault`, plus the mandi price cache (`mandi_prices` and `mandi_sync_state`), all with Row-Level Security turned on. The cache tables are readable only by the server function.

**Optional test buyers:** open **SQL Editor** in the dashboard, paste in the contents of `supabase/test-data.sql` and press **Run**. This adds three verified buyers, all named `TEST – …`, so you can try the full flow. The file explains how to switch them off before launch.

## 3. Create the rate limiter (Upstash Redis, free)

1. Sign up at https://upstash.com and create a **Redis** database. Pick the region nearest your Supabase project (for example Mumbai).
2. On the database page, under **REST API**, copy `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.

The OTP functions **refuse to work without Upstash**. This is deliberate: it stops anyone from sending thousands of paid SMS messages through your account.

## 4. Create the two encryption secrets

Run this twice in the terminal and keep both outputs:

```bash
openssl rand -base64 32
```

- The first output is your `PHONE_HMAC_SECRET`.
- The second output is your `PII_ENCRYPTION_KEY`.

> ⚠️ **Back up `PII_ENCRYPTION_KEY` somewhere safe, such as a password manager.** If you lose it, the stored phone numbers can never be decrypted.

## 5. Give the secrets to the server functions

Create the file `supabase/functions/.env`. It is already git-ignored, so it won't be committed.

```
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
PHONE_HMAC_SECRET=...
PII_ENCRYPTION_KEY=...
ALLOWED_ORIGINS=http://localhost:3000,https://fasalniti-seva.web.app
OTP_PROVIDER=supabase
DATA_GOV_IN_API_KEY=...
MANDI_CACHE_TTL_MINUTES=60
SARVAM_API_KEY=...
```

`SARVAM_API_KEY` comes from https://dashboard.sarvam.ai. The `voice-assistant` function uses it for natural Indian voices (Bulbul), speech recognition (Saaras) and AI answers (`sarvam-105b`). Without it, the assistant falls back to the phone's own voice and ready-made answers.

`DATA_GOV_IN_API_KEY` is your data.gov.in key (from https://www.data.gov.in, under **My Account**). The `mandi-prices` function uses it to fetch official AGMARKNET mandi prices. It stays on the server and never reaches the browser.

`ALLOWED_ORIGINS` lists the website addresses that are allowed to call the functions. Add your own domain to it later.

Then upload the secrets and deploy the functions:

```bash
supabase secrets set --env-file supabase/functions/.env
supabase functions deploy
```

If the deploy command complains that Docker is not running, use `supabase functions deploy --use-api` instead. It bundles the functions on Supabase's side, so Docker isn't needed.

You don't need to set `SUPABASE_URL`, `SUPABASE_ANON_KEY` or `SUPABASE_SERVICE_ROLE_KEY`. Supabase gives these to every function automatically.

## 6. Turn on SMS OTP

In the dashboard, go to **Authentication → Sign In / Providers → Phone**:

1. Enable **Phone**.
2. Choose an SMS provider and enter its keys. **Twilio Verify** is the simplest option for Indian numbers. Sending real SMS to Indian numbers requires DLT registration, which your provider handles or guides you through.
3. **To test for free, without sending real SMS:** add a test number under **Test phone numbers and OTPs**, for example `919876543210=123456`. That number always accepts the code `123456`.

### Recommended before launch: `OTP_PROVIDER=twilio_verify`

Supabase's built-in phone login briefly stores the phone number in plain text in its own users table. FasalNiti deletes that user straight after a successful check, but a number that requests a code and never confirms it stays there.

With Twilio Verify, the phone number is stored **only** in your encrypted vault. To switch, add these lines to `supabase/functions/.env`, then repeat the `secrets set` command from step 5:

```
OTP_PROVIDER=twilio_verify
TWILIO_ACCOUNT_SID=...
TWILIO_AUTH_TOKEN=...
TWILIO_VERIFY_SERVICE_SID=...
```

## 7. Try it

```bash
npm run dev
```

1. Open http://localhost:3000/app. The yellow "Demo mode" banner should be gone.
2. Choose **Wheat**. The `TEST – …` buyers appear with a **Verified buyer** badge.
3. Select one and tap **Connect me to this buyer**.
4. Enter `98765 43210` (your test number), then the code `123456`.
5. You should see **Request sent**, with the locked price and the money in your hand.

You can check the result in the dashboard: **Table Editor → deal_requests** has a new row. The phone number appears only as an HMAC hash, and `user_pii_vault` holds only encrypted text.

## 8. Live site (GitHub → Firebase)

Go to GitHub → your repo → **Settings → Secrets and variables → Actions → Variables** and add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. The deploy workflows already read them.

---

## How the pieces fit together

| Layer | Where | What it does |
| :--- | :--- | :--- |
| Browser | Next.js (static, Firebase Hosting) | Reads verified offers with the public key. "Connect" sends only `{ offerId, quantityQuintals, farmerPhone, otpCode }`. Buyers the farmer adds stay on the phone. |
| Rate limit | Upstash Redis | Sliding window: at most 3 OTPs per phone and 10 per IP every 15 minutes; at most 5 code attempts per phone and 20 per IP. If Upstash is unreachable, requests are refused. |
| Server | Supabase Edge Functions | `request-otp`, `connect-buyer` (verifies the OTP, reads the offer from the database, runs `calculateNetReturn()`, HMACs and encrypts the phone, writes the deal snapshot) and `buyer-deal`. |
| Database | Supabase Postgres + RLS | Public can read only verified buyers' active offers. Deals can't be changed. The vault has no access rules, so no client can read it. Buyers get the farmer's phone only after a deal is `MUTUAL_ACCEPTED`. |

**Buyer side:** a buyer signs in with Supabase Auth. In `buyer_profiles`, set that buyer's `user_id` to their login ID and set `is_kyc_verified = true` once you've checked their KYC. They then call `buyer-deal` with `accept`, `decline` or `contact`. A buyer dashboard page is not built yet.

**Cloudflare (optional):** to add Cloudflare's WAF and DDoS protection, serve the site from your own domain through Cloudflare. If you also route the function URLs through Cloudflare, the per-IP limits use Cloudflare's `cf-connecting-ip` header automatically.
