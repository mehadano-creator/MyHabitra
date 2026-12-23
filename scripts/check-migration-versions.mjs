import { readdirSync } from "node:fs";
import { join } from "node:path";

const directory = "supabase/migrations";
const files = readdirSync(directory).filter((file) => file.endsWith(".sql")).sort();
const seen = new Map();
const errors = [];

for (const file of files) {
  const match = file.match(/^(\\d{14})_([a-z0-9_]+)\\.sql$/);
  if (!match) {
    errors.push(`Invalid migration filename: ${file}`);
    continue;
  }
  const [, version] = match;
  if (seen.has(version)) {
    errors.push(`Duplicate migration version ${version}: ${seen.get(version)} and ${file}`);
  } else {
    seen.set(version, file);
  }
  if (file.includes("remove_commercial_property_category")) {
    errors.push("Commercial rental category removal must not be in active migrations.");
  }
}

if (errors.length) {
  for (const error of errors) console.error(`[migration-check] ${error}`);
  process.exit(1);
}

console.log(`[migration-check] ${files.length} migration files; all versions are unique and filenames are valid.`);
