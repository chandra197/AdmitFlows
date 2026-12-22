#!/usr/bin/env bash
# Puts a backup into an EMPTY database that already has the migrations.
# Usage: DB_URL=... SUPABASE_URL=... SUPABASE_SECRET_KEY=... BACKUP_PASSWORD=... scripts/restore.sh backup.tar.gz.gpg
set -euo pipefail
in="${1:?Give the backup file}"
: "${DB_URL:?Set DB_URL}" "${BACKUP_PASSWORD:?Set BACKUP_PASSWORD}"
if [ "$(psql "$DB_URL" -qAtc 'select (select count(*) from public.colleges) + (select count(*) from auth.users)')" != "0" ]; then
  echo "This database already has data in it. Restore into a new project." >&2; exit 1
fi
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
gpg --batch --quiet --decrypt --pinentry-mode loopback --passphrase-fd 3 "$in" 3<<<"$BACKUP_PASSWORD" | tar -C "$work" -xzf -
# "replica" stops triggers from firing, so numbers and dates come back exactly as they were.
psql "$DB_URL" --quiet --single-transaction -v ON_ERROR_STOP=1 -c 'set session_replication_role = replica' -f "$work/backup/data.sql" > /dev/null
npx tsx scripts/files.ts upload "$work/backup/files"
psql "$DB_URL" -c 'select (select count(*) from colleges) colleges, (select count(*) from leads) leads, (select count(*) from follow_ups) follow_ups, (select count(*) from auth.users) logins'
