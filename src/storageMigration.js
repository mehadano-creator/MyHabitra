/**
 * Storage Migration Utility
 * Handles safe, idempotent migration from legacy MyHabitra localStorage keys
 * to new LocaHome keys while preserving user data.
 */

const LEGACY_KEYS = {
  language: "myhabitra_language",
  favorites: "myhabitra_favorites",
};

const NEW_KEYS = {
  language: "locahome_language",
  favorites: "locahome_favorites",
};

/**
 * Validates and parses JSON from localStorage
 * @param {string} value - The raw localStorage value
 * @returns {any} Parsed value or null if invalid
 */
function parseStorageValue(value) {
  if (!value) return null;
  
  try {
    return JSON.parse(value);
  } catch (error) {
    console.warn("Failed to parse storage value:", error.message);
    return null;
  }
}

/**
 * Validates language preference
 * @param {any} value - The language value to validate
 * @returns {string|null} Valid language code or null
 */
function validateLanguage(value) {
  const validLanguages = ["fr", "en", "ar", "es"];
  if (typeof value === "string" && validLanguages.includes(value)) {
    return value;
  }
  return null;
}

/**
 * Validates favorites array
 * @param {any} value - The favorites value to validate
 * @returns {Array} Valid favorites array or empty array
 */
function validateFavorites(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item) => {
    if (typeof item === "number") return true;
    if (typeof item === "string" && !isNaN(item)) return true;
    return false;
  });
}

/**
 * Checks if a value exists and is valid in localStorage
 * @param {string} key - The localStorage key
 * @returns {boolean} True if key exists with valid data
 */
function hasValidStorageData(key) {
  const value = localStorage.getItem(key);
  return value !== null && value !== "";
}

/**
 * Safely migrates a single storage value with validation
 * @param {string} legacyKey - Old key name
 * @param {string} newKey - New key name
 * @param {Function} validator - Validation function
 * @returns {Object} Migration result with status and details
 */
function migrateSingleKey(legacyKey, newKey, validator) {
  const result = {
    key: newKey,
    status: "skipped",
    reason: null,
    legacyValue: null,
    newValue: null,
    migrated: false,
  };

  try {
    // Check if legacy key exists
    const legacyValue = localStorage.getItem(legacyKey);
    if (!legacyValue) {
      result.reason = "No legacy data found";
      return result;
    }

    result.legacyValue = legacyValue;

    // Check if new key already exists
    if (hasValidStorageData(newKey)) {
      result.status = "skipped";
      result.reason = "New key already exists (preserving new data)";
      result.newValue = localStorage.getItem(newKey);
      return result;
    }

    // Parse and validate the legacy value
    let parsedValue = legacyValue;
    try {
      parsedValue = JSON.parse(legacyValue);
    } catch {
      // If not JSON, use as-is
    }

    // Validate the value
    const validatedValue = validator(parsedValue);
    
    // Check if validation resulted in usable data
    if (validatedValue === null || 
        (Array.isArray(validatedValue) && validatedValue.length === 0)) {
      result.status = "failed";
      result.reason = "Validation failed or no usable data";
      return result;
    }

    // Store the validated value
    const stringValue = typeof validatedValue === "string" 
      ? validatedValue 
      : JSON.stringify(validatedValue);
    
    localStorage.setItem(newKey, stringValue);
    result.status = "success";
    result.newValue = stringValue;
    result.migrated = true;

    return result;
  } catch (error) {
    result.status = "error";
    result.reason = error.message;
    return result;
  }
}

/**
 * Main migration function - runs all storage migrations
 * Safe and idempotent: can be called multiple times without issues
 * @returns {Object} Migration report with detailed results
 */
export function migrateStorage() {
  const report = {
    timestamp: new Date().toISOString(),
    success: true,
    migrations: {},
    summary: {
      total: 0,
      successful: 0,
      failed: 0,
      skipped: 0,
      errors: [],
    },
  };

  // Migrate language
  const languageMigration = migrateSingleKey(
    LEGACY_KEYS.language,
    NEW_KEYS.language,
    validateLanguage
  );
  report.migrations.language = languageMigration;
  report.summary.total++;
  if (languageMigration.status === "success") {
    report.summary.successful++;
  } else if (languageMigration.status === "failed" || languageMigration.status === "error") {
    report.summary.failed++;
    report.summary.errors.push(`Language: ${languageMigration.reason}`);
  } else if (languageMigration.status === "skipped") {
    report.summary.skipped++;
  }

  // Migrate favorites
  const favoritesMigration = migrateSingleKey(
    LEGACY_KEYS.favorites,
    NEW_KEYS.favorites,
    validateFavorites
  );
  report.migrations.favorites = favoritesMigration;
  report.summary.total++;
  if (favoritesMigration.status === "success") {
    report.summary.successful++;
  } else if (favoritesMigration.status === "failed" || favoritesMigration.status === "error") {
    report.summary.failed++;
    report.summary.errors.push(`Favorites: ${favoritesMigration.reason}`);
  } else if (favoritesMigration.status === "skipped") {
    report.summary.skipped++;
  }

  // Check if there were actual failures (not just skipped/no legacy data)
  report.success = report.summary.failed === 0;

  if (process.env.NODE_ENV === "development") {
    console.log("Storage Migration Report:", report);
  }

  return report;
}

/**
 * Gets comprehensive storage diagnostics
 * @returns {Object} Current storage state and health info
 */
export function getStorageDiagnostics() {
  const diagnostics = {
    legacy: {},
    current: {},
    health: {
      hasLegacyData: false,
      hasCurrentData: false,
      needsMigration: false,
    },
  };

  // Check legacy keys
  Object.entries(LEGACY_KEYS).forEach(([key, legacyKey]) => {
    const value = localStorage.getItem(legacyKey);
    diagnostics.legacy[key] = {
      exists: value !== null,
      value: value,
    };
    if (value) diagnostics.health.hasLegacyData = true;
  });

  // Check new keys
  Object.entries(NEW_KEYS).forEach(([key, newKey]) => {
    const value = localStorage.getItem(newKey);
    diagnostics.current[key] = {
      exists: value !== null,
      value: value,
    };
    if (value) diagnostics.health.hasCurrentData = true;
  });

  // Determine if migration is needed
  diagnostics.health.needsMigration = 
    diagnostics.health.hasLegacyData && 
    !diagnostics.health.hasCurrentData;

  return diagnostics;
}

/**
 * Verifies migration was successful
 * @param {Object} migrationReport - The report from migrateStorage()
 * @returns {boolean} True if migration was successful
 */
export function verifyMigration(migrationReport) {
  return (
    migrationReport.success &&
    (migrationReport.summary.successful > 0 || migrationReport.summary.skipped > 0)
  );
}

/**
 * Gets the new storage key name for backward compatibility references
 * @param {string} legacyKeyName - Name of the legacy key type (e.g., "language", "favorites")
 * @returns {string} The corresponding new key
 */
export function getNewKeyName(legacyKeyName) {
  return NEW_KEYS[legacyKeyName] || null;
}

/**
 * Safely retrieves a value with fallback to legacy key if needed
 * @param {string} newKey - The new key name
 * @param {string} legacyKey - The legacy key name
 * @param {any} defaultValue - Default value if neither key exists
 * @returns {any} The value from new key, legacy key, or default
 */
export function getStorageValueWithFallback(newKey, legacyKey, defaultValue) {
  const newValue = localStorage.getItem(newKey);
  if (newValue !== null) {
    return newValue;
  }

  const legacyValue = localStorage.getItem(legacyKey);
  if (legacyValue !== null) {
    return legacyValue;
  }

  return defaultValue;
}
