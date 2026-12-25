# LocaHome 2.0 release checklist

## Branches and data safety

- New frontend: `locahome-v2-rebuild`
- Archived previous frontend: `locahome-v1-archive` (snapshot of `main` before replacement)
- Production branch `main` has not been changed by the rebuild.
- The rental property category migration `20261225170000_expand_rental_property_categories.sql` has been applied and verified on the production Supabase project. Existing listings were preserved.
- Existing Supabase users, listings, bookings, messages and uploaded media are retained.

## Implemented in the rebuild

- Rental-only homepage, category search and property cards.
- Rental detail gallery, guest capacity, amenities and date-based booking request.
- Owner dashboard for listings, archive action and rental booking decisions.
- Profile editing with avatar and cover uploads.
- Private conversations, in-app notifications and notification preferences.
- Account-synced property and hotel favorites.
- Verified-location map using the existing public map RPC.
- Verified hotel discovery, room selection and server-side booking RPC.
- Hotel owner onboarding, room types and booking decisions.
- LocaHome Trips discovery, organizer listings and participation requests.
- French / English / Arabic language selector with Arabic RTL direction.
- Morocco listings use MAD; France listings use EUR.

## Required before production switch

- The rental category migration is complete. Its validated constraint allows residential, holiday, student, serviced apartment, office, coworking and flexible-space rentals; existing listings were preserved.
- Run a real end-to-end test with a tenant and a property owner: sign up, create a listing, upload photos, request dates, accept/reject, message, and verify notifications.
- Run a real hotel test with an owner and guest, including room availability and instant/request-to-book modes.
- Run a real Trips organizer/participant test and confirm capacity handling.
- Complete translation review for every inner form and status message in French, English and Arabic.
- Decide and implement payment provider(s). The current build does not collect payments.
- Confirm production Supabase environment variables and Cloudflare secrets are present.

## Deployment path

The production workflow `.github/workflows/deploy-cloudflare.yml` deploys only on pushes to `main` (or manual workflow dispatch). A merge of the rebuild into `main` will therefore deploy to Cloudflare. Do not merge until the database migration and end-to-end checks above are approved and complete.
