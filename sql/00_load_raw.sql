-- Raw load: everything as read from the extract (types inferred), no cleaning yet.
CREATE OR REPLACE TABLE raw_player_profile AS SELECT * FROM read_csv_auto('csv/player_profile.csv', header=true, all_varchar=true);
CREATE OR REPLACE TABLE raw_player_day     AS SELECT * FROM read_csv_auto('csv/player_day.csv', header=true, all_varchar=true);
CREATE OR REPLACE TABLE raw_purchase       AS SELECT * FROM read_csv_auto('csv/purchase.csv', header=true, all_varchar=true);
CREATE OR REPLACE TABLE raw_currency_spend AS SELECT * FROM read_csv_auto('csv/currency_spend.csv', header=true, all_varchar=true);
CREATE OR REPLACE TABLE raw_ad_view        AS SELECT * FROM read_csv_auto('csv/ad_view.csv', header=true, all_varchar=true);
