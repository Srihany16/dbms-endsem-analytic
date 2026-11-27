-- =====================================================================
-- 10_part1.sql — Deliverable 1: "Get to know the data, in SQL"
-- Run after 01_typed.sql and 02_clean.sql. Each block is introduced by
-- "-- name: <id>" so py/run_sql.py can execute it and save out/<id>.csv
-- =====================================================================

-- name: p1a_daily_health
-- (a) Daily health by platform (+ an 'ALL' row per day via GROUPING SETS).
--   Active   = player_day row OR a real-money purchase that day (DQ7).
--   Revenue  = GROSS: positive purchase rows, after de-duplicating receipts (DQ1).
--              Refunds are reported separately, on the day they happen.
--   ARPDAU   = gross revenue / daily active players.
--   Payer %  = distinct devices with >=1 positive purchase that day / active.
--   Numerator and denominator are both per-platform, so the platform rows add
--   up to the ALL row (checked in p1a_sanity).
WITH act AS (
  SELECT a.d, p.platform, a.device_id
  FROM active_day a JOIN player p USING (device_id)
),
rev AS (
  SELECT pu.purchase_date AS d, p.platform,
         SUM(pu.usd_amount) FILTER (WHERE NOT pu.is_refund)              AS gross_rev,
         SUM(pu.usd_amount) FILTER (WHERE pu.is_refund)                  AS refunds,
         COUNT(DISTINCT pu.device_id) FILTER (WHERE NOT pu.is_refund)    AS payers
  FROM purchase pu JOIN player p USING (device_id)
  GROUP BY GROUPING SETS ((pu.purchase_date, p.platform), (pu.purchase_date))
),
dau AS (
  SELECT d, platform, COUNT(DISTINCT device_id) AS dau
  FROM act GROUP BY GROUPING SETS ((d, platform), (d))
)
SELECT dau.d, COALESCE(dau.platform, 'ALL') AS platform, dau.dau,
       ROUND(COALESCE(rev.gross_rev, 0), 2)                       AS gross_revenue,
       ROUND(COALESCE(rev.refunds, 0), 2)                         AS refunds,
       ROUND(COALESCE(rev.gross_rev, 0) / dau.dau, 4)             AS arpdau,
       ROUND(COALESCE(rev.payers, 0) * 1.0 / dau.dau, 5)          AS payer_share
FROM dau LEFT JOIN rev
  ON rev.d = dau.d AND rev.platform IS NOT DISTINCT FROM dau.platform
ORDER BY dau.d, platform;

-- name: p1a_summary
-- Window-level summary by platform (averages of daily values + pooled totals).
WITH x AS (SELECT * FROM read_csv_auto('out/p1a_daily_health.csv'))
SELECT platform, ROUND(AVG(dau)) avg_dau, ROUND(SUM(gross_revenue)) total_gross,
       ROUND(SUM(refunds)) total_refunds,
       ROUND(SUM(gross_revenue)/SUM(dau), 4) pooled_arpdau,
       ROUND(AVG(payer_share)*100, 3) avg_payer_pct
FROM x GROUP BY platform ORDER BY platform;

-- name: p1a_sanity
-- Sanity checks: platform rows must add to ALL; ALL must equal the purchase table.
WITH x AS (SELECT * FROM read_csv_auto('out/p1a_daily_health.csv'))
SELECT
  (SELECT SUM(gross_revenue) FROM x WHERE platform <> 'ALL')                 AS rev_platform_sum,
  (SELECT SUM(gross_revenue) FROM x WHERE platform =  'ALL')                 AS rev_all,
  (SELECT ROUND(SUM(usd_amount),2) FROM purchase WHERE NOT is_refund)        AS rev_purchase_table,
  (SELECT SUM(dau) FROM x WHERE platform <> 'ALL')                           AS dau_platform_sum,
  (SELECT SUM(dau) FROM x WHERE platform =  'ALL')                           AS dau_all,
  (SELECT COUNT(*) FROM active_day)                                          AS active_day_rows,
  (SELECT ROUND(SUM(usd_amount),2) FROM t_purchase WHERE usd_amount > 0)     AS rev_if_not_deduped,
  (SELECT COUNT(*) FROM t_player_day)                                        AS dau_if_player_day_only;

-- name: p1b_retention
-- (b) Retention by install week. Day-N retained = active on install_date + N.
--   Population: players installed inside the window (2026-01-01 .. 04-30);
--   pre-window installs have no observable day 1/7/14/30 (DQ6).
--   Censoring rule: a cell is shown only when EVERY player in the cohort has
--   reached day N by 2026-04-30 (cohort's last install_date + N <= 04-30).
--   Otherwise NULL. Why: a partially-matured cohort mixes early installers
--   (observed) with late ones (not yet observable) — showing it either
--   understates retention (unmatured counted as churned) or silently changes
--   the cohort's composition. Blank is honest.
--   Week = ISO week starting Monday; the first cohort (w/c 2025-12-29) only
--   contains Jan 1–4 installs.
WITH coh AS (
  SELECT device_id, install_date, install_week FROM player WHERE in_window_install
),
cw AS (SELECT install_week, COUNT(*) n, MAX(install_date) last_install FROM coh GROUP BY 1),
ret AS (
  SELECT c.install_week,
         COUNT(DISTINCT c.device_id) FILTER (WHERE a.d = c.install_date + 1)  AS r1,
         COUNT(DISTINCT c.device_id) FILTER (WHERE a.d = c.install_date + 7)  AS r7,
         COUNT(DISTINCT c.device_id) FILTER (WHERE a.d = c.install_date + 14) AS r14,
         COUNT(DISTINCT c.device_id) FILTER (WHERE a.d = c.install_date + 30) AS r30
  FROM coh c LEFT JOIN active_day a
    ON a.device_id = c.device_id AND a.d IN (c.install_date+1, c.install_date+7, c.install_date+14, c.install_date+30)
  GROUP BY 1
)
SELECT cw.install_week, cw.n AS installs,
  CASE WHEN cw.last_install + 1  <= DATE '2026-04-30' THEN ROUND(100.0*r1 /n, 1) END AS d1_pct,
  CASE WHEN cw.last_install + 7  <= DATE '2026-04-30' THEN ROUND(100.0*r7 /n, 1) END AS d7_pct,
  CASE WHEN cw.last_install + 14 <= DATE '2026-04-30' THEN ROUND(100.0*r14/n, 1) END AS d14_pct,
  CASE WHEN cw.last_install + 30 <= DATE '2026-04-30' THEN ROUND(100.0*r30/n, 1) END AS d30_pct
FROM cw JOIN ret USING (install_week)
ORDER BY 1;

-- name: p1b_retention_by_tier
-- Same grid split Tier 1-3 vs Tier 4: the late cohorts are mostly Tier 4, so the
-- headline grid's downward drift is partly mix, not product (see Part 2).
WITH coh AS (
  SELECT device_id, install_date, install_week, CASE WHEN country_tier=4 THEN 'T4' ELSE 'T1-3' END grp
  FROM player WHERE in_window_install
),
cw AS (SELECT install_week, grp, COUNT(*) n, MAX(install_date) last_install FROM coh GROUP BY ALL),
ret AS (
  SELECT c.install_week, c.grp,
         COUNT(DISTINCT c.device_id) FILTER (WHERE a.d = c.install_date + 1)  r1,
         COUNT(DISTINCT c.device_id) FILTER (WHERE a.d = c.install_date + 7)  r7,
         COUNT(DISTINCT c.device_id) FILTER (WHERE a.d = c.install_date + 30) r30
  FROM coh c LEFT JOIN active_day a
    ON a.device_id = c.device_id AND a.d IN (c.install_date+1, c.install_date+7, c.install_date+30)
  GROUP BY ALL
)
SELECT install_week, grp, n,
  CASE WHEN last_install+1  <= DATE '2026-04-30' THEN ROUND(100.0*r1/n,1) END d1_pct,
  CASE WHEN last_install+7  <= DATE '2026-04-30' THEN ROUND(100.0*r7/n,1) END d7_pct,
  CASE WHEN last_install+30 <= DATE '2026-04-30' THEN ROUND(100.0*r30/n,1) END d30_pct
FROM cw JOIN ret USING (install_week, grp) ORDER BY 1, 2;

-- name: p1c_concentration
-- (c-i) Revenue concentration on NET revenue per device over the window
--   (gross − refunds). Two populations, both reported:
--   'payers'   = devices with net revenue > 0 (fully-refunded devices excluded)
--   'everyone' = every device in player_profile (non-payers rank at the bottom)
--   Top-k% = ceil(k% of population) highest-revenue devices.
WITH pr AS (
  SELECT p.device_id, COALESCE(SUM(pu.usd_amount), 0) AS net
  FROM player p LEFT JOIN purchase pu USING (device_id) GROUP BY 1
),
pops AS (
  SELECT 'payers' AS population, device_id, net FROM pr WHERE net > 0
  UNION ALL SELECT 'everyone', device_id, net FROM pr
),
ranked AS (
  SELECT population, net,
         ROW_NUMBER() OVER (PARTITION BY population ORDER BY net DESC) rk,
         COUNT(*) OVER (PARTITION BY population) n,
         SUM(net) OVER (PARTITION BY population) tot
  FROM pops
)
SELECT population, MAX(n) AS population_size, ROUND(MAX(tot)) total_net_rev,
  ROUND(100*SUM(net) FILTER (WHERE rk <= CEIL(0.01*n))/MAX(tot),1) top1_pct,
  ROUND(100*SUM(net) FILTER (WHERE rk <= CEIL(0.10*n))/MAX(tot),1) top10_pct,
  ROUND(100*SUM(net) FILTER (WHERE rk <= CEIL(0.50*n))/MAX(tot),1) top50_pct
FROM ranked GROUP BY 1 ORDER BY 1 DESC;

-- name: p1c_time_to_first_purchase
-- (c-ii) Days from install to first (non-refund) purchase.
--   Population: in-window installs who have had >= 60 days to convert
--   (installed 2026-01-01 .. 2026-03-01), so "never paid" means "not within
--   60 days" for everyone equally (right-censoring handled by restriction).
--   Pre-window installs excluded: their first_purchase_date is truncated (DQ6).
--   ~110 purchases precede install_date by 1-4 days (all sale days, DQ7):
--   counted as day 0.
WITH coh AS (SELECT device_id, install_date FROM player
             WHERE in_window_install AND install_date <= DATE '2026-03-01'),
fp AS (SELECT device_id, MIN(purchase_date) fpd FROM purchase WHERE NOT is_refund GROUP BY 1),
-- NB: GREATEST(NULL,0) returns 0 in DuckDB, so clamp via CASE to keep never-payers NULL.
x AS (SELECT c.device_id,
             CASE WHEN fp.fpd IS NULL THEN NULL ELSE GREATEST(DATEDIFF('day', c.install_date, fp.fpd), 0) END AS days
      FROM coh c LEFT JOIN fp USING (device_id))
SELECT CASE WHEN days IS NULL OR days > 60 THEN 'z) not within 60d'
            WHEN days = 0  THEN 'a) day 0'      WHEN days = 1  THEN 'b) day 1'
            WHEN days <= 3 THEN 'c) day 2-3'    WHEN days <= 7 THEN 'd) day 4-7'
            WHEN days <= 14 THEN 'e) day 8-14'  WHEN days <= 30 THEN 'f) day 15-30'
            ELSE 'g) day 31-60' END AS bucket,
       COUNT(*) AS players,
       ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) AS pct_of_cohort
FROM x GROUP BY 1 ORDER BY 1;

-- name: p1c_ttfp_quantiles
WITH coh AS (SELECT device_id, install_date FROM player
             WHERE in_window_install AND install_date <= DATE '2026-03-01'),
fp AS (SELECT device_id, MIN(purchase_date) fpd FROM purchase WHERE NOT is_refund GROUP BY 1),
x AS (SELECT GREATEST(DATEDIFF('day', c.install_date, fp.fpd), 0) AS days FROM coh c JOIN fp USING (device_id)
      WHERE DATEDIFF('day', c.install_date, fp.fpd) <= 60)
SELECT COUNT(*) payers_within_60d, (SELECT COUNT(*) FROM coh) cohort,
       ROUND(100.0*COUNT(*)/(SELECT COUNT(*) FROM coh),2) conv_pct_60d,
       quantile_disc(days, 0.25) p25, quantile_disc(days, 0.5) median, quantile_disc(days, 0.75) p75,
       quantile_disc(days, 0.9) p90
FROM x;

-- name: p1c_repeat_gap
-- (c-iii) Gap between consecutive purchases for repeat buyers. LAG() over each
--   device's non-refund purchases (deduped receipts — otherwise the 122
--   re-sent receipts would create fake same-day "repeats", DQ1).
--   Gap in days = hours/24. Includes all devices (window-internal gaps only).
WITH g AS (
  SELECT device_id,
         DATEDIFF('minute', LAG(event_ts) OVER (PARTITION BY device_id ORDER BY event_ts), event_ts)/1440.0 AS gap_days
  FROM purchase WHERE NOT is_refund
)
SELECT COUNT(*) AS gaps, COUNT(DISTINCT device_id) AS repeat_buyers,
       ROUND(quantile_cont(gap_days, 0.10),2) p10, ROUND(quantile_cont(gap_days, 0.25),2) p25,
       ROUND(quantile_cont(gap_days, 0.50),2) median, ROUND(quantile_cont(gap_days, 0.75),2) p75,
       ROUND(quantile_cont(gap_days, 0.90),2) p90, ROUND(AVG(gap_days),2) mean,
       ROUND(100.0*AVG((gap_days < 1)::INT),1) pct_within_1d
FROM g WHERE gap_days IS NOT NULL;

-- name: p1c_repeat_gap_buckets
WITH g AS (
  SELECT DATEDIFF('minute', LAG(event_ts) OVER (PARTITION BY device_id ORDER BY event_ts), event_ts)/1440.0 gap_days
  FROM purchase WHERE NOT is_refund
)
SELECT CASE WHEN gap_days < 1 THEN 'a) <1 day' WHEN gap_days < 3 THEN 'b) 1-3d' WHEN gap_days < 7 THEN 'c) 3-7d'
            WHEN gap_days < 14 THEN 'd) 7-14d' WHEN gap_days < 30 THEN 'e) 14-30d' ELSE 'f) 30d+' END bucket,
       COUNT(*) gaps, ROUND(100.0*COUNT(*)/SUM(COUNT(*)) OVER (),1) pct
FROM g WHERE gap_days IS NOT NULL GROUP BY 1 ORDER BY 1;

-- name: p1d_cap_hits
-- (d-i) Share of ad-watching player-days that hit the daily cap, by cap value.
--   Player-day = device × local date (after the −8h fix, DQ2), with >=1 ad row.
--   ad_daily_count counts every interaction (started/abandoned/completed —
--   max(count) equals rows per device-day in 100% of cases), so "hit cap" =
--   max(ad_daily_count) >= ad_daily_cap. Cap is constant within a device-day.
--   Outage days (DQ3) have no rows so do not enter.
WITH dd AS (
  SELECT device_id, ad_date, MAX(ad_daily_cap) cap, MAX(ad_daily_count) mx,
         SUM((status='completed')::INT) completed
  FROM ad_view GROUP BY 1, 2
)
SELECT cap, COUNT(*) ad_player_days, SUM((mx >= cap)::INT) hit_cap,
       ROUND(100.0*AVG((mx >= cap)::INT), 2) pct_hit_cap,
       ROUND(AVG(mx), 3) avg_ad_interactions, ROUND(AVG(completed),3) avg_completed,
       ROUND(100.0*AVG((mx >= 5)::INT), 2) pct_reaching_5
FROM dd GROUP BY 1 ORDER BY 1;

-- name: p1d_daily_ads
-- (d-ii) Total daily ad interactions / completions across the window, with DAU
--   for context. Generated from the full calendar so missing days show as 0.
WITH cal AS (SELECT d::DATE d FROM generate_series(DATE '2026-01-01', DATE '2026-04-30', INTERVAL 1 DAY) t(d)),
a AS (SELECT ad_date d, COUNT(*) ad_rows, SUM((status='completed')::INT) completed,
             COUNT(DISTINCT device_id) viewers FROM ad_view GROUP BY 1),
u AS (SELECT d, COUNT(*) dau FROM active_day GROUP BY 1)
SELECT cal.d, u.dau, COALESCE(a.ad_rows,0) ad_rows, COALESCE(a.completed,0) completed,
       COALESCE(a.viewers,0) viewers, ROUND(COALESCE(a.completed,0)*1.0/u.dau,3) completed_per_dau,
       cal.d IN (SELECT d FROM ad_outage_days) AS outage
FROM cal LEFT JOIN a USING (d) LEFT JOIN u USING (d) ORDER BY 1;

-- name: p1d_daily_ads_raw_ts
-- What the daily series looks like if you DON'T fix the +8h shift: the
-- outage is smeared across 3 days and a phantom 2026-05-01 appears.
SELECT CAST(event_ts AS DATE) d, COUNT(*) ad_rows FROM t_ad_view
WHERE CAST(event_ts AS DATE) BETWEEN DATE '2026-03-03' AND DATE '2026-03-08'
   OR CAST(event_ts AS DATE) >= DATE '2026-04-29'
GROUP BY 1 ORDER BY 1;
