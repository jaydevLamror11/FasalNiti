# Security policy

FasalNiti handles farmers' phone numbers and buyer deals, so security reports are taken seriously.

## Reporting a vulnerability

**Please do not open a public issue for a security problem.**

- Preferred: GitHub → this repository → **Security** tab → **Report a vulnerability** (private).
- Or email **fasalniti@gmail.com** with the subject `SECURITY: <short title>`.

Please include what is affected, steps to reproduce, and the impact you expect. You will get a reply
within **3 working days** and a fix plan within **10 working days** for confirmed issues. Please give us
a reasonable time to fix before any public disclosure. Good-faith research that follows this policy is
welcome; do not access other people's data, degrade the service, or send spam/OTP floods.

## Supported versions

Only the latest code on `main` (what is deployed) receives security fixes.

## In scope

- The website (Firebase Hosting) and the Supabase Edge Functions in `supabase/functions/`
- Database Row-Level Security policies in `supabase/migrations/`
- Leaks of secrets or personal data (phone numbers, OTPs, API keys)

## How the project protects itself

- No secrets in the browser: data.gov.in, Sarvam, Supabase service and Upstash keys are server-only.
- Phone numbers are stored AES-256-GCM encrypted with an HMAC for lookup; deal records are immutable.
- Row-Level Security on every table; prices sent by a browser are ignored (server recalculates).
- Rate limits on OTP, voice and price endpoints; requests are refused if the rate limiter is down.
- GitHub secret scanning with push protection, Dependabot alerts and security updates, and CodeQL
  code scanning are enabled on this repository.
