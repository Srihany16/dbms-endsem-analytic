# DBMS Lab End-Sem: Analytics submission

**Saisrihan Kumar Yadalla**, B.Tech Mathematics & Computing, NIT Warangal

## What's here

| Path | What it is |
|---|---|
| `Endsem_Analytics_Readout.pptx` | The submission deck: an **8-slide readout** (slides 1–8), then the appendix (slides 9–19) |
| `sql/` | All SQL. DuckDB dialect (Postgres-like) |
| `py/` | Python for the parts that are not plain SQL (decomposition, bootstrap CIs, churn model) |
| `out/` | Every result table the deck is built from (CSV), plus logs |
| `deck/build_deck.js` | Generates the deck from `out/deck_data.json`. No number in the deck is hand-typed |
| `run_all.sh` | One command to reproduce everything |

## How to run

```bash
mkdir data   # put the five extracts here: player_profile, player_day, purchase, currency_spend, ad_view (.xlsx or .csv)
bash run_all.sh                      # ~40 s; builds game.duckdb and fills out/
npm i pptxgenjs && node deck/build_deck.js   # optional: rebuild the deck
```

Requires Python 3.10+ with `duckdb pandas numpy scikit-learn statsmodels python-calamine` (the script installs them).

## Map from brief to code

| Brief | Code | Output |
|---|---|---|
| Loading and cleaning | `sql/00_load_raw.sql`, `sql/01_typed.sql`, **`sql/02_clean.sql`** (each data-quality rule is commented) | tables in `game.duckdb` |
| 1(a) Daily health | `sql/10_part1.sql` → `p1a_daily_health`, `p1a_summary`, `p1a_sanity` | `out/p1a_*.csv` |
| 1(b) Retention grid | `p1b_retention`, `p1b_retention_by_tier` | `out/p1b_*.csv` |
| 1(c) Spenders | `p1c_concentration`, `p1c_time_to_first_purchase`, `p1c_ttfp_quantiles`, `p1c_repeat_gap` (window function LAG) | `out/p1c_*.csv` |
| 1(d) Rewarded ads | `p1d_cap_hits`, `p1d_daily_ads`, `p1d_daily_ads_raw_ts` | `out/p1d_*.csv` |
| 2(a) ARPDAU deep dive | `py/20_arpdau.py` | `out/p2_*.csv` |
| 3 Channels | `py/30_channels.py` | `out/p3_*.csv` |
| 4 Churn | `sql/40_churn_definition.sql`, `py/40_churn.py` | `out/p4_*.csv` |

`py/run_sql.py` runs a SQL file block by block (`-- name: <id>`) and saves each result to `out/<id>.csv`.

## Key judgement calls (detail in deck appendix A1)

1. `ad_view` timestamps are shifted −8h to match the other tables.
2. The 5–6 March ad outage is excluded from all ad metrics.
3. A real-money purchase counts as activity for that day (41% of sale-day buyers have no `player_day` row).
4. Duplicate purchase receipts are de-duplicated. Refunds are excluded from gross revenue and included in net.
5. Players who installed before 2026 are excluded from every install-relative metric.
6. `original_device_id` links are not merged.
7. Retention and conversion use strict censoring: only cohorts that are fully observable.
