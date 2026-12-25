import { readdirSync } from "node:fs";

const directory = "supabase/migrations";
const files = readdirSync(directory).filter((file) => file.endsWith(".sql")).sort();
const seen = new Map();
const errors = [];
const legacyDuplicateWarnings = [];
const legacyDuplicateAllowlist = new Set([
  "20261225130000:20261225130000_drop_unused_host_bank_details.sql:20261225130000_fix_public_map_uuid_lookup.sql"
]);

for (const file of files) {
  const match = file.match(/^(\d{14})_([a-z0-9_]+)\.sql$/);
  if (!match) {
    errors.push(`Invalid migration filename: ${file}`);
    continue;
  }
  const [, version] = match;
  if (seen.has(version)) {
    const duplicateFiles = [seen.get(version), file].sort();
    const duplicateKey = [version, ...duplicateFiles].join(":");
    if (legacyDuplicateAllowlist.has(duplicateKey)) {
      legacyDuplicateWarnings.push(`Known pre-existing duplicate migration version ${version}: ${duplicateFiles.join(" and ")}`);
    } else {
      errors.push(`Duplicate migration version ${version}: ${seen.get(version)} and ${file}`);
    }
  } else {
    seen.set(version, file);
  }
  if (file.includes("remove_commercial_property_category")) {
    errors.push("Commercial rental category removal must not be in active migrations.");
  }
}

for (const warning of legacyDuplicateWarnings) console.warn(`[migration-check] WARNING: ${warning}`);

if (errors.length) {
  for (const error of errors) console.error(`[migration-check] ${error}`);
  process.exit(1);
}

console.log(`[migration-check] ${files.length} migration files; filenames are valid and no unapproved duplicate versions were found.`);
