// Builds the submission deck from out/deck_data.json.  node deck/build_deck.js
const pptxgen = require('pptxgenjs');
const path = require('path');
const fs = require('fs');
const { applyTheme } = require(process.env.PPTX_SKILL ? process.env.PPTX_SKILL + '/scripts/apply_theme.js' : './apply_theme.js');
const D = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'out', 'deck_data.json')));

const THEME = {
  name: 'Endsem Analytics', headFontFace: 'Cambria', bodyFontFace: 'Calibri',
  colors: { dk1: '191919', lt1: 'FFFFFF', dk2: '1E2761', lt2: 'EEF2F8', accent1: '257DE0', accent2: 'F47230',
    accent3: '00B894', accent4: 'F2A600', accent5: '6A4CE2', accent6: 'EC4647', hlink: '257DE0', folHlink: '6A4CE2' },
};
const HEX = { blue: '257DE0', orange: 'F47230', grey: 'A6AEBB', text: '191919', muted: '5F6673', grid: 'E3E7EE', navy: '1E2761' };

const pres = new pptxgen();
pres.layout = 'LAYOUT_16x9'; // 10 x 5.625
pres.author = 'Saisrihan Kumar Yadalla'; pres.title = 'DBMS Lab End-Sem: Analytics readout';
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;

// ---------- layouts ----------
pres.defineSlideMaster({ title: 'TITLE', background: { color: HEX.navy },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 1.0, w: 8.8, h: 1.5, fontSize: 34, bold: true, color: C.background1, fontFace: 'Cambria', valign: 'bottom' }, text: '' } },
    { placeholder: { options: { name: 'body', type: 'body', x: 0.6, y: 2.6, w: 8.8, h: 0.6, fontSize: 15, color: 'CADCFC', fontFace: 'Calibri', valign: 'top' }, text: '' } },
  ] });
pres.defineSlideMaster({ title: 'CONTENT', background: { color: 'FFFFFF' },
  margin: [0.5, 0.5, 0.45, 0.5],
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.5, y: 0.25, w: 9.0, h: 0.85, fontSize: 20, bold: true, color: C.text2, fontFace: 'Cambria', valign: 'top' }, text: '' } },
  ],
  slideNumber: { x: 9.2, y: 5.25, w: 0.5, h: 0.25, fontSize: 9, color: '8A909C', fontFace: 'Calibri', align: 'right' } });
pres.defineSlideMaster({ title: 'DIVIDER', background: { color: HEX.navy },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 2.0, w: 8.8, h: 0.9, fontSize: 32, bold: true, color: C.background1, fontFace: 'Cambria' }, text: '' } },
    { placeholder: { options: { name: 'body', type: 'body', x: 0.6, y: 2.95, w: 8.8, h: 0.9, fontSize: 14, color: 'CADCFC', fontFace: 'Calibri', valign: 'top' }, text: '' } },
  ] });

// ---------- helpers ----------
const pct = (v, d = 1) => (100 * v).toFixed(d) + '%';
const usd = (v, d = 2) => (v < 0 ? '−$' : '$') + Math.abs(v).toFixed(d);
const sgn = (v, d = 1) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d);
let nameCount = 0; const nm = (s) => `${s}_${++nameCount}`;
function content(title, section) {
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: section });
  s.addText(title, { placeholder: 'title' });
  return s;
}
function text(s, t, o) { s.addText(t, Object.assign({ isTextBox: true, fontFace: 'Calibri', fontSize: 13, color: C.text1, valign: 'top', margin: 0, objectName: nm('text') }, o)); }
function takeaway(s, runs, o) {  // motif: tinted rounded panel carrying the "so what"
  const b = Object.assign({ x: 6.35, y: 1.3, w: 3.15, h: 3.75 }, o);
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: b.x, y: b.y, w: b.w, h: b.h, rectRadius: 0.08, fill: { color: C.background2 }, line: { type: 'none' }, objectName: nm('panel') });
  s.addText(runs, { isTextBox: true, x: b.x + 0.18, y: b.y + 0.15, w: b.w - 0.36, h: b.h - 0.3, fontFace: 'Calibri', fontSize: b.fs || 13, color: C.text1, valign: 'top', margin: 0, paraSpaceAfter: 6, objectName: nm('takeaway') });
}
const H = (t) => ({ text: t, options: { bold: true, color: C.text2, breakLine: true } });
const P = (t, last) => ({ text: t, options: last ? {} : { breakLine: true } });
const B = (t, last) => ({ text: t, options: Object.assign({ bullet: { indent: 12 } }, last ? {} : { breakLine: true }) });
function stat(s, x, y, w, big, small, color) {
  s.addText(big, { isTextBox: true, x, y, w, h: 0.55, fontFace: 'Cambria', fontSize: 30, bold: true, color: color || C.accent1, margin: 0, objectName: nm('stat') });
  s.addText(small, { isTextBox: true, x, y: y + 0.58, w, h: 0.5, fontFace: 'Calibri', fontSize: 11.5, color: '5F6673', margin: 0, valign: 'top', objectName: nm('statlbl') });
}
function source(s, t) { text(s, t, { x: 0.5, y: 5.22, w: 8.5, h: 0.25, fontSize: 9, color: '8A909C' }); }
const axis = { catAxisLabelColor: HEX.muted, valAxisLabelColor: HEX.muted, catAxisLabelFontFace: '+mn-lt', valAxisLabelFontFace: '+mn-lt',
  catAxisLabelFontSize: 10, valAxisLabelFontSize: 10, valGridLine: { color: HEX.grid, size: 0.75 }, catGridLine: { style: 'none' },
  catAxisLineShow: false, valAxisLineShow: false, legendFontFace: '+mn-lt', legendFontSize: 10, legendColor: HEX.muted,
  dataLabelFontFace: '+mn-lt', dataLabelFontSize: 10, dataLabelColor: HEX.text, titleFontFace: '+mn-lt', titleFontSize: 11, titleColor: HEX.muted };
function table(s, rows, o) {
  const hdr = rows[0].map((h) => ({ text: h, options: { bold: true, color: 'FFFFFF', fill: { color: HEX.navy } } }));
  const body = rows.slice(1).map((r, i) => r.map((v) => (typeof v === 'object' && v !== null ? v : { text: String(v ?? '—'), options: { fill: { color: i % 2 ? 'F6F8FB' : 'FFFFFF' } } })));
  s.addTable([hdr, ...body], Object.assign({ fontFace: 'Calibri', fontSize: 10.5, color: HEX.text, border: { type: 'solid', pt: 0.5, color: 'DDE2EA' }, margin: [2, 5, 2, 5], valign: 'middle', objectName: nm('table') }, o));
}

// ---------- derived numbers ----------
const tier = D.p2_tier; // rows in tier order 1..4
const a0 = D.p2_rev_first30, a1 = D.p2_rev_last30;
const dec = D.p2_dec[0]; // tier decomposition
const arp0 = 0.35297, arp1 = 0.294818; // recomputed below from tier rows + mix
const overall0 = tier.reduce((s, r) => s + r['mix_first30_%'] / 100 * r.arpdau_first30, 0);
const overall1 = tier.reduce((s, r) => s + r['mix_last30_%'] / 100 * r.arpdau_last30, 0);
const cf = dec.counterfactual_last30_at_first30_mix;
const t4 = tier[3];
const p3 = (m, ch) => D.p3.find((r) => r.metric === m && r.channel === ch);
const met = D.p4_metrics.find((r) => r.model === 'logit_full_test');
const metRF = D.p4_metrics.find((r) => r.model === 'recency_frequency_only_test');
const v4 = D.p4_val;
const cap5 = D.p1d_cap.find((r) => r.cap === 5), cap8 = D.p1d_cap.find((r) => r.cap === 8);
const val = (t, ch) => D.p2_value.find((r) => r.tier === t && r.ch === ch);

// =====================================================================
// READOUT (8 slides)
// =====================================================================
pres.addSection({ title: 'Readout' });
{ // 1. Title + bottom line
  const s = pres.addSlide({ masterName: 'TITLE', sectionTitle: 'Readout' });
  s.addText('Revenue is growing. The ARPDAU drop is a player-mix effect, not a monetisation problem', { placeholder: 'title' });
  s.addText('Analytics readout for the Product Director  ·  player telemetry 1 Jan – 30 Apr 2026  ·  Saisrihan Kumar Yadalla', { placeholder: 'body' });
  const stats = [
    [`${((a1 / a0 - 1) * 100).toFixed(0) > 0 ? '+' : ''}${((a1 / a0 - 1) * 100).toFixed(0)}%`, 'gross revenue, April vs January (30 days each)'],
    [`${sgn((overall1 / overall0 - 1) * 100)}%`, 'blended ARPDAU over the same period'],
    [`${sgn((cf / overall0 - 1) * 100)}%`, 'ARPDAU if April had January’s country-tier mix'],
  ];
  stats.forEach(([b, l], i) => {
    const x = 0.6 + i * 3.0;
    s.addText(b, { isTextBox: true, x, y: 3.55, w: 2.7, h: 0.65, fontFace: 'Cambria', fontSize: 34, bold: true, color: i === 1 ? 'F9A27A' : 'FFFFFF', margin: 0, objectName: nm('stat') });
    s.addText(l, { isTextBox: true, x, y: 4.22, w: 2.6, h: 0.6, fontFace: 'Calibri', fontSize: 12, color: 'CADCFC', margin: 0, valign: 'top', objectName: nm('statlbl') });
  });
  s.addNotes('Bottom line first: revenue nearly tripled; the ARPDAU fall is Simpson’s paradox from a surge in Tier-4 paid-video installs. Every tier’s ARPDAU rose.');
}

{ // 2. Simpson's paradox – hero chart
  const s = content(`ARPDAU fell ${Math.abs((overall1 / overall0 - 1) * 100).toFixed(1)}% overall, yet it rose in every country tier: the mix moved to Tier 4`, 'Readout');
  const labels = ['Tier 1', 'Tier 2', 'Tier 3', 'Tier 4', 'All players'];
  s.addChart(pres.charts.BAR, [
    { name: 'First 30 days (Jan 1–30)', labels, values: [...tier.map((r) => r.arpdau_first30), overall0] },
    { name: 'Last 30 days (Apr 1–30)', labels, values: [...tier.map((r) => r.arpdau_last30), overall1] },
  ], Object.assign({}, axis, { x: 0.4, y: 1.2, w: 5.8, h: 3.9, barDir: 'col', barGapWidthPct: 60, barOverlapPct: -8,
    chartColors: [HEX.grey, HEX.blue], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '$0.00',
    valAxisLabelFormatCode: '$0.00', valAxisMinVal: 0, showLegend: true, legendPos: 't',
    showTitle: true, title: 'Gross revenue per daily active player (ARPDAU)', objectName: nm('chart_simpson') }));
  takeaway(s, [
    H('Why'), P(`Tier 4 went from ${t4['mix_first30_%'].toFixed(0)}% to ${t4['mix_last30_%'].toFixed(0)}% of active player-days. Its ARPDAU is under a third of Tier 1’s, so more of it drags the average down.`),
    H('Proof'), P(`At January’s tier mix, April ARPDAU would be ${usd(cf, 3)}: up ${((cf / overall0 - 1) * 100).toFixed(1)}%, not down. The mix shift explains more than the whole drop.`),
    H('So'), P('Nothing broke. Don’t change prices or pack design to “fix” this number.', true),
  ]);
  source(s, 'Active = player_day row or a purchase that day. Gross = de-duplicated purchases before refunds. sql/10_part1.sql, py/20_arpdau.py');
  s.addNotes('Shift-share decomposition on tier: mix effect −0.077, rate effect +0.018, total −0.058 $/DAU.');
}

{ // 3. Where the mix came from
  const s = content('The mix shift came from UA: Tier-4 paid-video installs went from ~60 to ~3,800 a week', 'Readout');
  const wi = D.weekly_installs;
  const lab = wi.wk.map((d) => { const t = new Date(d); return t.toLocaleString('en-GB', { day: 'numeric', month: 'short' }); });
  s.addChart(pres.charts.BAR, [
    { name: 'All other installs', labels: lab, values: wi.rest },
    { name: 'Tier-4 paid_video', labels: lab, values: wi.t4_video },
  ], Object.assign({}, axis, { x: 0.4, y: 1.2, w: 5.8, h: 3.9, barDir: 'col', barGrouping: 'stacked', barGapWidthPct: 40,
    chartColors: [HEX.grey, HEX.orange], showLegend: true, legendPos: 't', valAxisLabelFormatCode: '#,##0', catAxisLabelRotate: -45,
    showTitle: true, title: 'New installs per week (week starting)', objectName: nm('chart_installs') }));
  const t1o = val(1, 'organic'), t4v = val(4, 'paid_video');
  takeaway(s, [
    H('What a Tier-4 install is worth'), P(`${usd(t4v.rev30_per_install)} gross revenue in its first 30 days, vs ${usd(t1o.rev30_per_install)} for a Tier-1 organic install.`),
    H('The real question'), P(`Is it profitable? Only if a Tier-4 video install costs less than roughly ${usd(t4v.rev30_per_install)} (30-day payback). This extract has no cost data, so I can’t answer it here.`),
    H('Ask'), P('UA to share cost per install by tier × channel. The studio’s goal is flat marketing spend, so check whether this volume came from extra spend.', true),
  ]);
  source(s, 'In-window installs only. 30-day value uses cohorts installed by 31 Mar. py/20_arpdau.py');
}

{ // 4. Channels
  const s = content('No channel brings better players once you compare like with like', 'Readout');
  const ps = p3('rev30', 'paid_social'), pv = p3('rev30', 'paid_video');
  s.addChart(pres.charts.BAR, [
    { name: 'Naive (raw averages)', labels: ['paid_social', 'paid_video'], values: [ps.naive_diff, pv.naive_diff] },
    { name: 'Same tier & platform mix', labels: ['paid_social', 'paid_video'], values: [ps.adj_diff, pv.adj_diff] },
  ], Object.assign({}, axis, { x: 0.4, y: 1.2, w: 3.6, h: 3.9, barDir: 'col', barGapWidthPct: 50, chartColors: [HEX.grey, HEX.blue],
    showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '+$0.00;−$0.00', valAxisLabelFormatCode: '$0.00',
    valAxisMinVal: -1.0, valAxisMaxVal: 0.2, showLegend: true, legendPos: 't',
    showTitle: true, title: '30-day revenue per install vs organic', objectName: nm('chart_channels') }));
  const ci = (r) => `${usd(r.adj_lo)} to ${usd(r.adj_hi)}`;
  const d14v = p3('days14', 'paid_video'), d14s = p3('days14', 'paid_social');
  table(s, [
    ['vs organic (95% CI)', 'paid_social', 'paid_video'],
    ['Revenue, naive', `${usd(ps.naive_diff)}`, `${usd(pv.naive_diff)} *`],
    ['Revenue, adjusted', `${usd(ps.adj_diff)}  (${ci(ps)})`, `${usd(pv.adj_diff)}  (${ci(pv)})`],
    ['Active days in first 14, adjusted', `${sgn(d14s.adj_diff, 2)}  (${sgn(d14s.adj_rel_pct)}%) *`, `${sgn(d14v.adj_diff, 2)}  (${sgn(d14v.adj_rel_pct)}%) *`],
  ], { x: 4.2, y: 1.3, w: 5.3, colW: [1.75, 1.75, 1.8], fontSize: 10 });
  text(s, [
    { text: 'Artefact: ', options: { bold: true, color: C.text2 } }, { text: `paid_video looks ${Math.abs(pv.naive_diff / pv.organic_mean * 100).toFixed(0)}% worse only because ${pct(D.p3_desc.find((r) => r.ch === 'paid_video').t4_share, 0)} of it is Tier 4 (vs 18%). Compare like with like and the gap is gone.`, options: { breakLine: true } },
    { text: 'Too small to call: ', options: { bold: true, color: C.text2 } }, { text: `paid_social −8% revenue. This sample can only detect differences of about ±$0.40 (15%), so a gap this size may be real but can’t be shown.`, options: { breakLine: true } },
    { text: 'Real but small: ', options: { bold: true, color: C.text2 } }, { text: 'paid players are active ~3% fewer days, which is not enough to move budget. Decide on cost per install by tier instead.' },
  ], { x: 4.2, y: 2.6, w: 5.3, h: 2.5, fontSize: 12, paraSpaceAfter: 6 });
  source(s, '* = 95% CI excludes 0. Bootstrap, 2,000 resamples, standardised on tier × platform. OLS with install-week fixed effects agrees. py/30_channels.py');
}

{ // 5. Churn model
  const s = content(`A simple logistic model flags 14-day lapsers at ${(met.precision_top10 / met.base_rate).toFixed(1)}× the base rate in its riskiest 10%`, 'Readout');
  const lab = D.p4_cal.map((r) => `D${r.decile}`);
  s.addChart(pres.charts.BAR, [
    { name: 'Predicted', labels: lab, values: D.p4_cal.map((r) => r.mean_pred) },
    { name: 'Actual lapse rate', labels: lab, values: D.p4_cal.map((r) => r.actual_churn) },
  ], Object.assign({}, axis, { x: 0.4, y: 1.2, w: 5.8, h: 3.9, barDir: 'col', barGapWidthPct: 50, chartColors: [HEX.grey, HEX.blue],
    valAxisLabelFormatCode: '0%', valAxisMinVal: 0, showLegend: true, legendPos: 't',
    showTitle: true, title: 'Test set (players active 10–16 Apr) by predicted-risk decile', objectName: nm('chart_calibration') }));
  const rr = D.p4_roll.map((r) => r.auc);
  takeaway(s, [
    H('Setup'), P('Who: players active in the last 7 days. Predicts: no activity in the next 14. Train: 12 weekly snapshots, 15 Jan – 2 Apr. Test: 16 Apr, a later date than any training data.'),
    H('Works'), P(`AUC ${met.roc_auc.toFixed(2)} (${Math.min(...rr).toFixed(2)}–${Math.max(...rr).toFixed(2)} across 6 earlier test dates). Riskiest decile: ${pct(met.precision_top10, 0)} lapse vs ${pct(met.base_rate, 0)} overall. Well calibrated.`),
    H('Works badly'), P(`Much of the lift is tenure (veterans lapse more). Within one tenure band AUC is ~0.68, and lowest for brand-new players.`, true),
  ], { fs: 12 });
  source(s, `Test n = ${v4.n_train ? v4.n_test.toLocaleString() : ''}; recency/frequency-only model AUC ${metRF.roc_auc.toFixed(2)}. py/40_churn.py`);
}

{ // 6. Offer economics
  const s = content('Offers only pay off if they’re cheap, and two-thirds of lapsers return anyway', 'Readout');
  stat(s, 0.5, 1.3, 2.7, usd(v4.dV), 'extra 28-day revenue from a player who doesn’t lapse (T1 $1.67, T4 $0.61)');
  stat(s, 3.3, 1.3, 2.7, pct(v4.came_back_after_lapse, 0), 'of 14-day lapsers were back within the next two weeks with no offer', C.accent2);
  text(s, 'Target a player only if risk p > C ÷ (s × ΔV). C = cost per offer; s = share of would-be lapsers it saves; ΔV as above. Threshold to use:', { x: 0.5, y: 2.55, w: 5.5, h: 0.5, fontSize: 11.5 });
  const g = D.p4_grid;
  const cell = (v) => ({ text: v >= 1 ? 'never' : v.toFixed(2), options: { fill: { color: v >= 1 ? 'F6F8FB' : v <= 0.4 ? 'DCEBFB' : 'FFFFFF' }, align: 'center', color: v >= 1 ? '8A909C' : HEX.text } });
  table(s, [['Offer cost C', 's = 5%', 's = 10%', 's = 25%', 's = 50%'],
    ...g.map((r) => [r.C.replace('C=', ''), cell(r['s=5%']), cell(r['s=10%']), cell(r['s=25%']), cell(r['s=50%'])])],
  { x: 0.5, y: 3.1, w: 5.5, colW: [1.3, 1.05, 1.05, 1.05, 1.05], fontSize: 10.5 });
  const t4r = D.p4_thr.find((r) => r.threshold === 0.4);
  takeaway(s, [
    H('Recommend'), P(`Target p ≥ 0.4: the top ${pct(t4r.share_targeted, 0)} of active players, with ${pct(t4r.precision, 0)} precision and ${pct(t4r.recall, 0)} of lapsers caught. Rank by p × ΔV(tier), so a Tier-1 player outranks a Tier-4 player at equal risk.`),
    H('Use'), P('Only zero-marginal-cost in-game currency. At a 10% save rate, a $0.05 offer pays off only above p = 0.45, the riskiest ~5%.'),
    H('Unknown'), P('Save rate s. Run a randomised holdout (offer vs none) on the top deciles first.', true),
  ], { fs: 12 });
  source(s, 'ΔV is correlational (lapsers are lower-value players anyway), so it overstates the causal gain. Treat thresholds as a floor. py/40_churn.py');
}

{ // 7. Ads + data trust
  const s = content('Ad caps aren’t limiting views, and the ad log has gaps to fix before anyone trusts it', 'Readout');
  const dd = D.p1d_daily;
  const lab = dd.d.map((d) => { const t = new Date(d); return t.toLocaleString('en-GB', { day: 'numeric', month: 'short' }); });
  s.addChart(pres.charts.LINE, [{ name: 'Completed rewarded ads per active player', labels: lab, values: dd.per_dau }],
    Object.assign({}, axis, { x: 0.4, y: 1.2, w: 5.8, h: 2.6, chartColors: [HEX.blue], lineSize: 2, lineDataSymbol: 'none',
      valAxisLabelFormatCode: '0.0', valAxisMinVal: 0, showLegend: false, catAxisLabelFrequency: 14,
      showTitle: true, title: 'Completed rewarded ads per active player, by day', objectName: nm('chart_ads') }));
  text(s, [
    { text: '5–6 March: zero ad rows ', options: { bold: true, color: C.accent2 } },
    { text: 'while DAU was normal. That’s a logging outage, not a behaviour change; those two days are excluded from ad metrics and churn features.' },
  ], { x: 0.5, y: 3.9, w: 5.6, h: 0.6, fontSize: 11.5 });
  text(s, [
    { text: 'Timestamps are +8h ', options: { bold: true, color: C.accent2 } },
    { text: 'against every other table. Fixed; without the fix, half of ad events fall on the wrong day.' },
  ], { x: 0.5, y: 4.5, w: 5.6, h: 0.6, fontSize: 11.5 });
  takeaway(s, [
    H('Cap'), P(`${pct(cap5.pct_hit_cap / 100)} of ad-watching days hit a cap of 5; ${pct(cap8.pct_hit_cap / 100, 2)} hit 8.`),
    H('Natural experiment'), P(`About 25% of player-days get cap 8 at random. They average ${cap8.avg_ad_interactions.toFixed(3)} ad interactions vs ${cap5.avg_ad_interactions.toFixed(3)} on cap 5, so raising the cap adds nothing.`),
    H('Tell the team'), P('Ad volume is limited by demand, not the cap. Placement and reward value are the levers. Ask the ad network to fix the timestamp zone and backfill 5–6 March.', true),
  ], { fs: 12 });
  source(s, 'Cap hit = max(ad_daily_count) ≥ ad_daily_cap per player-day; the count includes started and abandoned ads. sql/10_part1.sql (p1d_*)');
}

{ // 8. Recommendations & uncertainty
  const s = content('What I recommend, and what I’m still unsure about', 'Readout');
  const cols = [
    ['Do', [
      'Report ARPDAU at fixed tier mix next to total revenue. Stop reading blended ARPDAU as health.',
      'Get cost per install by tier × channel before scaling Tier-4 paid video further.',
      'Buy installs on cost per tier, not channel. No channel shows better player quality.',
      'Pilot churn offers with in-game currency on the top 10–12% risk, with a holdout.',
    ]],
    ['Uncertain', [
      'Whether Tier-4 video is profitable: no cost data in this extract.',
      'Save rate of an offer: needs an experiment, not more modelling.',
      'Lifetime value: only 120 days of data, so the 28/30-day values are floors.',
      'Why 41% of sale-day buyers have no session row (likely a logging gap).',
    ]],
    ['Next', [
      'Ad network: correct timestamp zone; backfill 5–6 March.',
      'Engineering: fix purchase/session logging on sale days.',
      'Re-check the ARPDAU decomposition monthly as the mix settles.',
      'Re-run the channel test with 2× the sample to resolve the 8% paid_social gap.',
    ]],
  ];
  cols.forEach(([h, items], i) => {
    const x = 0.5 + i * 3.05;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.3, w: 2.85, h: 3.8, rectRadius: 0.08, fill: { color: i === 0 ? 'DCEBFB' : C.background2 }, line: { type: 'none' }, objectName: nm('col') });
    s.addText([H(h), ...items.map((t, j) => B(t, j === items.length - 1))], { isTextBox: true, x: x + 0.15, y: 1.45, w: 2.55, h: 3.55, fontFace: 'Calibri', fontSize: 13, color: C.text1, valign: 'top', margin: 0, paraSpaceAfter: 8, objectName: nm('coltext') });
  });
}

// =====================================================================
// APPENDIX
// =====================================================================
pres.addSection({ title: 'Appendix' });
{ const s = pres.addSlide({ masterName: 'DIVIDER', sectionTitle: 'Appendix' });
  s.addText('Appendix', { placeholder: 'title' });
  s.addText('Deliverables 1–4 in depth: data quality, SQL outputs, deep dive, channels, churn model, dead ends. All numbers regenerate from the code in the zip (see README).', { placeholder: 'body' }); }

{ // A1 data quality
  const s = content('Data-quality issues: what I found and how I handled each', 'Appendix');
  table(s, [
    ['Issue', 'Evidence', 'Handling', 'What it would have broken'],
    ['ad_view timestamps +8h', 'Hours run 14:00–07:59; only 49% of ads land on an active day (100% after −8h); a phantom 1 May appears', 'Shift −8h before deriving dates', 'Daily ad totals, cap hits per day, churn features'],
    ['Ad logging outage 5–6 Mar', '0 ad rows on both days; DAU normal', 'Flagged; excluded from ad numerators and denominators', 'Fake dip in ad engagement; ad-rate features'],
    ['Sale-day buyers missing from player_day', '2,480 sale purchases (41% of sale purchases, $36k) have no session row; 110 even precede install. Non-sale: 0%', 'Active = player_day ∪ purchasers that day', 'Payer share > 100% of “actives” possible; DAU understated'],
    ['Duplicate purchase receipts', '122 purchase_ids twice: same device/pack, later re-send', 'Keep earliest row (−$1,816 gross)', 'Revenue +0.8%; fake same-day repeat purchases'],
    ['Refunds as negative rows', '228 rows, −$3,250', 'Gross excludes; net and player-level values include', 'Concentration and LTV inflated'],
    ['Pre-window installs (16k)', 'Installs back to May 2025; first_purchase_date truncated at 1 Jan', 'Excluded from install-relative metrics; kept in daily totals', 'Fake “first purchases” in January; retention cohorts with no early days'],
    ['original_device_id links', '3,211 links; 94% cross-country; both devices keep playing (more overlap than chance)', 'Not merged; device = player', 'Merging would invent cross-country players'],
    ['currency_spend outliers', '~230 values 100–10,000× the 99.9th pct (e.g. 75.8M GRIND)', 'Flagged; excluded from features', 'Spend features dominated by corrupt rows'],
  ], { x: 0.4, y: 1.3, w: 9.2, colW: [1.75, 3.3, 2.15, 2.0], fontSize: 9.5 });
}

{ // A2 1a daily health
  const s = content('1(a) Daily health: iOS earns twice as much per player; Android carries the volume', 'Appendix');
  const W = D.p1a_weekly; const lab = W.ALL.wk.map((d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short' }));
  s.addChart(pres.charts.LINE, [
    { name: 'iOS', labels: lab, values: W.iOS.arpdau }, { name: 'Android', labels: lab, values: W.Android.arpdau }, { name: 'All', labels: lab, values: W.ALL.arpdau },
  ], Object.assign({}, axis, { x: 0.4, y: 1.2, w: 5.4, h: 3.0, chartColors: [HEX.blue, HEX.orange, HEX.grey], lineSize: 2, lineDataSymbol: 'none',
    valAxisLabelFormatCode: '$0.00', valAxisMinVal: 0, showLegend: true, legendPos: 't', catAxisLabelRotate: -45,
    showTitle: true, title: 'Weekly ARPDAU (gross $ per active player-day), week starting', objectName: nm('chart_arpdau_platform') }));
  const S = D.p1a_summary;
  table(s, [['Platform', 'Avg DAU', 'Gross rev', 'Refunds', 'ARPDAU', 'Payer % / day'],
    ...S.map((r) => [r.platform, r.avg_dau.toLocaleString(), '$' + Math.round(r.total_gross).toLocaleString(), '−$' + Math.abs(Math.round(r.total_refunds)).toLocaleString(), usd(r.pooled_arpdau, 3), r.avg_payer_pct.toFixed(2) + '%'])],
  { x: 0.4, y: 4.3, w: 5.4, colW: [0.9, 0.8, 1.0, 0.85, 0.85, 1.0], fontSize: 9.5 });
  const sn = D.p1a_sanity;
  text(s, [
    H('Definitions'), B('Active: player_day row, or a real-money purchase that day.'), B('Gross revenue: positive rows after de-duplication; refunds shown separately.'),
    B('ARPDAU and payer share use the same platform’s actives as the denominator.'),
    H('Sanity checks (pass)'), B(`Platform rows sum to ALL ($${Math.round(sn.rev_all).toLocaleString()}); matches the purchase table.`),
    B(`Without de-duplication: $${Math.round(sn.rev_if_not_deduped).toLocaleString()}. With player_day only: ${sn.dau_if_player_day_only.toLocaleString()} vs ${sn.dau_all.toLocaleString()} active days.`),
    B('Daily series spikes on 8 two-day sales (every ~15 days): pool weeks, not days.', true),
  ], { x: 6.05, y: 1.25, w: 3.5, h: 3.9, fontSize: 10.5, paraSpaceAfter: 3 });
  source(s, 'Full daily table (120 days × platform): out/p1a_daily_health.csv. Query p1a_daily_health in sql/10_part1.sql');
}

{ // A3 1b retention
  const s = content('1(b) Retention is flat across cohorts: about 48% D1, 26% D7, 14% D30', 'Appendix');
  const R = D.p1b; const f = (v) => (v === null || v === undefined ? { text: '', options: { fill: { color: 'F1F3F6' } } } : (v.toFixed(1) + '%'));
  table(s, [['Install week', 'Installs', 'D1', 'D7', 'D14', 'D30'],
    ...R.map((r) => [r.install_week + (r.install_week === '2025-12-29' ? ' (Jan 1–4)' : ''), r.installs.toLocaleString(), f(r.d1_pct), f(r.d7_pct), f(r.d14_pct), f(r.d30_pct)])],
  { x: 0.4, y: 1.3, w: 5.3, colW: [1.6, 0.8, 0.7, 0.7, 0.75, 0.75], fontSize: 8.5, rowH: 0.195 });
  text(s, [
    H('Rule for recent cohorts'), P('A cell is filled only when every player in the cohort has reached day N by 30 April (cohort’s last install + N ≤ 30 Apr). A partly mature cohort would count unobservable players as churned, or quietly change who is in the cohort.'),
    H('Definitions'), B('Day-N retained = active on exactly install_date + N.'), B('In-window installs only; pre-2026 installs have no observable day 1.'),
    H('Read-across'), P('Tier 4 retains like Tiers 1–3 (out/p1b_retention_by_tier.csv). The Tier-4 surge cut revenue per player, not engagement. Only 65% of installs are active on day 0, so D1 and D7 are “on that exact day”, not “still around”.', true),
  ], { x: 6.0, y: 1.2, w: 3.55, h: 3.95, fontSize: 10.5, paraSpaceAfter: 3 });
  source(s, 'Query p1b_retention in sql/10_part1.sql');
}

{ // A4 1c spender behaviour
  const s = content('1(c) Spender behaviour: revenue is concentrated and first purchases come slowly', 'Appendix');
  const pay = D.p1c_conc.find((r) => r.population === 'payers'), all = D.p1c_conc.find((r) => r.population === 'everyone');
  table(s, [['Share of net revenue from…', 'Top 1%', 'Top 10%', 'Top 50%'],
    [`Payers only (n=${pay.population_size.toLocaleString()})`, pay.top1_pct + '%', pay.top10_pct + '%', pay.top50_pct + '%'],
    [`Everyone (n=${all.population_size.toLocaleString()})`, all.top1_pct + '%', all.top10_pct + '%', all.top50_pct + '%']],
  { x: 0.4, y: 1.3, w: 4.6, colW: [2.2, 0.8, 0.8, 0.8], fontSize: 10 });
  const T = D.p1c_ttfp.filter((r) => !r.bucket.startsWith('z'));
  s.addChart(pres.charts.BAR, [{ name: 'Share of cohort', labels: T.map((r) => r.bucket.slice(3)), values: T.map((r) => r.pct_of_cohort / 100) }],
    Object.assign({}, axis, { x: 0.3, y: 2.25, w: 4.8, h: 2.9, barDir: 'col', chartColors: [HEX.blue], showValue: true, dataLabelPosition: 'outEnd',
      dataLabelFormatCode: '0.0%', valAxisLabelFormatCode: '0%', showLegend: false, valAxisMinVal: 0,
      showTitle: true, title: 'Time to first purchase (Jan 1 – Mar 1 installs, 60-day window)', objectName: nm('chart_ttfp') }));
  const q = D.p1c_ttfp_q, g = D.p1c_gap;
  text(s, [
    H('Concentration'), P('Payers only answers “how dependent are we on whales?”; everyone answers “how few players carry the business?” (1% of all players = 40% of revenue). Both rank on net revenue.'),
    H('Time to first purchase'), P(`${(100 - D.p1c_ttfp.find((r) => r.bucket.startsWith('z')).pct_of_cohort).toFixed(1)}% convert within 60 days. Median ${q.median} days, IQR ${q.p25}–${q.p75}; only 1.4% buy on day 0. Restricting to 60-day-mature cohorts makes “never” comparable.`),
    H('Repeat gap'), P(`${g.repeat_buyers.toLocaleString()} repeat buyers, ${g.gaps.toLocaleString()} gaps. Median ${g.median.toFixed(1)} days (p25 ${g.p25.toFixed(1)}, p75 ${g.p75.toFixed(1)}). ${g.pct_within_1d}% within 24h; LAG() over de-duplicated receipts.`, true),
  ], { x: 5.3, y: 1.2, w: 4.25, h: 3.95, fontSize: 10.5, paraSpaceAfter: 3 });
  source(s, 'Queries p1c_* in sql/10_part1.sql');
}

{ // A5 1d ads
  const s = content('1(d) Rewarded ads: the cap almost never binds', 'Appendix');
  table(s, [['Daily cap', 'Ad-watching player-days', 'Hit cap', '% hit cap', 'Avg interactions', 'Avg completed', '% reaching 5'],
    ...D.p1d_cap.map((r) => [r.cap, r.ad_player_days.toLocaleString(), r.hit_cap.toLocaleString(), r.pct_hit_cap + '%', r.avg_ad_interactions.toFixed(3), r.avg_completed.toFixed(3), r.pct_reaching_5 + '%'])],
  { x: 0.4, y: 1.3, w: 9.2, colW: [0.9, 1.9, 1.0, 1.1, 1.5, 1.4, 1.4], fontSize: 10.5 });
  text(s, [
    H('Method'), B('Player-day = device × local date after the −8h fix. ad_daily_count equals the row count in 100% of player-days, so started and abandoned ads count toward the cap.'),
    B('Cap is fixed within a player-day; 25% of player-days get 8 regardless of tier or platform, so it is effectively randomised.'),
    H('Product read'), P('If the cap mattered, cap-8 days would show more interactions and fewer stopping at exactly 5. They show neither: 1.27% reach 5 under both caps. Demand, not the cap, limits views. Raising the cap won’t add impressions; better placements or rewards might, but the effect on IAP needs a test because ads hand out premium currency.'),
    H('Anomalies in the daily series'), B('5–6 Mar outage (zero rows). Unshifted timestamps smear it over 3 days and create a phantom 1 May (out/p1d_daily_ads_raw_ts.csv).'),
    B('~255 ads share a 23:59:56 timestamp (end-of-day clamping); kept as distinct events.', true),
  ], { x: 0.5, y: 2.15, w: 9.0, h: 3.0, fontSize: 11.5, paraSpaceAfter: 4 });
  source(s, 'Queries p1d_cap_hits, p1d_daily_ads in sql/10_part1.sql');
}

{ // A6 2a detail
  const s = content('2(a) Deep dive: decomposition and what else I checked', 'Appendix');
  const w = D.p2_weekly; const lab = w.wk.map((d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short' }));
  s.addChart(pres.charts.LINE, [
    { name: 'Blended ARPDAU', labels: lab, values: w.arpdau }, { name: 'At January tier mix', labels: lab, values: w.arpdau_fixed_jan_tier_mix },
  ], Object.assign({}, axis, { x: 0.4, y: 1.2, w: 5.0, h: 2.7, chartColors: [HEX.grey, HEX.blue], lineSize: 2, lineDataSymbol: 'none',
    valAxisLabelFormatCode: '$0.00', valAxisMinVal: 0, showLegend: true, legendPos: 't', catAxisLabelRotate: -45,
    showTitle: true, title: 'Weekly ARPDAU; the gap opens as Tier-4 installs ramp', objectName: nm('chart_fixedmix') }));
  table(s, [['Segmentation', 'Mix effect', 'Rate effect', 'Total'],
    ...D.p2_dec.slice(0, 3).map((r) => [r.segments.replace('ten', 'tenure'), usd(r.mix_effect, 3), (r.rate_effect >= 0 ? '+' : '') + usd(r.rate_effect, 3), usd(r.total, 3)])],
  { x: 0.4, y: 4.0, w: 5.0, colW: [1.7, 1.1, 1.1, 1.1], fontSize: 10 });
  const pv = D.p2_ch.find((r) => r['ch'] === 'paid_video') || D.p2_ch[2];
  text(s, [
    H('Method'), P('Shift-share: ΔARPDAU = Σ Δmix × rate₀ (mix) + Σ mix₁ × Δrate (rate). Tier level only, as the brief advises: countries are too thin.'),
    H('Checked and ruled out'), B('Pricing/packs: unchanged price points and grants all window.'), B('Platform: within-tier platform mix explains nothing extra.'),
    B('Sales: both 30-day windows contain exactly 2 sale events.'),
    H('Second effect'), P('Tenure: new players earn less per day (median first purchase on day 16). The surge also made the base younger; some of this unwinds as cohorts age.'),
    H('Caveat'), P('Mix + rate > 100% of the drop because within-tier rates rose. Rates are noisy week to week (sale timing), so I quote 30-day pools.', true),
  ], { x: 5.65, y: 1.2, w: 3.9, h: 3.95, fontSize: 10.5, paraSpaceAfter: 3 });
  source(s, 'py/20_arpdau.py → out/p2_*.csv');
}

{ // A7 channels detail
  const s = content('3 · Channel comparison: every metric, both ways, with 95% CIs', 'Appendix');
  const lbl = { d7: 'D7 retention', days14: 'Active days in first 14', rev30: 'Revenue, first 30 days', payer30: 'Payer by day 30' };
  const f = (m, v) => (m === 'rev30' ? usd(v) : m === 'days14' ? sgn(v, 2) : sgn(100 * v) + ' pp');
  const rows = D.p3.map((r) => [lbl[r.metric], r.channel, `${f(r.metric, r.naive_diff)} [${f(r.metric, r.naive_lo)}, ${f(r.metric, r.naive_hi)}]`,
    `${f(r.metric, r.adj_diff)} [${f(r.metric, r.adj_lo)}, ${f(r.metric, r.adj_hi)}]`, r.ols_p < 0.001 ? '<0.001' : r.ols_p.toFixed(3)]);
  table(s, [['Metric', 'vs organic', 'Naive diff [95% CI]', 'Adjusted diff [95% CI]', 'OLS p'], ...rows],
    { x: 0.4, y: 1.3, w: 9.2, colW: [1.9, 1.1, 2.55, 2.55, 1.1], fontSize: 9.5 });
  text(s, [
    H('Definitions'), P('Engagement: D7 retention; distinct active days in [install, install+13]. Revenue: gross $ in [install, install+30]; payer by day 30. Each metric uses only cohorts old enough to observe it.'),
    H('What would make a difference “real”'), P('(1) It survives same-mix comparison and install-week controls (done). (2) It replicates in a later cohort. (3) Attribution is clean: “organic” is the fallback when a paid touch can’t be matched (e.g. iOS opt-outs), which blurs channels and biases gaps toward zero. (4) Ideally a geo holdout on spend. Day-0 activity is identical across channels (65%), so install-date recording isn’t driving the engagement gap.', true),
  ], { x: 0.5, y: 3.35, w: 9.0, h: 1.8, fontSize: 10.5, paraSpaceAfter: 3 });
  source(s, 'Adjusted = standardised to pooled tier × platform mix. Bootstrap 2,000 resamples; OLS with HC1 SEs + install-week FE. py/30_channels.py');
}

{ // A8 churn setup
  const s = content('4 · Churn model: setup, features and what drives risk', 'Appendix');
  const top = D.p4_coef.slice().sort((a, b) => Math.abs(b.coef_std) - Math.abs(a.coef_std)).slice(0, 8).reverse();
  s.addChart(pres.charts.BAR, [{ name: 'Standardised coefficient', labels: top.map((r) => r.feature), values: top.map((r) => r.coef_std) }],
    Object.assign({}, axis, { x: 5.3, y: 1.2, w: 4.3, h: 3.9, barDir: 'bar', chartColors: [HEX.blue], showLegend: false, catAxisLabelPos: 'low',
      showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '+0.00;−0.00', valAxisLabelFormatCode: '0.0',
      showTitle: true, title: 'Top 8 logistic coefficients (+ = more lapse risk)', objectName: nm('chart_coef') }));
  text(s, [
    H('Churn definition'), P('No activity in (T, T+14]. Players play intermittently and drift away slowly: even after a 30-day absence, 71% of absences end in a return (out/p4_return_curve.csv). No “gone for good” elbow exists, so I used the business horizon and measured how many lapsers return (64%).'),
    H('Population at T'), P('Active ≥1 day in [T−6, T], installed ≤ T. Nobody excluded: players under 30 days old are nearly half the actives, so they stay in with tenure as a feature and get separate results.'),
    H('Split'), P('Out-of-time. 12 training snapshots (15 Jan–2 Apr; labels end ≤ 16 Apr), test 16 Apr. Rolling-origin check on 6 dates.'),
    H('Features (≤ T only, 14-day lookback)'), P('Recency, active days 7/14, sessions, playtime and its trend, level and level gain, tenure, payer and spend, ads per active day (outage-corrected), currency events, tier/platform/channel.', true),
  ], { x: 0.5, y: 1.2, w: 4.6, h: 3.95, fontSize: 10, paraSpaceAfter: 3 });
  source(s, 'Level and tenure are correlated; their coefficients offset each other, so read them together. py/40_churn.py');
}

{ // A9 churn results
  const s = content('4 · Churn model: where it works, where it doesn’t, and the threshold table', 'Appendix');
  table(s, [['Segment (test)', 'n', 'Lapse rate', 'Predicted', 'AUC'],
    ...D.p4_seg.map((r) => [r.seg, r.n.toLocaleString(), pct(r.churn_rate), pct(r.mean_pred), r.auc.toFixed(2)])],
  { x: 0.4, y: 1.3, w: 4.5, colW: [1.7, 0.7, 0.75, 0.7, 0.65], fontSize: 9.5 });
  table(s, [['Threshold p', 'Targeted', 'Precision', 'Recall', 'Wasted offers'],
    ...D.p4_thr.map((r) => [r.threshold.toFixed(1), `${r.targeted.toLocaleString()} (${pct(r.share_targeted, 0)})`, pct(r.precision), pct(r.recall), r.wasted_offers.toLocaleString()])],
  { x: 5.1, y: 1.3, w: 4.5, colW: [0.8, 1.15, 0.8, 0.75, 1.0], fontSize: 9.5 });
  const m = D.p4_metrics;
  text(s, [
    H('Metrics and what they don’t tell you'),
    P(`ROC AUC ${met.roc_auc.toFixed(3)} (ranking quality, ignores cost). PR AUC ${met.pr_auc.toFixed(3)} vs ${met.base_rate.toFixed(3)} base (better for a minority class). Brier ${met.brier.toFixed(3)}; deciles calibrated within ~2 pp, so p can enter the cost formula directly. Train AUC ${m.find((r) => r.model === 'logit_full_train').roc_auc.toFixed(3)}: no overfitting.`),
    P(`None of these measure what live-ops needs, which is uplift. A lapser the model finds may be one an offer can’t move, and 64% return anyway.`, true),
  ], { x: 5.1, y: 2.85, w: 4.45, h: 2.3, fontSize: 10.5, paraSpaceAfter: 4 });
  source(s, 'out/p4_metrics.csv, p4_segments.csv, p4_thresholds.csv, p4_rolling.csv');
}

{ // A10 dead ends + next week
  const s = content('Dead ends, judgement calls, and what I’d do with another week', 'Appendix');
  const cols = [
    ['Dead ends', [
      'Merging original_device_id links: they look random (6% same country), so I reverted.',
      'Counting churn as “never returns”: no elbow in the return curve, and too few observable cases.',
      'Country-level ARPDAU trends: too few transactions, noisy; moved to tier level.',
      'Per-day ARPDAU comparisons: dominated by 2-day sale spikes; switched to 30-day pools.',
    ]],
    ['Judgement calls', [
      'Purchasers count as active (+2,429 player-days).',
      'Gross revenue for daily KPIs; net for player value.',
      'Strict censoring in retention and conversion, not partial cells.',
      'Logistic regression only: interpretable and calibrated. Going from 4 recency/frequency features to the full set moved AUC only 0.72 → 0.75, so a black box is unlikely to add much.',
    ]],
    ['Another week', [
      '4b: 90-day value from week-1 behaviour; only Jan cohorts are labelable, and they’re mostly Tier 1–3, so it needs tier reweighting.',
      'Sales question (2b): pre-sale purchase dips suggest pull-forward; design a staggered-sale test.',
      'Survival model for churn (time-to-lapse) instead of a fixed 14-day label.',
      'Uplift test design and power calculation for offers.',
    ]],
  ];
  cols.forEach(([h, items], i) => {
    const x = 0.5 + i * 3.05;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.3, w: 2.85, h: 3.8, rectRadius: 0.08, fill: { color: C.background2 }, line: { type: 'none' }, objectName: nm('col') });
    s.addText([H(h), ...items.map((t, j) => B(t, j === items.length - 1))], { isTextBox: true, x: x + 0.15, y: 1.45, w: 2.55, h: 3.55, fontFace: 'Calibri', fontSize: 11, color: C.text1, valign: 'top', margin: 0, paraSpaceAfter: 5, objectName: nm('coltext') });
  });
}

(async () => {
  const out = path.join(__dirname, 'Endsem_Analytics_Readout.pptx');
  await pres.writeFile({ fileName: out });
  await applyTheme(out, THEME);
  console.log('wrote', out);
})();
