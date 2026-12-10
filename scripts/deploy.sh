#!/usr/bin/env bash
# Sync the latest CE.6921 data from the vault, upload source + data to the server,
# rebuild the web container. Run from the project folder:  npm run deploy
set -euo pipefail
cd "$(dirname "$0")/.."

HOST="${DEPLOY_HOST:-spinal}"
DIR="${DEPLOY_DIR:-/opt/student-ce}"

npm run sync

echo "→ uploading app source"
tar --exclude=node_modules --exclude=dist --exclude=public/data --exclude=exam-files --exclude=docker-compose.yml -cf - . \
  | ssh "$HOST" "rm -rf $DIR/app.new && mkdir -p $DIR/app.new && tar -xf - -C $DIR/app.new && rm -rf $DIR/app && mv $DIR/app.new $DIR/app"
scp -q docker-compose.yml "$HOST:$DIR/docker-compose.yml"

echo "→ uploading data"
tar -C public/data -cf - . \
  | ssh "$HOST" "rm -rf $DIR/data.new && mkdir -p $DIR/data.new && tar -xf - -C $DIR/data.new && rm -rf $DIR/data && mv $DIR/data.new $DIR/data"

# answer-sheet PDFs (~400 MB): compare checksums with the server, send only new or changed files
echo "→ uploading answer-sheet PDFs (new or changed only)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
(cd exam-files && find . -type f -name '*.pdf' -exec md5sum {} +) | awk '{sub(/^\*/, "", $2); print $1, $2}' | LC_ALL=C sort -k2 > "$tmp/local"
ssh "$HOST" "mkdir -p $DIR/exam-files && cd $DIR/exam-files && find . -type f -name '*.pdf' -exec md5sum {} +" | awk '{print $1, $2}' | LC_ALL=C sort -k2 > "$tmp/remote"
LC_ALL=C comm -23 <(LC_ALL=C sort "$tmp/local") <(LC_ALL=C sort "$tmp/remote") | awk '{print $2}' > "$tmp/upload"
LC_ALL=C comm -13 <(awk '{print $2}' "$tmp/local" | LC_ALL=C sort) <(awk '{print $2}' "$tmp/remote" | LC_ALL=C sort) > "$tmp/remove"
echo "  upload $(wc -l < "$tmp/upload"), remove $(wc -l < "$tmp/remove"), unchanged $(( $(wc -l < "$tmp/local") - $(wc -l < "$tmp/upload") ))"
if [ -s "$tmp/upload" ]; then
  tar -C exam-files -cf - -T "$tmp/upload" | ssh "$HOST" "tar --no-same-owner -xf - -C $DIR/exam-files"
fi
if [ -s "$tmp/remove" ]; then
  ssh "$HOST" "cd $DIR/exam-files && xargs rm -f && find . -mindepth 1 -type d -empty -delete" < "$tmp/remove"
fi

echo "→ building and restarting"
ssh "$HOST" "cd $DIR && docker compose up -d --build web && docker image prune -f >/dev/null && curl -fsS http://127.0.0.1:8090/healthz"
echo "✓ deployed: https://student-ce.iaaaiksu.com"
