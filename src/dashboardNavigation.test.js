import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("./App.jsx", import.meta.url), "utf8");
const dashboard = readFileSync(new URL("./components/AccountDashboard.jsx", import.meta.url), "utf8");

test("new app exposes authentication and account dashboard entry points", () => {
  assert.match(app, /AuthModal/);
  assert.match(app, /AccountDashboard/);
  assert.match(app, /onAuthStateChange/);
  assert.match(app, /setAccountOpen\(true\)/);
});

test("account dashboard reads the signed-in user's profile and owned listings", () => {
  assert.match(dashboard, /from\("profiles"\)/);
  assert.match(dashboard, /from\("properties"\)/);
  assert.match(dashboard, /eq\("owner_id",\s*user\.id\)/);
});

test("rental booking management uses the protected database RPC", () => {
  assert.match(dashboard, /rpc\("get_owner_rental_bookings"\)/);
  assert.match(dashboard, /rpc\("manage_rental_booking"/);
  assert.match(dashboard, /p_booking_id:\s*id/);
  assert.match(dashboard, /p_action:\s*action/);
});

test("homepage only requests public rental listings and filters by property type", () => {
  assert.match(app, /eq\("moderation_status",\s*"published"\)/);
  assert.match(app, /eq\("availability_status",\s*"available"\)/);
  assert.match(app, /eq\("type",\s*"Rent"\)/);
  assert.match(app, /item\.property_type/);
});

const messages = readFileSync(new URL("./components/MessagesCenter.jsx", import.meta.url), "utf8");
const notifications = readFileSync(new URL("./components/NotificationCenter.jsx", import.meta.url), "utf8");
const trips = readFileSync(new URL("./components/TripsMarketplace.jsx", import.meta.url), "utf8");

test("account workspace includes private messaging and recipient-scoped notifications", () => {
  assert.match(dashboard, /MessagesCenter/);
  assert.match(dashboard, /NotificationCenter/);
  assert.match(messages, /get_my_conversation_participant_profiles/);
  assert.match(messages, /from\("messages"\)/);
  assert.match(notifications, /eq\("recipient_id",\s*user\.id\)/);
  assert.match(notifications, /read_at/);
});

test("LocaHome Trips uses separate trips and trip booking tables", () => {
  assert.match(app, /TripsMarketplace/);
  assert.match(trips, /from\("trips"\)/);
  assert.match(trips, /from\("trip_bookings"\)/);
  assert.match(trips, /organizer_id:\s*user\.id/);
  assert.match(trips, /status:\s*"pending"/);
});

test("profile editor updates only the signed-in profile and uses the owned media bucket", () => {
  assert.match(dashboard, /from\("profiles"\)\.update\(payload\)\.eq\("id",\s*user\.id\)/);
  assert.match(dashboard, /from\("locahome-media"\)/);
});

const hotels = readFileSync(new URL("./components/HotelMarketplace.jsx", import.meta.url), "utf8");
const activeHotelMarketplace = readFileSync(new URL("./HotelMarketplace.jsx", import.meta.url), "utf8");
const hotelComponents = readFileSync(new URL("./HotelComponents.jsx", import.meta.url), "utf8");
const hotelBookingMigration = readFileSync(new URL("../supabase/migrations/20261222113132_hotel_booking_workflows_secure.sql", import.meta.url), "utf8");
const hotelOwner = readFileSync(new URL("./components/HotelOwnerPanel.jsx", import.meta.url), "utf8");

test("verified hotel bookings use the server-side booking RPC", () => {
  assert.match(hotels, /eq\("verification_status",\s*"verified"\)/);
  assert.match(hotels, /rpc\("create_hotel_booking"/);
  assert.match(hotels, /p_room_type_id/);
  assert.match(hotels, /p_room_ids/);
});

test("hotel owners manage their dashboard and booking decisions through protected RPCs", () => {
  assert.match(hotelOwner, /rpc\("get_my_hotel_dashboard"\)/);
  assert.match(hotelOwner, /rpc\("respond_to_hotel_booking"/);
  assert.match(dashboard, /HotelOwnerDashboard/);
});

const favorites = readFileSync(new URL("./components/FavoritesCenter.jsx", import.meta.url), "utf8");

test("favorites are stored per account and can be removed from the account area", () => {
  assert.match(app, /user_favorites/);
  assert.match(dashboard, /FavoritesCenter/);
  assert.match(favorites, /entity_type/);
  assert.match(favorites, /from\("user_favorites"\)\.delete\(\)/);
});

const propertyMap = readFileSync(new URL("./components/PropertyMap.jsx", import.meta.url), "utf8");

test("map displays only server-verified rounded property coordinates", () => {
  assert.match(app, /PropertyMap/);
  assert.match(propertyMap, /get_public_property_map_points/);
  assert.match(propertyMap, /property_id/);
  assert.match(propertyMap, /onSelect/);
});

test("hotel, rental, profile and account screens remain connected", () => {
  assert.match(app, /HotelMarketplace/);
  assert.match(dashboard, /uploadCover/);
  assert.match(dashboard, /archiveListing/);
  assert.match(dashboard, /uploadListingImage/);
});

test("rental-only categories include student, holiday, serviced, office and flexible spaces", () => {
  for (const category of ["Student accommodation","Holiday rental","Serviced apartment","Office","Coworking","Flexible space"]) {
    assert.ok(app.includes(category));
  }
  assert.ok(!app.includes('id: "Land"'));
});

test("hotel favorites are stored in the same account favorites collection", () => {
  assert.match(hotels, /entity_type:"hotel"/);
  assert.match(hotels, /favoriteHotelIds/);
});

test("rental listings use the correct market currency for Morocco and France", () => {
  assert.match(dashboard, /newCountry/);
  assert.match(dashboard, /getCurrencyForCountry\(newCountry\)/);
});

test("homepage Morocco map uses a clean Airbnb-style street map without a drawn border overlay", () => {
  assert.match(propertyMap, /basemaps\.cartocdn\.com\/rastertiles\/voyager/);
  assert.doesNotMatch(propertyMap, /MOROCCO_UNIFIED_OUTLINE/);
  assert.doesNotMatch(propertyMap, /World_Imagery\/MapServer\/tile/);
  assert.match(propertyMap, /OpenStreetMap contributors/);
});

const hotelOwnerDashboard = readFileSync(new URL("./HotelOwnerDashboard.jsx", import.meta.url), "utf8");
const accountDashboard = readFileSync(new URL("./components/AccountDashboard.jsx", import.meta.url), "utf8");

test("hotel account tab uses the complete hotel owner workspace", () => {
  assert.match(accountDashboard, /HotelOwnerDashboard supabase=\{supabase\} user=\{user\} lang=\{language\}/);
  assert.match(hotelOwnerDashboard, /function saveHotelDetails/);
  assert.match(hotelOwnerDashboard, /function addHotelPhoto/);
  assert.match(hotelOwnerDashboard, /function addRoomPhotos/);
  assert.match(hotelOwnerDashboard, /function saveRoomEdit/);
  assert.match(hotelOwnerDashboard, /function saveSeasonalRate/);
  assert.match(hotelOwnerDashboard, /function updateBooking/);
  assert.match(hotelOwnerDashboard, /update_hotel_booking_stay_status/);
});

test("active hotel discovery cards render the main image or uploaded gallery and room photos", () => {
  assert.match(activeHotelMarketplace, /row\.metadata\?\.main_image_url/);
  assert.match(activeHotelMarketplace, /row\.metadata\?\.photos/);
  assert.match(activeHotelMarketplace, /roomTypes\.flatMap/);
  assert.match(activeHotelMarketplace, /rooms\.flatMap/);
  assert.match(hotelComponents, /hotel\.main_image_url/);
  assert.match(hotelComponents, /<img src=\{image\}/);
});

test("hotel booking submission validates identity and delegates inventory checks to the database", () => {
  assert.match(activeHotelMarketplace, /identity_verified_at/);
  assert.match(activeHotelMarketplace, /rpc\("create_hotel_booking"/);
  assert.match(activeHotelMarketplace, /rpc\("join_hotel_waitlist"/);
  assert.match(activeHotelMarketplace, /selectedHotel\.owner_id === user\.id/);
  assert.match(hotelBookingMigration, /FROM public\.hotels WHERE id=p_hotel_id FOR UPDATE/);
  assert.match(hotelBookingMigration, /b\.check_in<p_check_out AND b\.check_out>p_check_in/);
  assert.match(hotelBookingMigration, /b\.status IN \('accepted','checked_in'\)/);
  assert.match(hotelBookingMigration, /b\.status='pending' AND b\.created_at>now\(\)-interval '48 hours'/);
});

test("hotel owner booking actions use protected server-side workflows", () => {
  assert.match(hotelOwnerDashboard, /rpc\("respond_to_hotel_booking"/);
  assert.match(hotelOwnerDashboard, /rpc\("cancel_hotel_booking"/);
  assert.match(hotelOwnerDashboard, /rpc\("update_hotel_booking_stay_status"/);
});
