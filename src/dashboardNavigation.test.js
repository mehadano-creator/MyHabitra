import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("./App.jsx", import.meta.url), "utf8");
const hostSettings = readFileSync(new URL("./HostSettings.jsx", import.meta.url), "utf8");
const source = app + "\n" + hostSettings;

function collectIds(value) {
  return new Set([...value.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]));
}

test("every dashboard navigation target has a matching rendered section id", () => {
  const ids = collectIds(source);
  const targets = [...app.matchAll(/openDashboardPage\(\s*["']([^"']+)["']\s*,\s*["']([^"']+)["']\s*\)/g)]
    .map((match) => ({ view: match[1], target: match[2] }));

  assert.ok(targets.length >= 10, "expected the dashboard navigation routes to be discoverable");
  for (const route of targets) {
    assert.ok(ids.has(route.target), `Missing DOM target #${route.target} for ${route.view}`);
  }
});

test("dashboard navigation waits for the destination section to mount", () => {
  const start = app.indexOf("function openDashboardPage(view, targetId)");
  assert.notEqual(start, -1, "openDashboardPage should exist");
  const end = app.indexOf("\n  function openHotelManagement()", start);
  const handler = app.slice(start, end);

  assert.match(handler, /setAppView\(view\)/);
  assert.match(handler, /window\.history\.pushState/);
  assert.match(handler, /requestAnimationFrame/);
  assert.match(handler, /section\?\.isConnected/);
  assert.match(handler, /scrollAttempts < 60/);
});

test("hotel and host settings navigation targets are mounted by their components", () => {
  assert.match(app, /function openHotelManagement\(\)/);
  assert.match(app, /getElementById\("hotel-owner-dashboard"\)/);
  assert.match(app, /id="my-hotel"/);
  assert.match(hostSettings, /id="host-settings"/);
});

test("dashboard destination panels are isolated inside the loaded App.css content wrapper", () => {
  const css = readFileSync(new URL("./App.css", import.meta.url), "utf8");
  assert.match(app, /<div className="dashboard-main-content">/);
  for (const [view, id] of [
    ["manage-reservations", "reservations"],
    ["manage-bookings", "bookings"],
    ["manage-stays", "stays"],
    ["manage-requests", "booking-requests"],
    ["manage-history", "booking-history"],
    ["manage-listings", "properties-dashboard"],
    ["manage-favorites", "favorites-dashboard"],
    ["manage-messages", "messages"],
    ["manage-settings", "host-settings"],
    ["manage-support", "support-center"],
    ["manage-trust", "profile-settings"],
  ]) {
    assert.ok(
      css.includes(`.app[data-view="${view}"] #dashboard .dashboard-main-content > #${id}`),
      `Missing visible-panel selector for ${view} -> #${id}`
    );
  }
  assert.ok(css.includes('.app[data-view^="manage-"]:not([data-view="manage-hotels"]) #dashboard .dashboard-main-content > :not(.dashboard-page-back)'));
  assert.doesNotMatch(
    css,
    /#dashboard\\.dashboard-section\\s*>\\s*:not\\([^\\n]*\\)\\s*\\{\\s*display\\s*:\\s*none\\s*!important/
  );
});

test("hotel management is rendered and styled as a standalone route", () => {
  assert.match(app, /appView === "manage-hotels" \? \(\s*<section className="hotel-management-page dashboard-hotel-management-page" id="my-hotel"/);
  const css = readFileSync(new URL("./App.css", import.meta.url), "utf8");
  assert.ok(css.includes('.app[data-view="manage-hotels"] main > .hotel-management-page'));
  assert.doesNotMatch(css, /data-view="manage-hotels" #dashboard/);
});

test("notifications opens the messages page and expands its notification panel", () => {
  assert.match(app, /openDashboardPage\("manage-messages", "messages"\);\s*setNotificationPanelOpen\(true\);/);
});

test("legacy direct-child dashboard isolation cannot hide the content wrapper", () => {
  const css = readFileSync(new URL("./App.css", import.meta.url), "utf8");
  assert.doesNotMatch(
    css,
    /#dashboard\\.dashboard-section\\s*>\\s*:not\\(\\.dashboard-welcome\\):not\\(\\.dashboard-nav\\)\\s*\\{\\s*display\\s*:\\s*none\\s*!important/
  );
  assert.ok(css.includes('.app[data-view^="manage-"]:not([data-view="manage-hotels"]) #dashboard.dashboard-section > .dashboard-main-content'));
});

test("focused dashboard routes never hide the dashboard content wrapper", () => {
  const css = readFileSync(new URL("./App.css", import.meta.url), "utf8");
  assert.ok(css.includes('.app[data-view^="manage-"]:not([data-view="manage-hotels"]) #dashboard.dashboard-section > .dashboard-main-content'));
  assert.ok(css.includes('display: block !important;'));
  assert.doesNotMatch(
    css,
    /#dashboard\\.dashboard-section\\s*>\\s*:not\\([^\\n]*#reservations[^\\n]*#trust-center\\)/
  );
  assert.ok(css.includes('.app[data-view="manage-reservations"] #dashboard .dashboard-main-content #reservations'));
  assert.ok(css.includes('.app[data-view="manage-bookings"] #dashboard .dashboard-main-content #bookings'));
});
