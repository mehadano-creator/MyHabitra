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
