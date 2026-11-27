-- name: p4_return_curve
-- Justifying the churn definition: for a player whose last activity was on day L
-- (L <= 2026-03-31, so we observe >= 30 days after), what is the probability they
-- come back at all, given they have already been away k days?
-- P(return by 04-30 | gap >= k) = (#inactive-runs that reach k days and later end in a return)
--                              / (#inactive-runs that reach k days)
-- Built from consecutive active days per device with LEAD().
WITH g AS (
  SELECT device_id, d,
         LEAD(d) OVER (PARTITION BY device_id ORDER BY d) AS next_d
  FROM (SELECT DISTINCT device_id, d FROM active_day)
),
runs AS (  -- each "absence" after an active day observed for >= 30 days
  SELECT device_id, d, next_d,
         CASE WHEN next_d IS NULL THEN NULL ELSE DATEDIFF('day', d, next_d) - 1 END AS gap  -- inactive days
  FROM g WHERE d <= DATE '2026-03-31'
),
k AS (SELECT range AS k FROM range(1, 31))
SELECT k.k AS days_away,
       COUNT(*) FILTER (WHERE r.gap IS NULL OR r.gap >= k.k)                       AS absences_reaching_k,
       ROUND(100.0 * COUNT(*) FILTER (WHERE r.gap >= k.k)
             / COUNT(*) FILTER (WHERE r.gap IS NULL OR r.gap >= k.k), 1)           AS pct_who_still_return
FROM runs r CROSS JOIN k
GROUP BY 1 ORDER BY 1;
