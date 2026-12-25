# LocaHome implementation notes — 25 December 2026

This update keeps the existing Supabase data model and booking/payment records intact.

## Marketplace integration
- The public homepage now passes the configured Supabase client, active language, and login callback to the hotel and organized-trips marketplaces.
- The host workspace passes the same required props to the organized-trips marketplace.

## Hotels
- Hotel owners can enter and edit amenities separately for each room type or individual room.
- Room amenities are stored in the existing `hotel_room_types.amenities` and `hotel_rooms.amenities` columns.
- Existing hotel-level facilities, seasonal rates, inventory, booking rules, and reservation statistics remain in place.

## Organized trips
- The organizer form now captures departure city, transport type, accommodation type, included services, meals, and luggage information.
- These fields use the existing `trips` columns and `package_details` JSONB field.
- The public trip detail view displays the saved package information.

## Host workspace
- Host settings, including booking rules, cancellation policy, minimum/maximum stay, notifications, public profile visibility, and private bank details, are accessible from the host navigation.
- The host overview shows listing count, pending requests, accepted bookings, and a clearly labelled indicative booking total. The total is not presented as collected revenue because currencies may differ and payments are not enabled.

## Explicit scope
- No online payment gateway or payment processing was added.
- No existing user, listing, booking, hotel, trip, media, or payment-ledger records were deleted or reset.
- Staff roles, coupon redemption, scheduled message templates, and external channel-manager integrations still require dedicated implementation and security review.
