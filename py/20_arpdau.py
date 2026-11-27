"""Deliverable 2(a): ARPDAU is falling — mix vs rate decomposition.
Compares first 30 days (Jan 1–30) to last 30 days (Apr 1–30) of the window."""
import os, sys; sys.path.insert(0, os.path.dirname(__file__)); from db import *
c = con()
x = q(c, """
with a as (select a.device_id, a.d, p.country_tier tier, p.platform, p.acquisition_channel ch, p.install_date, p.in_window_install,
  case when a.d between '2026-01-01' and '2026-01-30' then 'first30' when a.d between '2026-04-01' and '2026-04-30' then 'last30' end per,
  case when not p.in_window_install then 'd pre-window install'
       when datediff('day',p.install_date,a.d)<=7 then 'a 0-7d' when datediff('day',p.install_date,a.d)<=30 then 'b 8-30d' else 'c 31d+' end ten
  from active_day a join player p using(device_id)),
r as (select device_id, purchase_date d, sum(usd_amount) filter (where not is_refund) g from purchase group by all)
select a.*, coalesce(r.g,0) g from a left join r using(device_id,d) where per is not null""")

def tab(dim):
    t = x.groupby([dim, 'per']).agg(n=('g', 'size'), rev=('g', 'sum')).unstack('per')
    out = pd.DataFrame({
        'mix_first30_%': 100*t['n']['first30']/t['n']['first30'].sum(),
        'mix_last30_%': 100*t['n']['last30']/t['n']['last30'].sum(),
        'arpdau_first30': t['rev']['first30']/t['n']['first30'],
        'arpdau_last30': t['rev']['last30']/t['n']['last30']})
    out['arpdau_change_%'] = 100*(out.arpdau_last30/out.arpdau_first30-1)
    return out.round(3)

overall = x.groupby('per').g.agg(['size', 'sum']); overall['arpdau'] = overall['sum']/overall['size']
a0, a1 = overall.loc['first30', 'arpdau'], overall.loc['last30', 'arpdau']
print('Overall ARPDAU first30 %.4f last30 %.4f change %.1f%%' % (a0, a1, 100*(a1/a0-1)))

res = {}
for dim in ['tier', 'ten', 'ch', 'platform']:
    res[dim] = tab(dim); print('\n==', dim); print(res[dim].to_string())
    res[dim].to_csv(f'out/p2_arpdau_by_{dim}.csv')

# Shift-share decomposition: ΔARPDAU = Σ (Δmix × rate0) [mix] + Σ (mix1 × Δrate) [rate]
def decompose(cols):
    t = x.groupby(cols + ['per']).agg(n=('g', 'size'), rev=('g', 'sum')).unstack('per').fillna(0)
    m0 = t['n']['first30']/t['n']['first30'].sum(); m1 = t['n']['last30']/t['n']['last30'].sum()
    r0 = (t['rev']['first30']/t['n']['first30']).fillna(0); r1 = (t['rev']['last30']/t['n']['last30']).fillna(0)
    mix = ((m1-m0)*r0).sum(); rate = (m1*(r1-r0)).sum()
    return dict(segments='×'.join(cols), total=a1-a0, mix_effect=mix, rate_effect=rate,
                mix_share_of_drop=mix/(a1-a0), counterfactual_last30_at_first30_mix=(m0*r1).sum())
dec = pd.DataFrame([decompose(['tier']), decompose(['ten']), decompose(['tier', 'ten']), decompose(['tier', 'platform']),
                    decompose(['tier', 'ten', 'platform'])])
print('\n== decomposition'); print(dec.round(4).to_string())
dec.to_csv('out/p2_decomposition.csv', index=False)

# Weekly series: overall ARPDAU vs tier-fixed-mix ARPDAU (Jan weights) and T4 share of DAU
x2 = q(c, """with a as (select a.device_id, a.d, date_trunc('week',a.d)::date wk, p.country_tier tier from active_day a join player p using(device_id)),
r as (select device_id, purchase_date d, sum(usd_amount) filter (where not is_refund) g from purchase group by all)
select wk, tier, count(*) n, sum(coalesce(g,0)) rev from a left join r using(device_id,d) group by all""")
w = x2.pivot_table(index='wk', columns='tier', values=['n', 'rev'], aggfunc='sum')
jan = x[x.per == 'first30'].groupby('tier').size(); jan = jan/jan.sum()
weekly = pd.DataFrame({'arpdau': w['rev'].sum(axis=1)/w['n'].sum(axis=1),
                       'arpdau_fixed_jan_tier_mix': ((w['rev']/w['n'])*jan).sum(axis=1),
                       't4_share_dau': w['n'][4]/w['n'].sum(axis=1)})
for t in [1, 2, 3, 4]: weekly[f'arpdau_t{t}'] = w['rev'][t]/w['n'][t]
weekly = weekly[(weekly.index >= pd.Timestamp('2026-01-05')) & (weekly.index <= pd.Timestamp('2026-04-20'))]  # full weeks only
print('\n== weekly'); print(weekly.round(3).to_string()); weekly.to_csv('out/p2_weekly.csv')

# Revenue per tier: is total revenue actually down?  (level, not rate)
lvl = x.groupby(['per', 'tier']).agg(rev=('g', 'sum'), dau_days=('g', 'size')).unstack('per')
print('\n== totals per 30d'); print(lvl.round(0).to_string()); lvl.to_csv('out/p2_levels.csv')

# Where did the T4 surge come from? installs by month x channel x tier-group (in-window installs)
src = q(c, """select date_trunc('month',install_date)::date m, acquisition_channel ch,
  case when country_tier=4 then 'T4' else 'T1-3' end tg, count(*) n from player where in_window_install group by all""")
src = src.pivot_table(index='m', columns=['ch', 'tg'], values='n', aggfunc='sum')
print('\n== installs by month/channel/tier'); print(src.to_string()); src.to_csv('out/p2_install_source.csv')

# Value of an install: 30-day gross revenue per install by tier x channel, cohorts with full 30d (install <= Mar 31)
v = q(c, """with coh as (select device_id, install_date, country_tier tier, acquisition_channel ch from player
            where in_window_install and install_date <= date '2026-03-31'),
r as (select c.device_id, sum(p.usd_amount) filter (where not p.is_refund and p.purchase_date <= c.install_date + 30) rev30
      from coh c left join purchase p using(device_id) group by 1)
select tier, ch, count(*) installs, round(avg(coalesce(rev30,0)),3) rev30_per_install,
       round(100*avg((coalesce(rev30,0)>0)::int),2) payer30_pct from coh join r using(device_id) group by all order by 1,2""")
print('\n== 30d revenue per install'); print(v.to_string()); v.to_csv('out/p2_value_per_install.csv', index=False)
