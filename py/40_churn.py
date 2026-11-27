"""Deliverable 4: predict which currently-active players stop playing in the next 14 days.

SETUP
  Snapshot date T (weekly). As of the END of day T we know everything up to and including T.
  Population ("currently active"): devices with >= 1 active day in [T-6, T] and install_date <= T.
     - Active = player_day row OR real-money purchase that day (DQ7).
     - No other exclusions: brand-new players ARE the bulk of the at-risk population, so they
       stay in, with tenure as a feature and results reported separately for them.
  Label churn14 = no active day in (T, T+14].
     Why 14 days of nothing: the brief's horizon; and players here are intermittent (median
     player is active ~1 day in 2), so a shorter quiet spell (3-7 days) is mostly normal rhythm.
     The return curve (out/p4_return_curve.csv) shows a 14-day lapse is NOT permanent for many
     players -> the label is "lapses for 2 weeks", which is what an offer is meant to prevent.
  Features use only data <= T, lookbacks <= 14 days (data starts 2026-01-01, first T = Jan 15).
     Ad features exclude the 2026-03-05/06 logging outage from numerator AND denominator (DQ3).

EVALUATION
  Out-of-time split. Train: T = Jan 15, 22, ..., Apr 2 (12 weekly snapshots; latest label
  window ends Apr 16). Test: T = Apr 16 (label window Apr 17-30, the last fully observable one).
  No label window in training overlaps the test period -> no look-ahead leakage.
  A player can appear in several training snapshots (that is fine: it is the deployment
  distribution); the test snapshot is a single date, so test rows are unique players.
"""
import os, sys; sys.path.insert(0, os.path.dirname(__file__)); from db import *
import numpy as np, json
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.metrics import roc_auc_score, average_precision_score, brier_score_loss

c = con()
train_T = [pd.Timestamp('2026-01-15') + pd.Timedelta(days=7 * k) for k in range(12)]  # .. Apr 2
test_T = [pd.Timestamp('2026-04-16')]
snaps = pd.DataFrame({'T': train_T + test_T, 'split': ['train'] * len(train_T) + ['test']})
c.register('snaps_df', snaps)
c.execute("CREATE OR REPLACE TEMP TABLE snaps AS SELECT CAST(T AS DATE) T, split FROM snaps_df")

FEAT_SQL = """
WITH pop AS (
  SELECT DISTINCT s.T, s.split, a.device_id
  FROM snaps s JOIN active_day a ON a.d BETWEEN s.T - 6 AND s.T
  JOIN player p ON p.device_id = a.device_id AND p.install_date <= s.T
),
act AS (
  SELECT pop.T, pop.device_id,
    DATEDIFF('day', MAX(a.d) FILTER (WHERE a.d <= pop.T), pop.T)                    AS days_since_active,
    COUNT(*) FILTER (WHERE a.d BETWEEN pop.T - 6  AND pop.T)                         AS active_days_7,
    COUNT(*) FILTER (WHERE a.d BETWEEN pop.T - 13 AND pop.T)                         AS active_days_14,
    COUNT(*) FILTER (WHERE a.d BETWEEN pop.T + 1  AND pop.T + 14)                    AS future_active_14,
    COUNT(*) FILTER (WHERE a.d BETWEEN pop.T + 15 AND DATE '2026-04-30')             AS active_after_label
  FROM pop JOIN active_day a ON a.device_id = pop.device_id AND a.d BETWEEN pop.T - 13 AND DATE '2026-04-30'
  GROUP BY 1, 2
),
pd_ AS (
  SELECT pop.T, pop.device_id,
    SUM(d.session_count)    FILTER (WHERE d.activity_date >= pop.T - 6)              AS sessions_7,
    SUM(d.playtime_minutes) FILTER (WHERE d.activity_date >= pop.T - 6)              AS playtime_7,
    SUM(d.playtime_minutes) FILTER (WHERE d.activity_date <  pop.T - 6)              AS playtime_prev7,
    ARG_MAX(d.player_level, d.activity_date)                                          AS level,
    ARG_MAX(d.player_level, d.activity_date) - ARG_MIN(d.player_level, d.activity_date) AS level_gain_14
  FROM pop JOIN player_day d ON d.device_id = pop.device_id AND d.activity_date BETWEEN pop.T - 13 AND pop.T
  GROUP BY 1, 2
),
pu AS (
  SELECT pop.T, pop.device_id,
    COALESCE(SUM(p.usd_amount) FILTER (WHERE NOT p.is_refund AND p.purchase_date <= pop.T), 0)        AS rev_to_date,
    COALESCE(SUM(p.usd_amount) FILTER (WHERE NOT p.is_refund AND p.purchase_date BETWEEN pop.T-13 AND pop.T), 0) AS rev_14,
    COALESCE(SUM(p.usd_amount) FILTER (WHERE NOT p.is_refund AND p.purchase_date BETWEEN pop.T+1 AND pop.T+28), 0) AS rev_next28
  FROM pop LEFT JOIN purchase p ON p.device_id = pop.device_id
  GROUP BY 1, 2
),
ad AS (
  SELECT pop.T, pop.device_id,
    COUNT(*) FILTER (WHERE v.status = 'completed') AS ads_completed_7
  FROM pop JOIN ad_view v ON v.device_id = pop.device_id AND v.ad_date BETWEEN pop.T - 6 AND pop.T
  GROUP BY 1, 2
),
outage AS (  -- how many outage days fall in each player's 7-day ad lookback
  SELECT s.T, COUNT(o.d) AS outage_days_7 FROM snaps s LEFT JOIN ad_outage_days o ON o.d BETWEEN s.T - 6 AND s.T GROUP BY 1
),
cs AS (
  SELECT pop.T, pop.device_id, COUNT(*) AS spend_events_7,
         ARG_MAX(x.grind_balance, x.event_ts) AS grind_balance
  FROM pop JOIN currency_spend x ON x.device_id = pop.device_id
       AND CAST(x.event_ts AS DATE) BETWEEN pop.T - 6 AND pop.T AND NOT x.value_outlier
  GROUP BY 1, 2
)
SELECT pop.T, pop.split, pop.device_id,
  p.country_tier AS tier, p.platform, p.acquisition_channel AS channel, p.in_window_install,
  DATEDIFF('day', p.install_date, pop.T) AS tenure_days,
  act.days_since_active, act.active_days_7, act.active_days_14,
  COALESCE(pd_.sessions_7, 0) sessions_7, COALESCE(pd_.playtime_7, 0) playtime_7,
  COALESCE(pd_.playtime_7, 0) - COALESCE(pd_.playtime_prev7, 0) AS playtime_trend,
  COALESCE(pd_.level, 0) level, COALESCE(pd_.level_gain_14, 0) level_gain_14,
  pu.rev_to_date, pu.rev_14, (pu.rev_to_date > 0)::INT AS payer,
  COALESCE(ad.ads_completed_7, 0) * 1.0 /
     GREATEST(act.active_days_7 - CASE WHEN outage.outage_days_7 > 0 THEN
        (SELECT COUNT(*) FROM active_day a2 JOIN ad_outage_days o ON a2.d = o.d
         WHERE a2.device_id = pop.device_id AND a2.d BETWEEN pop.T - 6 AND pop.T) ELSE 0 END, 1) AS ads_per_active_day_7,
  COALESCE(cs.spend_events_7, 0) spend_events_7, COALESCE(cs.grind_balance, 0) grind_balance,
  (act.future_active_14 = 0)::INT AS churn14,
  (act.active_after_label > 0)::INT AS came_back_after_label,
  pu.rev_next28
FROM pop JOIN player p USING (device_id)
JOIN act USING (T, device_id) LEFT JOIN pd_ USING (T, device_id) JOIN pu USING (T, device_id)
LEFT JOIN ad USING (T, device_id) LEFT JOIN cs USING (T, device_id) JOIN outage USING (T)
"""
df = q(c, FEAT_SQL).sort_values(['T', 'device_id']).reset_index(drop=True)  # deterministic order
num = ['tenure_days', 'days_since_active', 'active_days_7', 'active_days_14', 'sessions_7', 'playtime_7', 'playtime_trend',
       'level', 'level_gain_14', 'rev_to_date', 'rev_14', 'payer', 'ads_per_active_day_7', 'spend_events_7', 'grind_balance']
for col in num + ['churn14', 'came_back_after_label', 'rev_next28', 'tier']: df[col] = df[col].astype(float).fillna(0)
df.to_csv('out/p4_features.csv.gz', index=False)
print(df.groupby(['split']).agg(rows=('churn14', 'size'), churn_rate=('churn14', 'mean')))
print(df.groupby('T').churn14.agg(['size', 'mean']).round(3).to_string())

# ---- feature engineering for the model (monotone transforms keep it interpretable) ----
def X_of(d):
    X = pd.DataFrame({
        'log_tenure': np.log1p(d.tenure_days),
        'new_player_lt7d': (d.tenure_days < 7).astype(float),
        'days_since_active': d.days_since_active,
        'active_days_7': d.active_days_7,
        'active_days_14': d.active_days_14,
        'log_sessions_7': np.log1p(d.sessions_7),
        'log_playtime_7': np.log1p(d.playtime_7),
        'playtime_trend_sign': np.sign(d.playtime_trend),
        'level': d.level,
        'level_gain_14': d.level_gain_14,
        'payer': d.payer,
        'log_rev_to_date': np.log1p(d.rev_to_date),
        'ads_per_active_day_7': d.ads_per_active_day_7,
        'log_spend_events_7': np.log1p(d.spend_events_7),
        'log_grind_balance': np.log1p(d.grind_balance.clip(lower=0)),
        'ios': (d.platform == 'iOS').astype(float),
    })
    for t in [2, 3, 4]: X[f'tier{t}'] = (d.tier == t).astype(float)
    for ch in ['paid_social', 'paid_video']: X[ch] = (d.channel == ch).astype(float)
    return X

tr, te = df[df.split == 'train'], df[df.split == 'test']
Xtr, Xte, ytr, yte = X_of(tr), X_of(te), tr.churn14.values, te.churn14.values
model = make_pipeline(StandardScaler(), LogisticRegression(C=1.0, max_iter=2000))
model.fit(Xtr, ytr)
p_te = model.predict_proba(Xte)[:, 1]; p_tr = model.predict_proba(Xtr)[:, 1]

# Baselines: (1) base rate; (2) single-rule heuristic used by many live-ops teams
heur = (te.days_since_active.values + (7 - te.active_days_7.values)) / 13.0   # rank score in [0,1]; higher = more at risk
# (Brier / mean_pred for the heuristic are not meaningful — it is a rank, not a probability.)
small = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000)).fit(
    Xtr[['days_since_active', 'active_days_7', 'active_days_14', 'log_tenure']], ytr)
p_small = small.predict_proba(Xte[['days_since_active', 'active_days_7', 'active_days_14', 'log_tenure']])[:, 1]

def metrics(y, p):
    order = np.argsort(-p); ys = y[order]; n = len(y)
    out = dict(n=n, base_rate=y.mean(), roc_auc=roc_auc_score(y, p), pr_auc=average_precision_score(y, p),
               brier=brier_score_loss(y, p), mean_pred=p.mean())
    for k in [0.1, 0.2, 0.3]:
        top = ys[:int(k * n)]
        out[f'precision_top{int(k*100)}'] = top.mean(); out[f'recall_top{int(k*100)}'] = top.sum() / y.sum()
    return out

summary = pd.DataFrame({'logit_full_test': metrics(yte, p_te), 'logit_full_train': metrics(ytr, p_tr),
                        'recency_frequency_only_test': metrics(yte, p_small),
                        'heuristic_rule_test': metrics(yte, heur + 1e-6 * np.random.default_rng(0).random(len(heur)))}).T
print('\n', summary.round(4).to_string()); summary.to_csv('out/p4_metrics.csv')

# Rolling-origin stability: train on snapshots < T_k, test on T_k (labels non-overlapping)
roll = []
for k in range(6, 12):
    Tk = train_T[k]; trk = df[(df.split == 'train') & (df['T'] <= Tk - pd.Timedelta(days=14))]; tek = df[df['T'] == Tk]
    m = make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000)).fit(X_of(trk), trk.churn14)
    pk = m.predict_proba(X_of(tek))[:, 1]
    roll.append(dict(test_T=Tk.date(), n=len(tek), base=tek.churn14.mean(), auc=roc_auc_score(tek.churn14, pk),
                     pr_auc=average_precision_score(tek.churn14, pk)))
roll = pd.DataFrame(roll); print('\n', roll.round(4).to_string()); roll.to_csv('out/p4_rolling.csv', index=False)

# Coefficients (standardised features -> comparable magnitudes)
coef = pd.Series(model[-1].coef_[0], index=Xtr.columns).sort_values()
print('\n', coef.round(3).to_string()); coef.to_csv('out/p4_coefficients.csv', header=['coef_std'])

# Where it works badly: segment metrics on test
te = te.assign(p=p_te)
seg_defs = {'new (<7d tenure)': te.tenure_days < 7, 'tenure 7-29d': (te.tenure_days >= 7) & (te.tenure_days < 30),
            'tenure 30d+': te.tenure_days >= 30, 'payer': te.payer == 1, 'non-payer': te.payer == 0,
            'Tier 1': te.tier == 1, 'Tier 4': te.tier == 4, 'active 1 of last 7 days': te.active_days_7 == 1,
            'active 4+ of last 7 days': te.active_days_7 >= 4}
seg = pd.DataFrame({k: {'n': int(m.sum()), 'churn_rate': te.churn14[m].mean(), 'mean_pred': te.p[m].mean(),
                        'auc': roc_auc_score(te.churn14[m], te.p[m]) if te.churn14[m].nunique() > 1 else np.nan}
                    for k, m in seg_defs.items()}).T
print('\n', seg.round(3).to_string()); seg.to_csv('out/p4_segments.csv')

# Calibration (deciles of predicted risk)
te['decile'] = pd.qcut(te.p, 10, labels=False) + 1
cal = te.groupby('decile').agg(n=('p', 'size'), mean_pred=('p', 'mean'), actual_churn=('churn14', 'mean'),
                               )
print('\n', cal.round(3).to_string()); cal.to_csv('out/p4_calibration.csv')

# Waste check on the last training snapshot whose aftermath is observable (T = Apr 2: label Apr 3-16, after Apr 17-30):
# of the players who DID lapse 14 days, how many came back anyway?  -> an offer to them would partly be wasted.
a2 = df[df['T'] == pd.Timestamp('2026-04-02')]
came_back = a2[a2.churn14 == 1].came_back_after_label.mean()
print(f'\nOf players who lapsed Apr 3-16, {came_back:.1%} were active again Apr 17-30')

# USE: value of preventing a lapse and threshold economics.
# dV = (28-day revenue of a player who does NOT lapse) - (28-day revenue of one who does), measured on training
#      snapshots where 28 days ahead are observable. ~1-month value: a floor on the true lifetime difference.
obs = df[(df.split == 'train') & (df['T'] <= pd.Timestamp('2026-04-02'))]
V_keep, V_churn = obs[obs.churn14 == 0].rev_next28.mean(), obs[obs.churn14 == 1].rev_next28.mean()
dV = V_keep - V_churn
dV_by_tier = obs.groupby(['tier', 'churn14']).rev_next28.mean().unstack()
dV_by_tier['dV'] = dV_by_tier[0.0] - dV_by_tier[1.0]
print(f'28-day revenue: non-lapsers ${V_keep:.3f}, lapsers ${V_churn:.3f}, dV ${dV:.3f}'); print(dV_by_tier.round(3).to_string())
dV_by_tier.to_csv('out/p4_value_by_tier.csv')
# Expected profit of an offer to a player with risk p:  p * s * dV - C
#   s = save rate (share of would-be lapsers the offer keeps) -- UNKNOWN, needs a holdout test.
#   C = cost per offer (incl. discount given to people who would have bought anyway).
# Target iff p > C / (s * dV).  Equivalently the break-even cost at threshold t is t * s * dV.
te['ev_rank'] = te.p * te.tier.map(dV_by_tier.dV)   # rank by expected value at stake, not raw risk
thr = []
for t in [0.2, 0.3, 0.4, 0.5, 0.6]:
    sel = te.p >= t
    thr.append(dict(threshold=t, targeted=int(sel.sum()), share_targeted=sel.mean(), precision=te.churn14[sel].mean(),
                    recall=te.churn14[sel].sum() / te.churn14.sum(), wasted_offers=int((sel & (te.churn14 == 0)).sum()),
                    breakeven_C_s10=t * 0.10 * dV, breakeven_C_s25=t * 0.25 * dV))
thr = pd.DataFrame(thr); print('\n', thr.round(3).to_string()); thr.to_csv('out/p4_thresholds.csv', index=False)
# Break-even grid: the threshold you should use for given offer cost C and save rate s
grid = pd.DataFrame({f's={s_:.0%}': {f'C=${C_:.2f}': min(C_ / (s_ * dV), 1.0) for C_ in [0.01, 0.02, 0.05, 0.10, 0.25]}
                     for s_ in [0.05, 0.10, 0.25, 0.50]})
print('\nthreshold p* = C/(s*dV):\n', grid.round(2).to_string()); grid.to_csv('out/p4_threshold_grid.csv')
json.dump(dict(V_keep=V_keep, V_churn=V_churn, dV=dV, came_back_after_lapse=came_back, test_base=float(yte.mean()),
               n_train=int(len(tr)), n_test=int(len(te)), test_auc=float(roc_auc_score(yte, p_te))),
          open('out/p4_values.json', 'w'), indent=1)
te[['T', 'device_id', 'tier', 'tenure_days', 'payer', 'p', 'ev_rank', 'churn14']].to_csv('out/p4_test_scores.csv', index=False)
