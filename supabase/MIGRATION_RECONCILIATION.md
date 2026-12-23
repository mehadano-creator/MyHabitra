# Supabase migration reconciliation status

**Do not run `supabase db push` against production until this file is updated and the migration history is fully reconciled.**

The production database has 54 recorded migrations; the repository has 55 active SQL files. Duplicate local version numbers have been removed, and files whose migration names match production history have been renamed to the recorded production versions.

There are still 16 production migration records whose SQL files are not present in `supabase/migrations`, and 17 repository migrations whose names are not present in the production history. These differences are not safe to resolve by blindly marking migrations as applied or by pushing every local file: some missing SQL is part of the hotel schema, RLS policies, messaging reconciliation, host settings, and property fields.

## Production migration records missing from the repository

| Version | Migration |
| --- | --- |
| 20261222102156 | harden_public_views_security_invoker |
| 20261222102216 | restrict_trigger_function_execution |
| 20261222102422 | restore_safe_public_view_inputs |
| 20261222103749 | hotel_system_core_tables |
| 20261222113226 | hotel_room_capacity_sum_fix |
| 20261222113623 | hotel_multi_room_total_price_fix |
| 20261222114001 | sync_hotel_room_currency_on_hotel_update |
| 20261222131343 | host_settings |
| 20261222142109 | internal_messaging_reconciled |
| 20261222142111 | message_notifications_reconciled |
| 20261222142112 | user_media_and_conversation_profiles_reconciled |
| 20261222151449 | add_property_amenities |
| 20261222153120 | add_property_map_coordinates |
| 20261222153148 | add_properties_updated_at |
| 20261222153221 | grant_hotel_rooms_data_api_access |
| 20261223134751 | add_hotel_reviews_guest_id_index |

## Repository migrations absent from production history

These files must be reviewed against the live schema before deciding whether to apply, archive, or replace them:

- create_properties_table
- profiles_and_listing_markets
- properties_owner_policies
- internal_messaging
- message_notifications
- advanced_property_search_fields
- property_image_galleries
- rental_periods_and_availability
- property_occupancy
- rental_bookings
- fix_request_rental_booking_listing_alias
- fix_request_rental_booking_participant_ambiguity
- reliable_rental_booking_decision_notifications
- user_media_and_conversation_profiles
- marketplace_trust_moderation
- allow_international_rental_booking_currency
- sync_hotel_room_currency

## Product-safety note

The un-applied `remove_commercial_property_category` migration was moved to `supabase/archive`. LocaHome supports commercial rentals, so that migration must never be applied.

## Validation

Run `npm run check:migrations` to verify every active migration filename and ensure version numbers are unique. This local check does not replace reconciliation against the production migration history.
