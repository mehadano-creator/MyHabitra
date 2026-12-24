# LocaHome transactional email delivery

The transactional email outbox and Supabase Edge Function are deployed. The Cloudflare Worker now has a five-minute Cron trigger that invokes the dispatcher. Delivery stays safely paused until the four Worker secrets below are configured.

## Required Cloudflare Worker secrets

Run these from the repository root. Wrangler prompts for each value; never commit these values or put them in Vite variables.

```bash
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put EMAIL_FROM_ADDRESS
```

- `SUPABASE_URL`: the project URL, e.g. `https://<project-ref>.supabase.co`.
- `SUPABASE_SERVICE_ROLE_KEY`: the Supabase server-only service-role key. Never use this in browser code.
- `RESEND_API_KEY`: a Resend API key for the verified sending domain.
- `EMAIL_FROM_ADDRESS`: a sender address on the verified domain, e.g. `LocaHome <notifications@example.com>`.

After setting the secrets, deploy the Worker:

```bash
npx wrangler deploy
```

The Worker checks that all four secrets exist before calling the Edge Function. The function independently verifies the service-role bearer token and only then accepts the Resend credentials from the Worker. If any secret is missing, the scheduled job logs that delivery is paused and leaves queued events untouched.

## Queue safety

The outbox can contain pending transactional events (booking lifecycle and host-verification outcomes); its count changes as events are added and processed. Check `marketplace_email_outbox` in Supabase before enabling delivery. Pending events remain queued when delivery credentials are missing; they are not automatically discarded. Once a verified sender and Resend key are configured, the scheduled dispatcher processes up to 25 events per run, uses each outbox ID as the provider idempotency key, and retries failures with backoff.

Review pending events in the dashboard before enabling delivery if any of their underlying bookings or verification requests are no longer current.

## Authentication password protection

Supabase leaked-password protection is a hosted Auth setting, not a SQL migration. It is available on the Supabase Pro plan and above. In the dashboard open **Authentication → Sign In / Providers → Email**, enable **Prevent use of leaked passwords**, and save. On the Free plan this feature is unavailable. LocaHome now enforces a stronger client-side rule for new sign-ups and password resets: at least 10 characters, including lowercase, uppercase, a number, and a symbol. This does not replace a server-side Supabase Auth policy, so keep the hosted Auth password settings as strong as the Free plan allows.
