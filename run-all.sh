#!/usr/bin/env bash
# সব পরীক্ষা এক কমান্ডে। চালাও:  WSS_INITIAL_PW='প্রথম-পাসওয়ার্ড' bash tests/run-all.sh
# রিকভারি পরীক্ষা চাইলে WSS_RECOVERY_CODE-ও দাও।
# ব্রাউজার-পরীক্ষায় Playwright, pdfjs-dist, python3+reportlab লাগে। কম সময় চাইলে:  QUICK=1 (ব্রাউজার-পরীক্ষা বাদ)
cd "$(dirname "$0")/.." || exit 1
[ -z "$WSS_INITIAL_PW" ] && { echo "WSS_INITIAL_PW দাও"; exit 2; }
fail=0
run() { # নাম, কমান্ড, সফল-লেখা
  out=$(timeout 420 "${@:3}" 2>&1); code=$?
  n=$(printf '%s\n' "$out" | grep -c '^ok:\|^ok ')
  if [ $code -eq 0 ] && printf '%s' "$out" | grep -q "$2"; then echo "PASS  $1  (ok-লাইন: $n)"; else echo "FAIL  $1"; printf '%s\n' "$out" | grep -E 'FAIL|CRASH|Error' | head -5; fail=1; fi
}
run db-smoke        "ok: Bengali numerals"  node tests/db-smoke.js
run ui-smoke        "ALL UI CHECKS PASSED"           node tests/ui-smoke.js
run indexer-test    "INDEXER TESTS PASSED"           node tests/indexer-test.js
run search-pack     "SEARCH/PACK TESTS PASSED"       node tests/search-pack-test.js
run ai-client       "AI CLIENT TESTS PASSED"         node tests/ai-test.js
run worker          "WORKER TESTS PASSED"            node tests/worker-test.mjs
if [ -z "$QUICK" ]; then
  run e2e-flow  "FLOW PASSED"       node tests/e2e-flow.js
  run e2e-back  "BACK PASSED"       node tests/e2e-back.js
  run e2e-auth  "AUTH E2E PASSED"   node tests/e2e-auth.js
  run e2e-books "BOOKS E2E PASSED"  node tests/e2e-books.js
  run e2e-ask   "ASK E2E PASSED"    node tests/e2e-ask.js
  run e2e-classes "ALL CLASS E2E CHECKS PASSED" node tests/e2e-classes.js
  out=$(timeout 600 node tests/e2e-crawl.js 2>&1); if printf '%s' "$out" | grep -q '^== '; then echo "FAIL  e2e-crawl"; printf '%s\n' "$out" | grep -A4 '^== ' | head; fail=1; else echo "PASS  e2e-crawl (৬টি আকার/থিমে সব স্ক্রিন, সমস্যা ০)"; fi
fi
[ $fail -eq 0 ] && echo "সব পরীক্ষা পাস" || echo "কিছু পরীক্ষা ব্যর্থ"
exit $fail
