import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("./App.jsx", import.meta.url), "utf8");
const hostSettings = readFileSync(new URL("./HostSettings.jsx", import.meta.url), "utf8");
const source = app + "\n" + hostSettings;

function collectIds(value) {
  return new Set([...value.matchAll(/\\bid=["']([^"']+)["']/g)].map((match) => match[1]));
}

test("every dashboard navigation target has a matching rendered section id", () => {
  const ids = collectIds(source);
  const targets = [...app.matchAll(/openDashboardPage\\(\\s*["']([^"']+)["']\\s*,\\s*["']([^"']+)["']\\s*\\)/g)]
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

  assert.match(handler, /setAppView\\(view\\)/);
  assert.match(handler, /window\\.history\\.pushState/);
  assert.match(handler, /requestAnimationFrame/);
  assert.match(handler, /section\\?\\.isConnected/);
  assert.match(handler, /scrollAttempts < 60/);
});

test("hotel and host settings navigation targets are mounted by their components", () => {
  assert.match(app, /function openHotelManagement\\(\\)/);
  assert.match(app, /getElementById\\("hotel-owner-dashboard"\\)/);
  assert.match(app, /id="my-hotel"/);
  assert.match(hostSettings, /id="host-settings"/);
});
