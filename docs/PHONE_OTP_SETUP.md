# LocaHome phone OTP setup (Twilio Verify)

The frontend now includes an optional phone OTP sign-in flow alongside the existing email/password flow. Phone authentication is delivered and verified by Supabase Auth; the browser never creates or stores OTP codes.

## Selected SMS provider

Use **Twilio Verify** for the first production integration. Supabase documents Twilio Verify as its specialized OTP option and recommends it for most phone-verification use cases. This keeps code generation, verification, and expiry with the verification provider.

## One-time dashboard setup

1. Create or sign in to a Twilio account: https://www.twilio.com/try-twilio
2. In Twilio Console, open **Verify → Services** and create a Verification Service for LocaHome.
3. Copy the **Verify Service SID** (starts with `VA`). Do not put it in frontend source code.
4. Open the active Supabase project **Myhabitra** (project ref: `zrmjxixfxzjfopanhfje`).
5. Go to **Authentication → Sign In / Providers → Phone**.
6. Enable Phone provider and select **Twilio Verify** as the SMS provider.
7. Paste the Twilio Verify Service SID and save. Supabase's provider configuration may request the Twilio credentials depending on the selected provider mode.
8. Configure the SMS/OTP rate limits and enable CAPTCHA protection (Cloudflare Turnstile is suitable for the existing Cloudflare-hosted site).
9. Add your own phone number as an allowed test recipient if the Twilio account is still in trial mode, then test an OTP end-to-end.
10. Before public launch, upgrade/verify the Twilio account and confirm the sender, destination-country coverage, and message templates comply with each destination's rules.

## Frontend flow

- Login modal → **Continue with phone (OTP)**.
- Enter the phone number in E.164 format, e.g. `+2126XXXXXXXX`.
- Send SMS, then enter the 6-digit code.
- Supabase Auth `signInWithOtp` sends the code; `verifyOtp({ phone, token, type: "sms" })` verifies it and creates the session.
- Email/password login remains available and is not removed.

## Important account behavior

Phone OTP sign-in may create a new Supabase Auth user for a phone number. Supabase does not automatically merge that new phone identity with an existing email/password account. Do not assume that two accounts belong to the same person just because they later provide the same profile details; account linking needs a separate, authenticated verification flow.

## Costs and limits

Twilio Verify charges a base fee per successful verification plus destination-specific channel delivery fees. The exact total for Morocco and other countries must be checked in Twilio Verify pricing/Console; standard Programmable Messaging rates are not a substitute for Verify pricing. Supabase also applies OTP/SMS rate limits. Do not remove those limits to make testing easier.

- Supabase phone login: https://supabase.com/docs/guides/auth/phone-login
- Twilio Verify pricing: https://www.twilio.com/en-us/verify/pricing
- Twilio Morocco SMS pricing reference: https://www.twilio.com/en-us/sms/pricing/ma
- Twilio Morocco SMS guidelines: https://www.twilio.com/en-us/guidelines/ma/sms
