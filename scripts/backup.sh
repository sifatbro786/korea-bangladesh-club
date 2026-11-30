#!/usr/bin/env bash
# KBBCC backup — MongoDB dump + uploaded media, kept for $KEEP_DAYS days.
# Run nightly from cron on the VPS (see docs/DEPLOY.md):
#   15 3 * * * /var/www/kbbcc/app/scripts/backup.sh >> /var/log/kbbcc-backup.log 2>&1
# Needs: mongodump (MongoDB Database Tools). Reads MONGODB_URI, MONGODB_DB_NAME, MEDIA_DIR from the app's .env.
set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/kbbcc/app}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/kbbcc}"
KEEP_DAYS="${KEEP_DAYS:-14}"

# Load only the variables we need from .env (no `source`: values may contain shell characters).
env_value() { grep -E "^$1=" "$APP_DIR/.env" | tail -n1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'; }
MONGODB_URI="${MONGODB_URI:-$(env_value MONGODB_URI)}"
DB_NAME="${MONGODB_DB_NAME:-$(env_value MONGODB_DB_NAME)}"
DB_NAME="${DB_NAME:-kbbcc}"
MEDIA_DIR="${MEDIA_DIR:-$(env_value MEDIA_DIR)}"
case "$MEDIA_DIR" in /*) ;; *) MEDIA_DIR="$APP_DIR/${MEDIA_DIR#./}" ;; esac

STAMP="$(date +%Y-%m-%d_%H%M)"
TARGET="$BACKUP_DIR/$STAMP"
mkdir -p "$TARGET"
chmod 700 "$BACKUP_DIR"

echo "[$(date -Is)] backup → $TARGET"
mongodump --uri="$MONGODB_URI" --db="$DB_NAME" --gzip --archive="$TARGET/mongo-$DB_NAME.archive.gz" --quiet
if [ -d "$MEDIA_DIR" ]; then
  tar -C "$(dirname "$MEDIA_DIR")" -czf "$TARGET/media.tar.gz" "$(basename "$MEDIA_DIR")"
fi

# Rotate.
find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -mtime +"$KEEP_DAYS" -exec rm -rf {} +
echo "[$(date -Is)] done ($(du -sh "$TARGET" | cut -f1))"
