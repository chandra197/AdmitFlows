#!/usr/bin/env bash
# Saves all data and files into one encrypted file.
# Usage: DB_URL=... SUPABASE_URL=... SUPABASE_SECRET_KEY=... BACKUP_PASSWORD=... scripts/backup.sh output.tar.gz.gpg
# Leave DB_URL empty to back up the local database.
set -euo pipefail
out="${1:?Give the output file}"
: "${BACKUP_PASSWORD:?Set BACKUP_PASSWORD}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir "$work/backup"
# The tables themselves are in supabase/migrations, so only the data is needed. "auth" holds the college logins.
npx supabase db dump ${DB_URL:+--remote="$DB_URL"} --data-only --use-copy --schema public,auth -f "$work/backup/data.sql"
grep -q '^COPY "public"."colleges"' "$work/backup/data.sql" || { echo "The backup has no colleges table" >&2; exit 1; }
npx tsx scripts/files.ts download "$work/backup/files"
git rev-parse HEAD > "$work/backup/code-version.txt"
tar -C "$work" -czf - backup | gpg --batch --yes --symmetric --cipher-algo AES256 --pinentry-mode loopback --passphrase-fd 3 -o "$out" 3<<<"$BACKUP_PASSWORD"
echo "Saved $out ($(du -h "$out" | cut -f1))"
