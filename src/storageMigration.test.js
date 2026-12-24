import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  migrateStorage,
  getStorageDiagnostics,
  verifyMigration,
  getNewKeyName,
  getStorageValueWithFallback,
} from "./storageMigration.js";

const values = new Map();
let failWrites = false;

Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) {
      if (failWrites) throw new Error("storage quota exceeded");
      values.set(String(key), String(value));
    },
    removeItem(key) { values.delete(key); },
    clear() { values.clear(); },
  },
});

beforeEach(() => {
  values.clear();
  failWrites = false;
});

test("fresh users skip both legacy keys without failure", () => {
  const report = migrateStorage();
  assert.equal(report.success, true);
  assert.equal(report.summary.total, 2);
  assert.equal(report.summary.skipped, 2);
  assert.equal(report.summary.failed, 0);
});

test("migrates every language supported by the product", () => {
  for (const language of ["fr", "en", "ar", "de", "es", "it"]) {
    values.clear();
    localStorage.setItem("myhabitra_language", JSON.stringify(language));
    const report = migrateStorage();
    assert.equal(report.migrations.language.status, "success", `failed to migrate ${language}`);
    assert.equal(localStorage.getItem("locahome_language"), language);
    assert.equal(report.success, true);
  }
});

test("migrates property IDs and hotel UUID favorites while filtering invalid values", () => {
  const hotelId = "123e4567-e89b-42d3-a456-426614174000";
  localStorage.setItem("myhabitra_favorites", JSON.stringify([1, "2", "bad", null, 3, hotelId]));
  const report = migrateStorage();
  assert.equal(report.migrations.favorites.status, "success");
  assert.deepEqual(JSON.parse(localStorage.getItem("locahome_favorites")), ["1", "2", "3", hotelId]);
});
test("rejects languages that are not available in the product", () => {
  localStorage.setItem("myhabitra_language", '"xx"');
  const report = migrateStorage();
  assert.equal(report.migrations.language.status, "failed");
  assert.equal(report.success, false);
});

test("does not overwrite existing LocaHome data", () => {
  localStorage.setItem("myhabitra_language", '"en"');
  localStorage.setItem("locahome_language", "fr");
  const report = migrateStorage();
  assert.equal(localStorage.getItem("locahome_language"), "fr");
  assert.equal(report.migrations.language.status, "skipped");
});

test("invalid legacy values are reported as failed", () => {
  localStorage.setItem("myhabitra_language", '"xx"');
  localStorage.setItem("myhabitra_favorites", '{"not":"an array"}');
  const report = migrateStorage();
  assert.equal(report.success, false);
  assert.equal(report.summary.failed, 2);
  assert.equal(report.summary.errors.length, 2);
});

test("migration is idempotent", () => {
  localStorage.setItem("myhabitra_language", '"fr"');
  localStorage.setItem("myhabitra_favorites", '[10,20]');
  const first = migrateStorage();
  const snapshot = [...values.entries()].sort();
  const second = migrateStorage();
  assert.equal(first.summary.successful, 2);
  assert.equal(second.summary.skipped, 2);
  assert.deepEqual([...values.entries()].sort(), snapshot);
});

test("storage write failures make the migration fail visibly", () => {
  localStorage.setItem("myhabitra_language", '"fr"');
  failWrites = true;
  const report = migrateStorage();
  assert.equal(report.migrations.language.status, "error");
  assert.equal(report.summary.failed, 1);
  assert.equal(report.success, false);
  assert.match(report.summary.errors[0], /quota exceeded/);
});

test("diagnostics distinguish legacy and current data", () => {
  localStorage.setItem("myhabitra_language", '"fr"');
  const diagnostics = getStorageDiagnostics();
  assert.equal(diagnostics.health.hasLegacyData, true);
  assert.equal(diagnostics.health.hasCurrentData, false);
  assert.equal(diagnostics.health.needsMigration, true);
});

test("fallback reads current data first, then legacy data, then default", () => {
  localStorage.setItem("myhabitra_language", '"en"');
  assert.equal(getStorageValueWithFallback("locahome_language", "myhabitra_language", "fr"), '"en"');
  localStorage.setItem("locahome_language", "ar");
  assert.equal(getStorageValueWithFallback("locahome_language", "myhabitra_language", "fr"), "ar");
  assert.equal(getStorageValueWithFallback("missing", "also_missing", "fr"), "fr");
});

test("key lookup and report verification are stable", () => {
  assert.equal(getNewKeyName("language"), "locahome_language");
  assert.equal(getNewKeyName("favorites"), "locahome_favorites");
  assert.equal(getNewKeyName("unknown"), null);
  assert.equal(verifyMigration(migrateStorage()), true);
});
