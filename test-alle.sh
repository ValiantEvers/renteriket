#!/usr/bin/env bash
# Hele testpakken.
#   bash test-alle.sh              kjører mot file://
#   bash test-alle.sh --http       starter en lokal HTTP-server og kjører mot den
#
# Krever «npm i -D playwright» + «npx playwright install chromium» én gang.
# Hvilken Chromium som brukes avgjøres i test-chromium.js: RR_CHROMIUM hvis satt,
# ellers /opt/pw-browsers/chromium hvis den finnes, ellers Playwrights egen
# (som selv respekterer PLAYWRIGHT_BROWSERS_PATH).
# NB: den nedlastede revisjonen må matche playwright-versjonen i package.json.
#
# --http er ikke pynt: siden serveres over HTTPS i produksjon, og file:// har sitt
# eget origo-oppsett for localStorage. Kjør begge før noe skrives av som ferdig.
set -u
cd "$(dirname "$0")"
FEIL=0
SRV=""
if [ "${1:-}" = "--http" ]; then
  PORT=${PORT:-8731}
  # python3 finnes ikke overalt (Windows har ofte bare python); uten tolk døde serveren stille
  PY=""
  for c in python3 python; do
    if "$c" -c 'import sys; sys.exit(sys.version_info[0] < 3)' >/dev/null 2>&1; then PY=$c; break; fi
  done
  if [ -z "$PY" ]; then echo "✗ --http trenger python3 eller python i PATH"; exit 1; fi
  "$PY" -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
  SRV=$!
  trap 'kill $SRV 2>/dev/null' EXIT INT TERM
  sleep 1
  export RR_URL="http://127.0.0.1:$PORT/index.html"
  if ! "$PY" -c "import urllib.request,sys; urllib.request.urlopen(sys.argv[1], timeout=5)" "$RR_URL" >/dev/null 2>&1; then
    echo "✗ HTTP-serveren svarer ikke på $RR_URL (er porten $PORT opptatt?)"; exit 1
  fi
  printf 'kjører mot %s\n' "$RR_URL"
fi
for t in test-matte.js test-verden.js sjekk-kort.js test-oppdrag.js \
         test-mobil.js test-tilgjengelighet.js test-lagring.js test-laerer.js test-jul.js test-budrunden.js test-handlingsregelen.js test-pwa.js test-livet.js test-dagens.js test-fps.js; do
  printf '\n\033[1m════ %s ════\033[0m\n' "$t"
  if node "$t"; then :; else FEIL=$((FEIL+1)); fi
done
printf '\n════════════════════════════════════════\n'
if [ "$FEIL" -eq 0 ]; then echo "✓ hele pakken er grønn"; else echo "✗ $FEIL testfil(er) feilet"; fi
exit "$FEIL"
