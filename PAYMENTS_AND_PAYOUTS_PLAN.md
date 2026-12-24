# LocaHome Payment & Marketplace Payout Plan

## Current implementation status

The Supabase production database now contains a server-managed payment ledger foundation:

- `payment_transactions`: booking-linked payment records, currency minor units, commission snapshot, host net, provider references, idempotency key and payment state.
- `payment_webhook_events`: provider event inbox with a unique provider/event key for replay-safe processing.
- `payment_refunds`: full/partial refund ledger with a database guard that prevents cumulative refunds exceeding the captured amount.
- `host_payment_accounts`: host onboarding and payout-account status, private to server-side functions.
- `platform_commission_rules`: per-country / booking-type / currency commission rules. Morocco rental and hotel bookings currently have an active 8% (800 bps) rule in MAD; other markets must be configured and approved separately.
- `host_payouts`: provider payout tracking.

All six tables have RLS enabled. `anon` and `authenticated` have no direct table privileges. Only `service_role` has server-side CRUD privileges. Never store PAN, CVC, or card authentication secrets in LocaHome.

## Provider strategy

### Morocco (MAD): Aslan Marketplace — first integration candidate

Aslan documents hosted checkout, marketplace seller onboarding (KYC/KYB), split payments, seller commissions, payouts and signed webhooks. Its public payment API currently documents MAD only. The webhook signature uses timestamped HMAC-SHA256 and requires replay protection; checkout POSTs support idempotency keys.

Before contracting, confirm in writing:
- LocaHome's rental and hotel marketplace use case is accepted.
- The legal merchant / funds-flow model and who is responsible for refunds, chargebacks and customer disputes.
- Seller onboarding requirements and whether individual landlords/hosts are eligible.
- Split settlement timing, reserves, payout thresholds, fees and refund/chargeback costs.
- International-card acceptance for guests paying from outside Morocco.
- Production and sandbox credentials, webhook signing secret, and seller API contract.

Official references:
- https://aslan.ma/marketplace
- https://doc.aslanpay.ma/

### France / European expansion: Stripe Connect or another regulated marketplace PSP

Stripe currently lists France as a supported business country, but does not list Morocco as a supported Stripe account country. Stripe says opening an account in another country requires a legal entity, tax ID, physical location, phone number and bank account in that country. Therefore Stripe is not a safe assumption for a Morocco-only entity.

Official references:
- https://stripe.com/global
- https://support.stripe.com/questions/requirements-to-open-a-stripe-account-in-another-country

Adyen for Platforms and Mangopay may be evaluated for a France/EU entity after confirming LocaHome's entity and seller-country eligibility. Do not route Moroccan sellers through a European provider unless its contract and payout country rules explicitly allow it.

## Required launch gates

1. Confirm LocaHome's legal operating country/entity and bank account country.
2. Sign a marketplace agreement with the selected payment provider(s).
3. Complete platform merchant KYC/KYB and host/seller KYC/KYB.
4. Approve the commission schedule and who pays provider fees/taxes.
5. Add provider secrets only to Supabase Edge Function secrets; never to Vite/browser environment variables or Git.
6. Implement server-only checkout creation using booking data read from Supabase, not client-supplied amounts.
7. Verify signed webhooks, event timestamps, provider transaction amount/currency, and idempotency before marking a payment paid.
8. Implement refunds and payout release only through provider APIs and verified provider events.
9. Test sandbox success, decline, expiry, duplicate webhook, replayed webhook, partial refund, full refund, cancellation and payout failure.
10. Enable live mode only after legal, provider and operational sign-off.

## Morocco commercial settings approved

The platform commission is set to 8% (800 basis points) for both rental and hotel bookings in Morocco (MA/MAD), with no fixed platform fee. The rules are active in the database. The checkout function also requires `ASLAN_DEFAULT_COMMISSION_BPS=800` to match the provider's configured marketplace commission. Provider processing fees and their allocation remain subject to written agreement with Aslan; do not assume they are included in the 8% platform commission.

## Important product rule

A redirect to a success page is not proof of payment. A booking must never be marked paid based only on browser navigation. The server must verify the provider's signed webhook (and reconcile provider amount, currency, booking reference and transaction state).


## Implemented in LocaHome (2026-12-24)

Three Supabase Edge Functions are now deployed:

- `locahome-aslan-checkout` — JWT-protected. Reads the booking from Supabase, checks that the caller is the guest/tenant, requires an accepted booking, MAD currency, verified Aslan host payout account, an active country/type/currency commission rule, and a provider commission setting that matches the local rule. It creates a hosted Aslan checkout session with an idempotency key. It is disabled until required secrets and marketplace onboarding are configured.
- `locahome-aslan-webhook` — public provider callback with JWT verification disabled only for the webhook route. It verifies the documented timestamped HMAC-SHA256 signature over the raw body, rejects timestamps outside the 5-minute window, stores events idempotently, and checks payment amount/currency before updating the payment ledger.
- `locahome-payment-status` — JWT-protected status lookup used by the return notice; browser redirects are not treated as payment confirmation.

The payment CTA is wired into accepted rental bookings and hotel guest bookings. The UI and functions remain fail-closed until Aslan credentials, marketplace approval, and seller onboarding are completed.

Database protections added:
- One active payment attempt per rental booking.
- One active payment attempt per hotel booking.
- Refund amount cannot exceed the original captured amount.
- Payment ledger tables are RLS-enabled and inaccessible to anon/authenticated; service_role only.

### Supabase Edge Function secrets to configure (never commit or paste into chat)

- `ASLAN_API_SECRET`: sandbox secret key first (`sk_test_...`).
- `ASLAN_WEBHOOK_SECRET`: signing secret from Aslan webhook configuration.
- `ASLAN_MODE`: `test` initially; do not set `live` until formal go-live approval.
- `ASLAN_MARKETPLACE_ENABLED`: keep `false` until Aslan confirms the rental/hotel marketplace use case and seller split onboarding in writing.
- `ASLAN_DEFAULT_COMMISSION_BPS`: must exactly match the Aslan vendor/platform commission configured by Aslan.
- `LOCAHOME_APP_URL`: `https://applocahome.mehadano.workers.dev`.
- `LOCAHOME_ALLOWED_ORIGIN`: the exact production app origin.

Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Do not expose the service role key in the browser.

### Still blocked on external onboarding / business decisions

- Aslan sandbox account, API secret and webhook signing secret.
- Written confirmation that LocaHome's rental and hotel marketplace is accepted and seller KYC/payouts are available for Moroccan hosts.
- Seller onboarding and the Aslan vendor IDs saved to `host_payment_accounts` only after provider verification.
- Written confirmation that Aslan's provider-side marketplace commission is exactly 8% (800 bps), matching the active Morocco database rules; confirm provider processing fees and their allocation separately.
- Confirmation of Aslan's exact event payload mapping using a real sandbox webhook.
- Sandbox verification of the already-wired payment CTA and payment-status UI for accepted rental and hotel bookings, including success, decline, expiry and duplicate/replayed webhooks.

The checkout function intentionally fails closed until these gates are satisfied. No real payment can be taken with the current configuration.
