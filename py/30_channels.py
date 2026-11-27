"""Deliverable 3: Is one acquisition channel better than another?

Population: players installed in-window. Each metric uses only cohorts that are fully
observable for it (right-censoring handled by restriction, as in Part 1):
  Engagement  D7 retention  = active (player_day or purchase) on install_date + 7.
              Cohort: installed 2026-01-01 .. 2026-04-23.
  Engagement  active days in first 14 = number of distinct active days in [install, install+13].
              Cohort: installed .. 2026-04-17.
  Revenue     Rev30 = gross real-money revenue (refunds excluded) in [install, install+30].
              Cohort: installed .. 2026-03-31.
  Revenue     Payer30 = made >= 1 purchase in that window.

Comparisons vs organic:
  naive        = raw difference in means.
  adjusted     = direct standardisation: within-stratum difference (stratum = country tier x
                 platform), weighted by the pooled stratum mix of the cohort. Removes the
                 composition difference (paid_video is 65% Tier 4 and 20% iOS, vs ~18% / ~37%
                 for the other two channels).
95% CIs by bootstrap (2,000 resamples of players within each channel x tier cell;
revenue is heavy-tailed so a normal approximation is shaky). Cross-checked with OLS
(channel + tier x platform + install-week fixed effects, HC1 robust SEs).
"""
import os, sys; sys.path.insert(0, os.path.dirname(__file__)); from db import *
import numpy as np, statsmodels.formula.api as smf
c = con(); rng = np.random.default_rng(42)

df = q(c, """
with coh as (select device_id, install_date, install_week, country_tier tier, acquisition_channel ch, platform
             from player where in_window_install),
act as (select c.device_id,
          max((a.d = c.install_date + 1)::int) d1, max((a.d = c.install_date + 7)::int) d7,
          count(distinct a.d) filter (where a.d between c.install_date and c.install_date + 13) days14
        from coh c left join active_day a on a.device_id = c.device_id group by 1),
rev as (select c.device_id,
          coalesce(sum(p.usd_amount) filter (where not p.is_refund and p.purchase_date <= c.install_date + 30), 0) rev30
        from coh c left join purchase p using (device_id) group by 1)
select coh.*, act.d1, act.d7, act.days14, rev.rev30, (rev.rev30 > 0)::int payer30
from coh join act using (device_id) join rev using (device_id)""")
df = df.sort_values('device_id').reset_index(drop=True)  # DuckDB row order is not guaranteed; fix it so the seeded bootstrap is reproducible
df['install_week'] = pd.to_datetime(df.install_week).dt.strftime('%Y-%m-%d')
for col in ['d1', 'd7', 'days14', 'rev30', 'payer30', 'tier']: df[col] = df[col].astype(float).fillna(0)
df['tier'] = df.tier.astype(int); df['stratum'] = 'T' + df.tier.astype(str) + '_' + df.platform; df['install_date'] = pd.to_datetime(df.install_date)

metrics = {  # metric -> last eligible install date
    'd7': '2026-04-23', 'days14': '2026-04-17', 'rev30': '2026-03-31', 'payer30': '2026-03-31'}

def std_diff(sub, metric, ch, weights):
    """Stratum-standardised difference ch - organic."""
    g = sub.groupby(['stratum', 'ch'])[metric].mean().unstack()
    return float(((g[ch] - g['organic']) * weights).sum())

def boot(sub, metric, ch, B=2000):
    weights = sub.stratum.value_counts(normalize=True).sort_index()
    S = list(weights.index)
    cells = {(t, k): sub.loc[(sub.stratum == t) & (sub.ch == k), metric].to_numpy(float)
             for t in S for k in [ch, 'organic']}
    naive_a = sub.loc[sub.ch == ch, metric].to_numpy(float); naive_b = sub.loc[sub.ch == 'organic', metric].to_numpy(float)
    nv, adj = np.empty(B), np.empty(B)
    for b in range(B):
        nv[b] = rng.choice(naive_a, naive_a.size).mean() - rng.choice(naive_b, naive_b.size).mean()
        s = 0.0
        for t in S:
            A, O = cells[(t, ch)], cells[(t, 'organic')]
            s += weights[t] * (rng.choice(A, A.size).mean() - rng.choice(O, O.size).mean())
        adj[b] = s
    return nv, adj, weights

rows = []
for metric, last in metrics.items():
    sub = df[df.install_date <= pd.Timestamp(last)]
    base = sub.loc[sub.ch == 'organic', metric].mean()
    for ch in ['paid_social', 'paid_video']:
        nv, adj, w = boot(sub, metric, ch)
        point_n = sub.loc[sub.ch == ch, metric].mean() - base
        point_a = std_diff(sub, metric, ch, w)
        ols = smf.ols(f'{metric} ~ C(ch, Treatment("organic")) + C(tier) * C(platform) + C(install_week)', data=sub).fit(cov_type='HC1')
        key = f'C(ch, Treatment("organic"))[T.{ch}]'
        rows.append(dict(metric=metric, channel=ch, n_channel=int((sub.ch == ch).sum()), n_organic=int((sub.ch == 'organic').sum()),
                         organic_mean=base,
                         naive_diff=point_n, naive_lo=np.percentile(nv, 2.5), naive_hi=np.percentile(nv, 97.5),
                         adj_diff=point_a, adj_lo=np.percentile(adj, 2.5), adj_hi=np.percentile(adj, 97.5),
                         adj_rel_pct=100 * point_a / base,
                         ols_diff=ols.params[key], ols_lo=ols.conf_int().loc[key, 0], ols_hi=ols.conf_int().loc[key, 1],
                         ols_p=ols.pvalues[key]))
res = pd.DataFrame(rows)
pd.set_option('display.float_format', lambda v: f'{v:.4f}')
print(res.to_string()); res.to_csv('out/p3_channel_diffs.csv', index=False)

# Descriptive table: per channel means + tier mix + platform mix
desc = df[df.install_date <= pd.Timestamp('2026-03-31')].groupby('ch').agg(
    installs=('device_id', 'size'), t4_share=('tier', lambda s: (s == 4).mean()), ios_share=('platform', lambda s: (s == 'iOS').mean()),
    d7=('d7', 'mean'), days14=('days14', 'mean'), rev30=('rev30', 'mean'), payer30=('payer30', 'mean'))
print(desc.round(4).to_string()); desc.to_csv('out/p3_channel_desc.csv')
bytier = df[df.install_date <= pd.Timestamp('2026-03-31')].groupby(['tier', 'ch']).agg(
    n=('device_id', 'size'), d7=('d7', 'mean'), rev30=('rev30', 'mean'), payer30=('payer30', 'mean')).round(4)
print(bytier.to_string()); bytier.to_csv('out/p3_channel_by_tier.csv')

# Power: minimum detectable difference in rev30 (80% power, alpha .05) at these sample sizes
sub = df[df.install_date <= pd.Timestamp('2026-03-31')]
for ch in ['paid_social', 'paid_video']:
    a, o = sub.loc[sub.ch == ch, 'rev30'], sub.loc[sub.ch == 'organic', 'rev30']
    se = np.sqrt(a.var() / len(a) + o.var() / len(o))
    print(f'MDE rev30 {ch} vs organic: ${2.8*se:.3f} per install ({100*2.8*se/o.mean():.1f}% of organic mean)')
