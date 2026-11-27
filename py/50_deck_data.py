"""Collect every number shown in the deck from out/*.csv into out/deck_data.json (no hand-typed figures)."""
import os, json, pandas as pd, numpy as np
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
r = lambda f: pd.read_csv(f'out/{f}.csv')
D = {}
# Part 1a
dh = r('p1a_daily_health'); dh['d'] = pd.to_datetime(dh.d)
D['p1a_summary'] = r('p1a_summary').to_dict('records')
w = dh.assign(wk=dh.d.dt.to_period('W-SUN').dt.start_time).groupby(['wk', 'platform']).agg(dau=('dau', 'mean'), rev=('gross_revenue', 'sum'), dd=('dau', 'sum')).reset_index()
w = w[(w.wk >= '2026-01-05') & (w.wk <= '2026-04-20')]; w['arpdau'] = w.rev / w.dd
D['p1a_weekly'] = {p: dict(wk=[str(x.date()) for x in g.wk], dau=g.dau.round(0).tolist(), arpdau=g.arpdau.round(3).tolist()) for p, g in w.groupby('platform')}
D['p1a_sanity'] = r('p1a_sanity').to_dict('records')[0]
# 1b
D['p1b'] = [{k: (None if isinstance(v, float) and np.isnan(v) else v) for k, v in row.items()} for row in r('p1b_retention').to_dict('records')]
# 1c
D['p1c_conc'] = r('p1c_concentration').to_dict('records')
D['p1c_ttfp'] = r('p1c_time_to_first_purchase').to_dict('records'); D['p1c_ttfp_q'] = r('p1c_ttfp_quantiles').to_dict('records')[0]
D['p1c_gap'] = r('p1c_repeat_gap').to_dict('records')[0]; D['p1c_gap_b'] = r('p1c_repeat_gap_buckets').to_dict('records')
# 1d
D['p1d_cap'] = r('p1d_cap_hits').to_dict('records')
da = r('p1d_daily_ads'); D['p1d_daily'] = dict(d=da.d.tolist(), completed=da.completed.tolist(), per_dau=da.completed_per_dau.tolist())
# 2
D['p2_tier'] = r('p2_arpdau_by_tier').to_dict('records'); D['p2_dec'] = r('p2_decomposition').to_dict('records')
D['p2_ch'] = r('p2_arpdau_by_ch').to_dict('records')
wk = r('p2_weekly'); D['p2_weekly'] = wk.round(4).to_dict('list')
src = pd.read_csv('out/p2_install_source.csv', header=[0, 1], index_col=0); D['p2_src'] = {f'{a}|{b}': src[(a, b)].tolist() for a, b in src.columns}
D['p2_src_months'] = list(src.index)
D['p2_value'] = r('p2_value_per_install').to_dict('records')
lv = pd.read_csv('out/p2_levels.csv', header=[0, 1], index_col=0)
D['p2_rev_first30'] = float(lv[('rev', 'first30')].sum()); D['p2_rev_last30'] = float(lv[('rev', 'last30')].sum())
# 3
D['p3'] = r('p3_channel_diffs').to_dict('records'); D['p3_desc'] = r('p3_channel_desc').to_dict('records')
D['p3_bytier'] = r('p3_channel_by_tier').to_dict('records')
# 4
D['p4_metrics'] = r('p4_metrics').rename(columns={'Unnamed: 0': 'model'}).to_dict('records')
D['p4_roll'] = r('p4_rolling').to_dict('records'); D['p4_seg'] = r('p4_segments').rename(columns={'Unnamed: 0': 'seg'}).to_dict('records')
D['p4_cal'] = r('p4_calibration').to_dict('records'); D['p4_thr'] = r('p4_thresholds').to_dict('records')
D['p4_grid'] = r('p4_threshold_grid').rename(columns={'Unnamed: 0': 'C'}).to_dict('records')
D['p4_coef'] = r('p4_coefficients').rename(columns={'Unnamed: 0': 'feature'}).to_dict('records')
D['p4_val'] = json.load(open('out/p4_values.json')); D['p4_val_tier'] = r('p4_value_by_tier').to_dict('records')
D['p4_return'] = r('p4_return_curve').to_dict('records')
json.dump(D, open('out/deck_data.json', 'w'), indent=1, default=str)
print('ok', list(D))

# weekly installs: Tier-4 paid_video vs everything else (full weeks only)
import duckdb
c = duckdb.connect('game.duckdb', read_only=True)
wi = c.sql("""select install_week wk, sum((country_tier=4 and acquisition_channel='paid_video')::int) t4_video,
  sum((not (country_tier=4 and acquisition_channel='paid_video'))::int) rest from player
  where install_week between '2026-01-05' and '2026-04-20' group by 1 order by 1""").df()
D['weekly_installs'] = dict(wk=[str(x.date()) for x in pd.to_datetime(wi.wk)], t4_video=wi.t4_video.tolist(), rest=wi.rest.tolist())
def clean(o):
    if isinstance(o, dict): return {k: clean(v) for k, v in o.items()}
    if isinstance(o, list): return [clean(v) for v in o]
    if isinstance(o, float) and np.isnan(o): return None
    return o
json.dump(clean(D), open('out/deck_data.json', 'w'), indent=1, default=str, allow_nan=False)
