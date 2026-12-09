/**
 * Weekly Database Backup Script (Free-Tier friendly)
 * Exports key tables to ./backups/YYYY-MM-DD/*.json using Supabase Service Role.
 * Usage: node --env-file=.env.local scripts/backup-db.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const TABLES = [
  "profiles",
  "brands",
  "balisongs",
  "balisong_images",
  "trick_categories",
  "tricks",
  "trick_prerequisites",
  "trick_related",
  "user_trick_progress",
  "user_collection",
  "listings",
  "listing_images",
  "reviews",
  "reports",
  "blocked_keywords",
  "site_settings",
  "static_pages",
  "audit_logs",
];

const dateStr = new Date().toISOString().slice(0, 10);
const outDir = path.join(process.cwd(), "backups", dateStr);
fs.mkdirSync(outDir, { recursive: true });

for (const table of TABLES) {
  const { data, error } = await supabase.from(table).select("*");
  if (error) {
    console.error(`Failed to export ${table}:`, error.message);
    continue;
  }
  const filePath = path.join(outDir, `${table}.json`);
  fs.writeFileSync(filePath, JSON.stringify(data ?? [], null, 2), "utf8");
  console.log(`Exported ${table}: ${(data ?? []).length} rows -> ${filePath}`);
}
