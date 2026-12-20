#!/usr/bin/env bash
set -euo pipefail

API_URL="${API_URL:-http://localhost:4000/api/v1}"

echo "Smoke testing $API_URL ..."
curl -sf "$API_URL/health" | grep -q '"status":"ok"'
echo "1. GET /health OK"
