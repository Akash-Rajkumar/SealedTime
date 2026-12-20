#!/usr/bin/env bash
set -euo pipefail

API_URL="${API_URL:-http://localhost:4000/api/v1}"

echo "Smoke testing $API_URL ..."
curl -sf "$API_URL/health" | grep -q '"status":"ok"'
echo "1. GET /health OK"

RESP=$(curl -sS -w '\n%{http_code}' "$API_URL/system/keys")
STATUS=$(printf '%s\n' "$RESP" | tail -n1)
BODY=$(printf '%s\n' "$RESP" | sed '$d')
if [ "$STATUS" = "200" ]; then
  printf '%s' "$BODY" | grep -q '"ok":true'
  printf '%s' "$BODY" | grep -q '"beacon_pub"'
  printf '%s' "$BODY" | grep -q '"log_pub"'
  echo "2. GET /system/keys OK (200 configured)"
elif [ "$STATUS" = "500" ]; then
  printf '%s' "$BODY" | grep -q '"ok":false'
  printf '%s' "$BODY" | grep -q '"code":"INTERNAL"'
  echo "2. GET /system/keys OK (500 INTERNAL unconfigured)"
else
  echo "2. GET /system/keys FAILED (unexpected status $STATUS)"
  exit 1
fi
