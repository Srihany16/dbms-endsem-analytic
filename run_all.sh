#!/usr/bin/env bash
# Reproduce every number in the deck.  Put the five extracts in ./data (xlsx or csv), then: bash run_all.sh
set -euo pipefail
cd "$(dirname "$0")"
pip install -q duckdb python-calamine pandas numpy scikit-learn statsmodels 2>/dev/null || true
rm -f game.duckdb
python3 py/00_convert.py data csv          # xlsx -> csv
python3 py/build_db.py                      # raw -> typed -> cleaned tables (sql/00,01,02)
python3 py/run_sql.py sql/10_part1.sql      # Deliverable 1 (SQL) -> out/p1*.csv
python3 py/run_sql.py sql/40_churn_definition.sql
python3 py/20_arpdau.py    > out/log_p2.txt # Deliverable 2(a)
python3 py/30_channels.py  > out/log_p3.txt # Deliverable 3
python3 py/40_churn.py     > out/log_p4.txt # Deliverable 4
python3 py/50_deck_data.py                  # collect deck numbers
# Deck (optional, needs node + pptxgenjs: npm i pptxgenjs):
# node deck/build_deck.js
echo done
