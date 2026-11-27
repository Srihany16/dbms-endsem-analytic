-- Typed (but not yet cleaned) versions of each table.
CREATE OR REPLACE TABLE t_player_profile AS
SELECT CAST(CAST(device_id AS DOUBLE) AS BIGINT) device_id,
       CAST(CAST(NULLIF(original_device_id,'') AS DOUBLE) AS BIGINT) original_device_id,
       CAST(install_date AS DATE) install_date, platform, country,
       CAST(CAST(country_tier AS DOUBLE) AS INT) country_tier, acquisition_channel,
       CAST(NULLIF(first_purchase_date,'') AS DATE) first_purchase_date
FROM raw_player_profile;
CREATE OR REPLACE TABLE t_player_day AS
SELECT CAST(CAST(device_id AS DOUBLE) AS BIGINT) device_id,
       strptime(CAST(CAST(CAST(activity_date AS DOUBLE) AS BIGINT) AS VARCHAR), '%Y%m%d')::DATE activity_date,
       CAST(CAST(player_level AS DOUBLE) AS INT) player_level,
       CAST(CAST(session_count AS DOUBLE) AS INT) session_count,
       CAST(playtime_minutes AS DOUBLE) playtime_minutes, app_version
FROM raw_player_day;
CREATE OR REPLACE TABLE t_purchase AS
SELECT purchase_id, CAST(CAST(device_id AS DOUBLE) AS BIGINT) device_id, CAST(event_ts AS TIMESTAMP) event_ts,
       pack_name, CAST(usd_amount AS DOUBLE) usd_amount, CAST(currency_granted AS DOUBLE) currency_granted,
       CAST(CAST(sale_flag AS DOUBLE) AS INT) sale_flag
FROM raw_purchase;
CREATE OR REPLACE TABLE t_currency_spend AS
SELECT CAST(CAST(device_id AS DOUBLE) AS BIGINT) device_id, CAST(event_ts AS TIMESTAMP) event_ts, spend_type, currency_type,
       CAST(currency_value AS DOUBLE) currency_value, spend_category, CAST(CAST(player_level AS DOUBLE) AS INT) player_level,
       CAST(premium_balance AS DOUBLE) premium_balance, CAST(social_balance AS DOUBLE) social_balance, CAST(grind_balance AS DOUBLE) grind_balance
FROM raw_currency_spend;
CREATE OR REPLACE TABLE t_ad_view AS
SELECT CAST(CAST(device_id AS DOUBLE) AS BIGINT) device_id, CAST(event_ts AS TIMESTAMP) event_ts, status, placement, reward_type,
       CAST(reward_amount AS DOUBLE) reward_amount, CAST(CAST(ad_daily_count AS DOUBLE) AS INT) ad_daily_count,
       CAST(CAST(ad_daily_cap AS DOUBLE) AS INT) ad_daily_cap
FROM raw_ad_view;
