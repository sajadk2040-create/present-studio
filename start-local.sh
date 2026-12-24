#!/usr/bin/env bash
# اجرای محلی پریزنتیشن استودیو (macOS / Linux)
set -e
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js نصب نیست. نسخه‌ی ۲۰ یا بالاتر را از https://nodejs.org نصب کنید."
  exit 1
fi

NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "نسخه‌ی Node شما $(node -v) است؛ نسخه‌ی ۲۰٫۱۹ یا بالاتر لازم است."
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "نصب وابستگی‌ها (یک‌بار انجام می‌شود)…"
  npm install
fi

echo "استودیو در حال اجراست: http://localhost:5173"
echo "برای توقف: Ctrl+C"
npm run dev
