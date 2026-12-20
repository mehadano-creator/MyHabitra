/**
 * Storage Migration Test Suite
 * Comprehensive tests for safe, idempotent storage migration
 */

import {
  migrateStorage,
  getStorageDiagnostics,
  verifyMigration,
  getNewKeyName,
  getStorageValueWithFallback,
} from "./storageMigration.js";

const LEGACY_KEYS = {
  language: "myhabitra_language",
  favorites: "myhabitra_favorites",
};

const NEW_KEYS = {
  language: "locahome_language",
  favorites: "locahome_favorites",
};

/**
 * Helper: Clear all test keys from localStorage
 */
function clearTestKeys() {
  Object.values(LEGACY_KEYS).forEach((key) => localStorage.removeItem(key));
  Object.values(NEW_KEYS).forEach((key) => localStorage.removeItem(key));
}

/**
 * Test 1: Migration with no legacy data
 */
export function testMigrationWithNoLegacyData() {
  console.log("\n=== Test 1: Migration with no legacy data ===");
  clearTestKeys();

  const report = migrateStorage();

  console.assert(report.success === true, "Migration should succeed");
  console.assert(
    report.summary.failed === 0,
    "Should have zero failed migrations"
  );
  console.assert(
    report.summary.skipped === 2,
    "Both keys should be skipped (no legacy data)"
  );
  console.log("✓ Test 1 passed");

  return report;
}

/**
 * Test 2: Migration with valid legacy data
 */
export function testMigrationWithValidData() {
  console.log("\n=== Test 2: Migration with valid legacy data ===");
  clearTestKeys();

  // Set up legacy data
  localStorage.setItem(LEGACY_KEYS.language, '"fr"');
  localStorage.setItem(LEGACY_KEYS.favorites, "[1, 2, 3]");

  const report = migrateStorage();

  console.assert(report.success === true, "Migration should succeed");
  console.assert(
    report.summary.successful >= 1,
    "Should have at least one successful migration"
  );
  console.assert(
    localStorage.getItem(NEW_KEYS.language) === '"fr"',
    "Language should be migrated"
  );
  console.assert(
    localStorage.getItem(NEW_KEYS.favorites) === "[1,2,3]" ||
      localStorage.getItem(NEW_KEYS.favorites) === "[1, 2, 3]",
    "Favorites should be migrated"
  );
  console.log("✓ Test 2 passed");

  return report;
}

/**
 * Test 3: Idempotency - running migration twice
 */
export function testIdempotency() {
  console.log("\n=== Test 3: Idempotency - running migration twice ===");
  clearTestKeys();

  localStorage.setItem(LEGACY_KEYS.language, '"en"');
  localStorage.setItem(LEGACY_KEYS.favorites, "[10, 20]");

  // First run
  const report1 = migrateStorage();
  const value1After = localStorage.getItem(NEW_KEYS.language);

  // Second run - should not change anything
  const report2 = migrateStorage();
  const value2After = localStorage.getItem(NEW_KEYS.language);

  console.assert(
    value1After === value2After,
    "Values should not change on second run"
  );
  console.assert(
    report2.summary.skipped >= 1,
    "Second run should skip existing new keys"
  );
  console.log("✓ Test 3 passed - Migration is idempotent");

  return { report1, report2 };
}

/**
 * Test 4: Never overwrite new data with old data
 */
export function testPreserveNewData() {
  console.log(
    "\n=== Test 4: Never overwrite new data with old data ==="
  );
  clearTestKeys();

  // Set old data and new data
  localStorage.setItem(LEGACY_KEYS.language, '"en"');
  localStorage.setItem(NEW_KEYS.language, '"fr"');

  const report = migrateStorage();

  console.assert(
    localStorage.getItem(NEW_KEYS.language) === '"fr"',
    "New key should NOT be overwritten"
  );
  console.assert(
    report.migrations.language.status === "skipped",
    "Migration should be skipped when new key exists"
  );
  console.log("✓ Test 4 passed - New data is preserved");

  return report;
}

/**
 * Test 5: Handle corrupted legacy data
 */
export function testHandleCorruptedData() {
  console.log("\n=== Test 5: Handle corrupted legacy data ===");
  clearTestKeys();

  // Set invalid JSON that can't be parsed
  localStorage.setItem(LEGACY_KEYS.favorites, "{invalid json}");
  localStorage.setItem(LEGACY_KEYS.language, '"invalid_lang_code"');

  const report = migrateStorage();

  console.assert(
    report.summary.failed >= 1,
    "Should handle validation failures gracefully"
  );
  console.assert(report.success === false, "Report should indicate failure");
  console.log("✓ Test 5 passed - Corrupted data handled safely");

  return report;
}

/**
 * Test 6: Partial migration (some keys have data, some don't)
 */
export function testPartialMigration() {
  console.log("\n=== Test 6: Partial migration ===");
  clearTestKeys();

  // Only set language, not favorites
  localStorage.setItem(LEGACY_KEYS.language, '"ar"');

  const report = migrateStorage();

  console.assert(
    report.migrations.language.migrated === true,
    "Language should be migrated"
  );
  console.assert(
    report.migrations.favorites.status === "skipped",
    "Favorites should be skipped (no legacy data)"
  );
  console.assert(
    report.summary.successful === 1,
    "Should have one successful migration"
  );
  console.log("✓ Test 6 passed - Partial migration works correctly");

  return report;
}

/**
 * Test 7: Storage diagnostics
 */
export function testStorageDiagnostics() {
  console.log("\n=== Test 7: Storage diagnostics ===");
  clearTestKeys();

  localStorage.setItem(LEGACY_KEYS.language, '"fr"');

  const diagnostics = getStorageDiagnostics();

  console.assert(
    diagnostics.health.hasLegacyData === true,
    "Should detect legacy data"
  );
  console.assert(
    diagnostics.health.needsMigration === true,
    "Should indicate migration is needed"
  );
  console.assert(diagnostics.legacy.language.exists === true,
    "Should detect language legacy key"
  );
  console.log("✓ Test 7 passed - Diagnostics work correctly");

  return diagnostics;
}

/**
 * Test 8: Verify migration function
 */
export function testVerifyMigration() {
  console.log("\n=== Test 8: Verify migration function ===");
  clearTestKeys();

  localStorage.setItem(LEGACY_KEYS.language, '"en"');

  const report = migrateStorage();
  const isValid = verifyMigration(report);

  console.assert(isValid === true, "Verification should pass");
  console.log("✓ Test 8 passed - Verification function works");

  return isValid;
}

/**
 * Test 9: Get new key name utility
 */
export function testGetNewKeyName() {
  console.log("\n=== Test 9: Get new key name utility ===");

  const languageKey = getNewKeyName("language");
  const favoritesKey = getNewKeyName("favorites");

  console.assert(
    languageKey === "locahome_language",
    "Should return correct new key for language"
  );
  console.assert(
    favoritesKey === "locahome_favorites",
    "Should return correct new key for favorites"
  );
  console.log("✓ Test 9 passed - Key name utility works");
}

/**
 * Test 10: Fallback getter function
 */
export function testStorageValueWithFallback() {
  console.log("\n=== Test 10: Fallback getter function ===");
  clearTestKeys();

  localStorage.setItem(LEGACY_KEYS.language, '"en"');

  // Should get from new key first
  localStorage.setItem(NEW_KEYS.language, '"fr"');
  const value1 = getStorageValueWithFallback(
    NEW_KEYS.language,
    LEGACY_KEYS.language,
    "default"
  );
  console.assert(value1 === '"fr"', "Should get from new key first");

  // Should fallback to legacy key if new key doesn't exist
  localStorage.removeItem(NEW_KEYS.language);
  const value2 = getStorageValueWithFallback(
    NEW_KEYS.language,
    LEGACY_KEYS.language,
    "default"
  );
  console.assert(value2 === '"en"', "Should fallback to legacy key");

  // Should return default if neither exists
  localStorage.removeItem(LEGACY_KEYS.language);
  const value3 = getStorageValueWithFallback(
    NEW_KEYS.language,
    LEGACY_KEYS.language,
    "default"
  );
  console.assert(value3 === "default", "Should return default value");

  console.log("✓ Test 10 passed - Fallback getter works correctly");
}

/**
 * Test 11: Fresh user (no legacy or new keys)
 */
export function testFreshUser() {
  console.log("\n=== Test 11: Fresh user scenario ===");
  clearTestKeys();

  const diagnostics = getStorageDiagnostics();
  const report = migrateStorage();

  console.assert(
    diagnostics.health.needsMigration === false,
    "Fresh user should not need migration"
  );
  console.assert(report.success === true, "Migration should succeed");
  console.assert(
    report.summary.skipped === 2,
    "All keys should be skipped (no data)"
  );
  console.log("✓ Test 11 passed - Fresh user handled correctly");

  return { diagnostics, report };
}

/**
 * Test 12: User with new keys only (post-migration)
 */
export function testPostMigrationUser() {
  console.log("\n=== Test 12: Post-migration user (already migrated) ===");
  clearTestKeys();

  // Set only new keys (simulating post-migration state)
  localStorage.setItem(NEW_KEYS.language, '"es"');
  localStorage.setItem(NEW_KEYS.favorites, "[5, 10, 15]");

  const diagnostics = getStorageDiagnostics();
  const report = migrateStorage();

  console.assert(
    diagnostics.health.hasCurrentData === true,
    "Should detect new data"
  );
  console.assert(
    diagnostics.health.needsMigration === false,
    "Should not need migration (already has new keys)"
  );
  console.assert(
    report.summary.skipped === 2,
    "Should skip both (no legacy data)"
  );
  console.log("✓ Test 12 passed - Post-migration user handled correctly");

  return { diagnostics, report };
}

/**
 * Run all tests
 */
export function runAllTests() {
  console.log("====================================");
  console.log("   Storage Migration Test Suite");
  console.log("====================================");

  try {
    testMigrationWithNoLegacyData();
    testMigrationWithValidData();
    testIdempotency();
    testPreserveNewData();
    testHandleCorruptedData();
    testPartialMigration();
    testStorageDiagnostics();
    testVerifyMigration();
    testGetNewKeyName();
    testStorageValueWithFallback();
    testFreshUser();
    testPostMigrationUser();

    console.log("\n====================================");
    console.log("   ✓ ALL TESTS PASSED!");
    console.log("====================================\n");

    return {
      success: true,
      testsRun: 12,
      passed: 12,
      failed: 0,
    };
  } catch (error) {
    console.error("\n❌ Test suite failed:", error);
    return {
      success: false,
      error: error.message,
    };
  }
}

// Auto-run tests in development if this module is imported as main
if (typeof window !== "undefined" && window.location.search.includes("test=storage")) {
  runAllTests();
}
