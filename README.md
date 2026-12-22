# LocaHome

LocaHome is a React and Vite real-estate marketplace prototype.

## Supabase configuration

The production build receives the public Supabase project URL and publishable client key from the deployment workflow. For local development, create a root-level `.env.local` file with:

- `VITE_SUPABASE_URL` = the project URL (without `/rest/v1`).
- `VITE_SUPABASE_PUBLISHABLE_KEY` = the project's publishable key (or the legacy `VITE_SUPABASE_ANON_KEY`).

Only publishable client keys belong in `VITE_*` variables because Vite embeds them in the browser bundle. Never use a `service_role` or secret key in frontend code.

## Development

```sh
npm install
npm run dev
```

Create a production build with:

```sh
npm run build
```

Authentication uses Supabase Auth. Property browsing and publishing use the
Supabase `properties` table; configure that table and its access policies in
your Supabase project before testing database-backed features.
Supabase confirmation and password-reset emails are controlled by Auth email
templates in the Supabase dashboard, not by this repository. Update those
templates to use the LocaHome brand if they contain the previous name.

## Homepage experience

The homepage is a rental-only marketplace: location, rental category, budget,
currency, and rental-period filters search published rental listings. Property
publishing is restricted to rentals; sale/buy controls and buyer roles have been
removed. Hotel discovery, verified hotel details, room selection, guest booking
history, and hotel-owner onboarding/booking management are integrated into the
main experience.
Category shortcuts use the existing `property_type` field. Featured properties
are read from Supabase only. The app does not seed demo listings or ratings:
if Supabase is unavailable or has no published rows, the page displays an
explanatory empty state. A property photo is optional; listings without one use
a neutral visual placeholder.

The navigation collapses into an accessible menu on tablet and mobile while
keeping account, profile, notifications, and language controls available.
French remains the default language, with English and Arabic (RTL) supported.
Footer contact links route users to listings and in-app messages; no unprovided
email address or phone number is displayed.

## Profiles and market settings

Apply `supabase/migrations/20261216140000_profiles_and_listing_markets.sql` in
the Supabase SQL Editor (or with the Supabase CLI) before using profile editing.
It creates/backfills profiles linked to Auth, enables owner-only profile
policies, and installs the profile-on-signup trigger. If `public.properties`
exists, it also adds listing ownership and a MAD-default currency column;
pre-existing listings receive MAD if that column is new.

After applying the migration, sign in and open the dashboard to edit your name,
phone, country, city, profile photo, and one or more roles. France profiles use EUR
for newly published listings; Morocco profiles use MAD. The dashboard shows
owned listings to owners, agents, agencies, and investors, and saved rental
properties to tenants and investors.

## Password recovery and user media

Apply
`supabase/migrations/20261217100000_user_media_and_conversation_profiles.sql`
after `20261216140000_profiles_and_listing_markets.sql`,
`20261216161000_property_image_galleries.sql`, and
`20261216152000_internal_messaging.sql` (along with the required property
ownership migration). It creates the public `locahome-media` Storage bucket with
a 10 MB image limit and
owner-scoped upload/deletion policies, plus a security-definer RPC that returns
only the profile name and avatar for the other participant in the signed-in
user's conversations. The RPC does not expose arbitrary profile rows.

The bucket serves public listing images and avatars; uploaded media URLs are
therefore publicly viewable. Authenticated users can only upload or delete
objects under their own user-ID folder. The listing form accepts JPEG, PNG, and
WebP uploads (up to 12 images per listing), previews and reorders them, and keeps
existing gallery URLs when editing. Profile photos can be uploaded, replaced,
or removed; existing external avatar URLs remain supported.

Password reset emails use Supabase Auth's configured email template and redirect
to the application's root URL. Add each deployed application origin to Supabase
Auth's allowed redirect URLs before testing. The recovery link opens a form that
updates the password through Supabase Auth; passwords are not stored by the app.

## Property publishing permissions

Before deploying property publishing, inspect the live table columns and RLS
policies in the Supabase SQL Editor:

```sql
SELECT column_name, data_type, column_default, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'properties'
ORDER BY ordinal_position;

SELECT policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'properties'
ORDER BY policyname;
```

Then run
`supabase/migrations/20261216151100_properties_owner_policies.sql`. It adds
`owner_id` if absent, defaults it to `auth.uid()`, grants the required table
permissions, and adds public-read and owner-guarded write policies without
deleting property rows or replacing existing policies. The app's current
properties schema has no publication-status field, so the public-read policy
treats rows in this table as published.

Afterward, rerun the policy query above. Confirm the `locahome_properties_*`
policies exist and inspect any pre-existing restrictive policies, which may
further limit access. Test publishing while signed in, browsing while signed
out, and update/delete attempts from a second account; only the owner should
be able to modify or delete a listing.

## Advanced property search

After applying the profiles/market migration (which adds the listing currency)
and the property ownership migration, run
`supabase/migrations/20261216153500_advanced_property_search_fields.sql` in the
Supabase SQL Editor. The additive migration adds `country` and
`property_type` fields and search indexes. It does not guess values for old
listings; their new fields remain null and can be found with the **Not
specified** filter until their location/type is known.

The app now enforces `type = 'Rent'` at the database boundary and uses the
`rental_period` field to distinguish daily, weekly, monthly, and yearly rentals.
The search purpose menu exposes only **Daily rental**, **Weekly rental**,
**Monthly rental**, and **Yearly rental**. Search filters are combined
in the Supabase query, including city, currency, price, area, bedrooms, and
bathrooms. Price ranges use the selected listing currency and rental period;
sorting groups unlike currencies and price periods rather than implying an
exchange rate or comparable time unit. New Morocco listings store MAD and new
France listings store EUR. The result count reflects matching query rows.

Run
`supabase/migrations/20261216162300_rental_periods_and_availability.sql` in the
Supabase SQL Editor after the existing property schema migrations. It
additively adds `rental_period`, optional availability dates, and optional
check-in/check-out times. Existing `Rent` rows are assigned a monthly period;
the marketplace is rental-only; legacy sale rows are not accepted by the
current database constraints. Daily and weekly listings can optionally specify
dates and times in the publishing form and display them on the detail page.
Rental booking requests are supported by the existing booking tables; payment
processing is not yet connected.

## LocaHome AI assistant

The **LocaHome AI** section is available from the main navigation and the signed-in
dashboard. It currently uses transparent, localized rules; no external AI model
or paid provider is configured, and no AI API key is required.

The assistant can search the Supabase `properties` table by budget/currency or
city, compare two or more real listings, and calculate an explicitly
indicative price range from at least two matching listings. Estimates use
observed price-per-square-metre minimum/maximum for the selected city, listing
purpose, currency, and optional property type (up to 100 newest matches).
Procedure explanations are general checklists and are not legal advice. Search
and estimation use the signed-in user's ordinary Supabase client and depend on
the public property read policy; database errors are shown in the assistant.
Demo listings are never used as AI recommendations, comparisons, or estimation
data. Conversation history is kept in React state for the current page session
and is cleared on reload.

For database-backed features, configure the public Supabase URL and publishable
key as described above, and apply the property schema/search migrations before
testing. No AI migration is required. The assistant has not been verified
against a live Supabase project; test it with real published listings in both
MAD and EUR before relying on its results.

## Internal messaging

Apply the messaging migration
`supabase/migrations/20261216152000_internal_messaging.sql` in the Supabase SQL
Editor after the properties schema and
`supabase/migrations/20261216151100_properties_owner_policies.sql` are in
place. If earlier migrations have not been applied, run
`20261216140000_profiles_and_listing_markets.sql`,
`20261216151100_properties_owner_policies.sql`, then
`20261216152000_internal_messaging.sql`, in that order. The messaging
migration is additive: it creates participant-protected conversations and
messages, does not remove existing property data, and optionally adds the
tables to Supabase Realtime. The app also refreshes messages periodically if
Realtime is unavailable.

To verify messaging, use two separate authenticated accounts:

1. Sign in as account A and publish a property.
2. Sign in as account B, open that property, choose **Contact owner**, and send
   a message.
3. Sign back in as A, open **Messages** on the dashboard, confirm the incoming
   message and unread indicator, then reply.
4. Return to B and confirm the reply appears; open the conversation and check
   that its unread indicator clears.
5. Confirm the accounts cannot see each other's unrelated conversations. A
   property without an assigned `owner_id` cannot be contacted.

Messaging has not been verified against the live Supabase project or with two
separate accounts yet. Do not treat it as production-verified until these
steps have been completed after applying the migrations.

## In-app notifications

After applying the internal messaging migration, run
`supabase/migrations/20261216153000_message_notifications.sql` in the Supabase
SQL Editor. It creates recipient-scoped notifications and adds a database
trigger that creates one for each newly received message. The migration is
additive and does not change existing message or property records. Notification
Realtime is added when available; the app also refreshes notifications every
10 seconds.

To test with two separate accounts, first apply the profiles/market, property
ownership, internal messaging, and message notification migrations in that
order (skip migrations already applied). Sign in as account A and publish a
property. Sign in as account B, contact A through that listing, and send a
message. Sign back in as A and verify the bell count and notification appear.
Click it to open the associated conversation and mark the notification read.
Send a reply as A, sign in as B, and verify B receives a notification too.
Finally, test **Mark as read** and **Mark all as read** and verify each account
only sees its own notifications.

The notifications migration has not been applied to Supabase or tested with
two accounts.

## Dedicated property pages

Each listing opens at a shareable `/properties/<database-id>` URL and is loaded
from the Supabase `properties` table. Direct visits, browser back/forward, and
refresh are supported by the Vite development server. Configure your production
static host to rewrite unknown paths to `index.html` so direct property URLs
also work after deployment.

Apply
`supabase/migrations/20261216161000_property_image_galleries.sql` in the
Supabase SQL Editor after the `properties` table exists and before publishing
listings with multiple photos. It additively adds `images text[]`, preserves
existing rows, and copies a legacy primary `image` into the gallery when
needed. The primary photo remains supported. The listing form supports selecting
multiple local image files or adding external photo URLs, and preserves existing
photos when a listing is edited. This migration has not been applied to Supabase.

The detail page shows the listing's stored price/currency, location, purpose,
type, area, rooms, description, and photos; it uses actual Supabase records for
similar listings and excludes the current listing. A map is deliberately
withheld unless the record contains valid coordinates and an explicit
`location_verified` flag. The current schema does not provide verified location
coordinates, so listings without those fields display the explanation instead
of a guessed map.

To test two different property pages:

1. Apply the existing profiles/market, property ownership, advanced-search,
   and property-gallery migrations in order (skip ones already applied).
2. Sign in and publish two real listings, ideally with different photos and
   locations; use only image URLs you have permission to publish.
3. Open each listing from the homepage. Confirm the URL contains its distinct
   database ID, photos/details match that listing, and similar listings never
   include the current one.
4. Copy or share each URL in a new tab, refresh it, and use browser back and
   forward to check direct loading and navigation.
5. To verify the owner contact action, use a second authenticated account,
   choose **Contact owner**, and confirm the conversation appears in the
   existing Messages dashboard. The messaging migration and its two-account
   checks are described above.

Property detail pages have not been verified against a live Supabase project
or with two accounts. The gallery migration is required for new multi-photo
publishing; pre-existing single-photo listings continue to use their `image`
field.

## Rental availability and occupancy

After applying the property ownership policies migration, run
`supabase/migrations/20261216163100_property_occupancy.sql` in the Supabase SQL
Editor. If rental periods have not already been set up, first run
`supabase/migrations/20261216162300_rental_periods_and_availability.sql`.
The occupancy migration requires the existing `properties` table and its
`owner_id` column; it fails explicitly if either prerequisite is missing.

The migration adds an availability status to properties and creates
`property_occupancy_periods`. Owners can mark rental listings Available,
Temporarily unavailable, or add/edit/cancel dated occupied periods. Current
occupancy is derived from those periods; the next available date is calculated
after the active and any consecutive occupied dates. A database exclusion
constraint rejects overlapping inclusive date ranges, including concurrent
overlap attempts. Daily, weekly, monthly, and yearly pricing remains the
listing's separate `rental_period`; no reservation or payment system is
created.

Public visitors can view only each period's property ID and dates. Only signed
in owners can create, edit, or cancel periods for their own rental listings.
The table stores no tenant names, contact information, or other private
booking details. If a listing is temporarily unavailable, its calendar marks
unoccupied dates as unconfirmed rather than promising availability. The
migration is additive and has not been applied to Supabase.

To test after applying the prerequisites and occupancy migration:

1. Sign in as owner account A and publish a real rental listing. Open its
   dashboard and add an occupied start/end date range.
2. Add a second overlapping range and confirm the UI rejects it. For the
   database-level check, attempt an overlapping insert in the Supabase SQL
   Editor using that property ID; the exclusion constraint should reject it.
3. Edit the period and confirm the owner's calendar changes; cancel it and
   confirm the dates return to available. Mark the listing temporarily
   unavailable and confirm its unoccupied calendar dates are shown as
   unconfirmed.
4. Open the public property page while signed out or as account B. Confirm the
   availability badge, occupied dates, and next available date are visible,
   while owner editing controls are absent. Verify account B cannot create,
   edit, or cancel account A's periods.
5. Add consecutive occupied periods around today's date and confirm the
   displayed next available date is the first day after the consecutive
   occupied dates.

Availability management has not been verified against a live Supabase project
or with two accounts. Do not treat it as production-verified until these checks
pass after applying the migration.

## Rental booking requests

Before enabling booking requests, apply the existing schema migrations if they
are not already installed, in this order:

1. `20261216140000_profiles_and_listing_markets.sql`
2. `20261216151100_properties_owner_policies.sql`
3. `20261216162300_rental_periods_and_availability.sql`
4. `20261216163100_property_occupancy.sql`
5. `20261216152000_internal_messaging.sql`
6. `20261216153000_message_notifications.sql`
7. `20261216165200_rental_bookings.sql`
8. `20261216174500_fix_request_rental_booking_listing_alias.sql`
9. `20261216175000_fix_request_rental_booking_participant_ambiguity.sql`
10. `20261216175500_reliable_rental_booking_decision_notifications.sql`

Run each file in the Supabase SQL Editor. The new booking migration checks for
the required profile, property, occupancy, messaging, and notification tables
and will stop if prerequisites are missing. It creates private
`rental_bookings` records and database RPCs; it does not create demo bookings.
For an existing database with the booking schema installed, apply corrective
migrations 9 and 10 in order if they have not already been applied. Migration 9
replaces the request RPC with unambiguous local variable names, qualified
conversation references, and the existing named unique constraint. Migration
10 repairs booking-decision notification routing and enables tenant cancellation
of pending requests. Neither correction changes booking, message, or
notification records or alters RLS policies.

Tenants choose check-in and check-out from an availability calendar. Check-out
is exclusive: the stay covers nights from check-in through the night before
check-out. Each started pricing unit is charged in full: daily by night,
weekly by groups of 7 nights, monthly by groups of 30 nights, and yearly by
groups of 365 nights. The page shows an estimate; the database independently
validates dates and listing price and stores the authoritative total in the
pending request. Requests are never auto-accepted and there is no payment
processing.

Owners can accept or reject pending requests, cancel accepted bookings, and
mark an accepted booking completed after check-out. Tenants can cancel their
own pending requests. Booking decision notifications go to the other booking
participant, and the database deduplicates each booking event. Accepted
bookings appear directly in public availability calendars without creating
duplicate occupancy-period rows. Database locking, an accepted-booking
exclusion constraint, and a trigger prevent conflicting manual occupancy
periods.
Booking details are visible only to the tenant and the current property owner.
The owner's booking dashboard can show the tenant's profile name, phone,
country, city, and photo. Booking requests create a conversation in the
existing messaging system, so either party can continue the discussion from
their dashboard.

To test with two separate accounts after applying the migrations:

1. Account A publishes a rental listing with a positive MAD or EUR price and
   one of the four rental pricing periods. Confirm the detail page disables
   dates already occupied or accepted.
2. Account B selects available dates and submits a request with an optional
   message. Confirm B's dashboard shows **Pending**, the computed nights and
   total; confirm the request does not yet block public availability.
3. Sign in as A. Confirm the notification and owner dashboard show the request
   and B's profile details. Accept it, then confirm B gets a notification and
   the dates are blocked on the property calendar.
4. Confirm B receives a notification when A accepts or rejects a request.
   Submit another overlapping pending request (from B or a second tenant) and
   confirm it cannot be accepted after the first request is accepted. Test
   cancelling a pending request as B and confirm A is notified; test
   cancelling an accepted booking as A and confirm B is notified. Rejected and
   cancelled dates should be released.
5. Open the booking's **Message participant** action as each account and
   confirm it opens their shared conversation. Verify unrelated accounts
   cannot query the booking row or view the tenant profile.
6. After the accepted stay's check-out date, sign in as A and mark it completed.
   Confirm the final status appears in both parties' booking histories.

The latest corrective migration must still be applied to Supabase where the
booking request RPC is installed. It updates decision notifications and allows
tenants to cancel their own pending requests; it does not alter existing
booking, message, or notification records. This workspace cannot verify the
live database or confirm booking behavior with two accounts.

## Trust, moderation, and administration

The trust workflow is additive and uses the existing profiles, properties,
bookings, and authentication records. Before applying the new trust migration,
apply any missing prerequisites in this order:

1. `supabase/migrations/20261216140000_profiles_and_listing_markets.sql`
2. `supabase/migrations/20261216151100_properties_owner_policies.sql`
3. `supabase/migrations/20261216152000_internal_messaging.sql`
4. `supabase/migrations/20261216153000_message_notifications.sql`
5. `supabase/migrations/20261216161000_property_image_galleries.sql`
6. `supabase/migrations/20261216162300_rental_periods_and_availability.sql`
7. `supabase/migrations/20261216163100_property_occupancy.sql`
8. `supabase/migrations/20261216165200_rental_bookings.sql`
9. `supabase/migrations/20261216174500_fix_request_rental_booking_listing_alias.sql`
10. `supabase/migrations/20261216175000_fix_request_rental_booking_participant_ambiguity.sql`
11. `supabase/migrations/20261216175500_reliable_rental_booking_decision_notifications.sql`
12. `supabase/migrations/20261217100000_user_media_and_conversation_profiles.sql`
13. `supabase/migrations/20261217120000_marketplace_trust_moderation.sql`

Skip files already applied. Run the new migration manually in the Supabase SQL
Editor after its prerequisites; migrations are not executed by the application.
It adds completed-booking-only reviews with a unique booking constraint,
identity/property verification requests, a private document bucket, reports,
moderation status, secure administrator RPCs, booking status history, and a
transactional-email outbox. It does not seed reviews, appoint administrators,
delete user records, or change the booking price/approval rules. Property
status history begins at migration time; old booking states are not fabricated
or backfilled.

Public account signup never grants administrator access. After creating and
verifying an administrator account, bootstrap its authorization manually in
the SQL Editor using that account's actual Auth UUID:

```sql
INSERT INTO public.platform_admins (user_id)
VALUES ('<existing-auth-user-uuid>')
ON CONFLICT (user_id) DO NOTHING;
```

Do not use `profiles.roles` as an administrator grant. Administrator RPCs
check the private `platform_admins` table in the database; the interface alone
does not provide authorization. The private
`locahome-verification` Storage bucket stores identity/property documents.
Documents are not public URLs; only their owner and authorized administrators
can read them, and admins use short-lived signed URLs.

Reviews can only be submitted by the tenant on a completed booking. Duplicate
reviews are rejected by the database. Reports can be submitted for another
account or property. Administrators can review verification requests, moderate
listings/reports, suspend accounts from marketplace write actions, and inspect
bookings. Existing booking actions and overlap constraints remain authoritative.

## Transactional emails and authentication mail

Booking, verification decision, and account suspension/reactivation events are
written to `marketplace_email_outbox` by database triggers. Deploy the
server-side worker after applying the trust migration:

```sh
supabase functions deploy marketplace-email-dispatcher
supabase secrets set RESEND_API_KEY=<provider-secret>
supabase secrets set EMAIL_FROM_ADDRESS='LocaHome <verified-sender@example.com>'
```

Configure `RESEND_API_KEY` and `EMAIL_FROM_ADDRESS` as private Edge Function
secrets in your deployment; never add them to `.env`, `VITE_*`, or browser
code. The function uses Supabase's server-provided `SUPABASE_URL` and
`SUPABASE_SERVICE_ROLE_KEY`. Configure a trusted scheduler (for example a
Supabase scheduled function or secured server-side cron) to POST to the
function endpoint with the service-role bearer token held in the scheduler's
secret store. Do not expose that endpoint credential to clients. The worker
retries delivery failures with backoff and the provider idempotency key.

Supabase Auth confirmation and password recovery continue to use Supabase
Auth's SMTP and email templates. Configure a verified SMTP sender, confirmation
and recovery templates, and the deployed app's allowed redirect URLs in the
Supabase dashboard. The email outbox does not send account confirmation or
password-reset links and never handles passwords.

## Property reviews, sharing, and verification checks

Property pages load only published properties for public visitors and update
their title, description, canonical URL, and Open Graph metadata from the
actual property record. A static SPA can update metadata for browsers after
React loads, but social crawlers that do not execute JavaScript may need
host-level prerendering or server-side rendering for per-property link previews.
Keep the existing static-host rewrite to `index.html` for direct
`/properties/<id>` visits.

After applying the trust migration, manually verify with real accounts:

1. Complete a booking as its owner, then confirm only the tenant can submit a
   review and a second submission for the same booking is rejected. Confirm
   the real review and aggregate appear on the property page.
2. Upload identity documents and confirm they cannot be fetched publicly or by
   another ordinary account. Bootstrap an admin, review the request, and verify
   the badge/status changes; test both approved and rejected outcomes.
3. Report a real listing and another account. Confirm ordinary users can only
   see their own report status, while an admin can triage and moderate.
4. Confirm hidden/removed listings disappear from public search but remain
   manageable by their owner and administrators. Attempt to alter verification
   flags as an owner and confirm the database rejects it.
5. Change a booking status and confirm both participants see only their
   booking's status history. Verify cancellation actions still follow the
   existing rules and no payment is requested or simulated.
6. Trigger a booking email event, run the secured dispatcher, and verify
   delivery, retry behavior, and the outbox state. Test Auth confirmation and
   recovery separately with the configured SMTP templates.

This repository cannot run Supabase migrations, bootstrap a real administrator,
verify external email delivery, or test the workflows against live accounts.
These features must not be considered live or production-verified until the
manual migration, service configuration, and checks above are complete.


## Hotels and hotel bookings

The main app includes hotel search, verified hotel details, room selection,
instant booking or owner-approved booking requests, guest reservation history,
and a hotel-owner dashboard. Hotel owners can create a hotel profile, choose
room-type or individual-room inventory, set MAD/EUR pricing, select booking
mode, and accept or reject requests. New hotels remain hidden until a platform
administrator verifies them.

Apply these migrations in timestamp order after the existing hotel core tables
are present:

- `20261222133000_hotel_booking_workflows_secure.sql`
- `20261222140000_international_hotel_currency_support.sql`
- `20261222143000_remove_buyer_profile_role.sql`
- `20261222150000_hotel_booking_mode_settings.sql`
- `20261222153000_hotel_admin_verification_and_rls_tuning.sql`
- `20261222160000_admin_list_hotels.sql`
- `20261222170000_host_application_verification.sql`

The trust center also accepts host applications with private identity and ownership/authorization documents. Only an authorized platform administrator can approve an application; approval adds the `owner` role. The host verification migration extends the existing secure verification workflow.

The admin dashboard includes a hotel verification queue. The `platform_admins`
table must contain at least one explicitly authorized administrator user ID;
the project does not silently promote the first registrant.

The hotel booking RPCs enforce participant authorization, date validation,
room capacity, booking mode, inventory locks, and notification records. Direct
client writes to hotel booking records are revoked. Hotel payments, refunds,
and automated email delivery are not yet implemented.
