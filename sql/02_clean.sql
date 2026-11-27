-- =====================================================================
-- 02_clean.sql  —  cleaning layer. Every rule here is a judgement call;
-- each one is documented in the deck's data-quality appendix.
-- =====================================================================

-- DQ1. Duplicate purchase receipts: 122 purchase_ids appear twice (same device,
--      pack, amount; second row is a later re-send). Keep the earliest row.
CREATE OR REPLACE TABLE purchase AS
SELECT * EXCLUDE (rn) FROM (
  SELECT *, row_number() OVER (PARTITION BY purchase_id ORDER BY event_ts) rn
  FROM t_purchase) WHERE rn = 1;
--      (refunds have their own purchase_id and are negative usd_amount rows.)
--      gross revenue  = sum of positive rows; net revenue = gross + refunds.
ALTER TABLE purchase ADD COLUMN is_refund BOOLEAN;
UPDATE purchase SET is_refund = usd_amount < 0;
ALTER TABLE purchase ADD COLUMN purchase_date DATE;
UPDATE purchase SET purchase_date = CAST(event_ts AS DATE);

-- DQ2. ad_view timestamps are 8h ahead of every other table (hour-of-day
--      profile is shifted; only 49% of ad events land on an active day
--      unshifted vs 100% after -8h; window "ends" 2026-05-01 07:59).
--      Shift back. (No exact duplicate rows; ~255 rows share a timestamp, almost
--      all at 23:59:56 local — events clamped to end-of-day by the logger. Kept:
--      they are distinct ads, and ad_daily_count still increments across them.)
CREATE OR REPLACE TABLE ad_view AS
SELECT DISTINCT device_id, event_ts - INTERVAL 8 HOUR AS event_ts,
       CAST(event_ts - INTERVAL 8 HOUR AS DATE) AS ad_date,
       status, placement, reward_type, reward_amount, ad_daily_count, ad_daily_cap
FROM t_ad_view;
--      DQ3. 2026-03-05 and 2026-03-06 have ZERO ad rows while DAU is normal:
--      a logging outage, not behaviour. Flag those days; exclude from ad stats.
CREATE OR REPLACE TABLE ad_outage_days AS
SELECT d::DATE AS d FROM generate_series(DATE '2026-03-05', DATE '2026-03-06', INTERVAL 1 DAY) t(d);

-- DQ4. currency_spend: ~230 events have values 100-10,000x the 99.9th pct
--      (e.g. 75,809,670 GRIND). Treat as corrupt; flag rather than delete.
CREATE OR REPLACE TABLE currency_spend AS
SELECT *, currency_value > 100000 AS value_outlier FROM t_currency_spend;

-- Player profile: keep device as the unit of analysis (DQ5: original_device_id
-- links do not behave like migrations — 94% cross-country, both devices keep
-- playing; see appendix). Add helpers.
--      DQ6. 16,000 players installed BEFORE the window (back to May 2025). Their
--      first_purchase_date is truncated at 2026-01-01 (it is "first purchase in
--      extract"), and their early lifecycle is unobserved -> they are excluded from
--      any install-relative metric (retention, time-to-first-purchase, channel
--      quality, LTV) but kept in daily totals.
CREATE OR REPLACE TABLE player AS
SELECT p.*,
       p.install_date >= DATE '2026-01-01'             AS in_window_install,
       date_trunc('week', p.install_date)::DATE        AS install_week
FROM t_player_profile p;

-- DQ7. 41% of sale-day purchases (2,480 rows, $36k) come from devices with no
--      player_day row that day (and no currency/ad events) — 110 of them even
--      precede install_date. Non-sale purchases match player_day 100%.
--      A real-money purchase is proof the player was present, so the ACTIVE set
--      for a day = player_day rows UNION purchasers that day.
CREATE OR REPLACE TABLE active_day AS
SELECT device_id, activity_date AS d, TRUE AS logged FROM t_player_day
UNION ALL
SELECT DISTINCT p.device_id, p.purchase_date, FALSE
FROM purchase p
WHERE NOT p.is_refund
  AND NOT EXISTS (SELECT 1 FROM t_player_day x
                  WHERE x.device_id = p.device_id AND x.activity_date = p.purchase_date);

CREATE OR REPLACE TABLE player_day AS SELECT * FROM t_player_day;
