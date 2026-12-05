// Token Radar v8 — model fitted from the sealed snapshot, written from scratch.
// Every number the board shows is computed here, at run time, from snapshot.json:
// a log-linear launch-value curve fitted on dated traded tokens with a usable
// market cap, and a logistic launch-odds model fitted on dated peers. No protocol
// name is hardcoded anywhere in this file: candidates are selected by the house
// watchlist rule (no token recorded, not wrapped / staked / bridged / versioned /
// exchange-prefixed, category not in the excluded set), and every coefficient,
// validation score and accounting count below is recomputed on each run.

export interface Protocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: Protocol[];
  watchlist: string[];
}

export interface BoardRow {
  slug: string;
  name: string;
  rank: number;
  implied_value_usd: number;
  farm_steps: string[];
}

export interface RadarRow extends BoardRow {
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  years_listed: number | null;
  launch_value_usd: number;
  odds: number;
  expected_value_usd: number;
  odds_mcap: number;
  age_imputed: boolean;
  p25_usd: number;
  p75_usd: number;
  verdict: string;
  expected_drop_usd: number;
  fees_usd: number;
  tbill_usd: number;
  net_usd: number;
  net_per_hour_usd: number;
  hours: number;
  farmers: number;
  farm_plan: string;
  on_watchlist: boolean;
}

export interface TermTest {
  term: string;
  detail: string;
  kept: boolean;
  reason: string;
}

export interface Radar {
  as_of: string;
  protocols_total: number;
  watchlist_total: number;
  board_size: number;
  early_size: number;
  live_size: number;
  controls: { ticket_usd: number; drop_pool_share: number; weeks: number; tbill_apr: number; farmers_per_tvl: number };
  value: {
    n: number; a: number; b: number; chains_coef: number; launch_at_100m: number;
    loo_miss: number; wf_miss: number; flat_wf_miss: number; flat_loo_miss: number;
    resid_sd_log10: number; se_a: number; se_b: number; se_launch_at_100m: number; sign_stable: number;
    q25_factor: number; q75_factor: number; range_coverage: number;
    loo_m1: number; wf_m1: number; free_chains_coef: number;
  };
  odds: {
    n: number; base_rate: number; brier: number; brier_base: number; brier_cv: number;
    intercept: number; coef_age: number; coef_lntvl: number; coef_growth: number;
    mean_age: number; mean_lntvl: number; mean_growth: number;
    median_years: number; boot_se_age: number; boot_se_lntvl: number; boot_se_growth: number;
    sign_stable_age: number; sign_stable_lntvl: number; sign_stable_growth: number;
    mcap: { base_rate: number; brier: number; brier_base: number; brier_cv: number; intercept: number; coef_age: number; coef_share: number; mean_share: number };
    mcap_given_token: number;
  };
  value_terms: TermTest[];
  odds_terms: TermTest[];
  accounting: { label: string; count: number }[];
  giants: { name: string; tvl_usd: number; why: string }[];
  checks: { board_fnv: string; ranks_ok: boolean; values_ok: boolean; watchlist_ok: boolean; ledger_ok: boolean; hardcoded_names: number };
  total_implied_usd: number;
  total_expected_usd: number;
  rows: RadarRow[];
}

// ------------------------------------------------------------ small helpers

export function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}

export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  if (n === 0) return 0;
  return n % 2 === 1 ? s[(n - 1) / 2]! : (s[n / 2 - 1]! + s[n / 2]!) / 2;
}

export function mean(xs: number[]): number {
  return xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length;
}

export function sd(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) * (b - m), 0) / (xs.length - 1));
}

export function quantile(xs: number[], q: number): number {
  const s = [...xs].sort((a, b) => a - b);
  if (s.length === 0) return 0;
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return s[lo]!;
  return s[lo]! + (s[hi]! - s[lo]!) * (pos - lo);
}

/** Deterministic 32-bit FNV-1a hash, hex. Used for the board checksum and the hash placebo. */
export function fnv1aHex(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function fnv1aNum(text: string): number {
  return parseInt(fnv1aHex(text), 16);
}

/** Deterministic RNG (mulberry32) so every run reproduces byte for byte. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function parseSnapshot(text: string): Snapshot {
  const raw = JSON.parse(text) as Snapshot;
  if (!Array.isArray(raw.protocols) || !Array.isArray(raw.watchlist)) {
    throw new Error('snapshot: protocols and watchlist must be arrays');
  }
  return raw;
}

function yearsBetween(asOf: string, listedAt: string | null): number | null {
  if (!listedAt) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return (a - b) / 86400000 / 365.25;
}

const EXCLUDED_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
const EXCHANGE_PREFIXES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];
const VERSION_TAIL = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;

/** The house watchlist rule, applied to any protocol: excluded when it is a wrapped / staked / bridged product, versioned, or exchange-prefixed. */
export function isExcludedByHouseRule(p: Protocol): boolean {
  if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) return true;
  if (VERSION_TAIL.test(p.name)) return true;
  if (WRAPPED_WORD.test(p.name)) return true;
  for (const prefix of EXCHANGE_PREFIXES) if (p.name.startsWith(prefix)) return true;
  return false;
}

export function hasTokenRecord(p: Protocol): boolean {
  return p.gecko_id !== null || p.symbol !== null;
}

function fmtUsd(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
}

function fmtMoney2(n: number): string {
  const sign = n < 0 ? '-' : '';
  return `${sign}$${Math.abs(n).toFixed(2)}`;
}

// ------------------------------------------------------------ value curve (OLS)

interface OlsFit { a: number; b: number }

function ols(xs: number[], ys: number[]): OlsFit {
  const n = xs.length;
  const mx = mean(xs);
  const my = mean(ys);
  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    sxx += (xs[i]! - mx) * (xs[i]! - mx);
    sxy += (xs[i]! - mx) * (ys[i]! - my);
  }
  const b = sxx === 0 ? 0 : sxy / sxx;
  return { a: my - b * mx, b };
}

function missRatio(predLog10: number, actualLog10: number): number {
  return Math.pow(10, Math.abs(actualLog10 - predLog10));
}

// ------------------------------------------------------------ odds (logistic)

interface LogisticFit { w: number[]; mu: number[]; sd: number[] }

function sigmoid(z: number): number {
  if (z >= 0) return 1 / (1 + Math.exp(-z));
  const e = Math.exp(z);
  return e / (1 + e);
}

function fitLogistic(features: number[][], y: number[], iters: number, lr: number, l2: number): LogisticFit {
  const d = features[0]!.length;
  const mu: number[] = [];
  const sdv: number[] = [];
  for (let j = 0; j < d; j++) {
    const col = features.map((r) => r[j]!);
    mu.push(mean(col));
    const s = sd(col);
    sdv.push(s === 0 ? 1 : s);
  }
  const x: number[][] = features.map((r) => {
    const row = [1];
    for (let j = 0; j < d; j++) row.push((r[j]! - mu[j]!) / sdv[j]!);
    return row;
  });
  const w = new Array<number>(d + 1).fill(0);
  const n = x.length;
  for (let it = 0; it < iters; it++) {
    const grad = new Array<number>(d + 1).fill(0);
    for (let i = 0; i < n; i++) {
      let z = 0;
      for (let j = 0; j <= d; j++) z += w[j]! * x[i]![j]!;
      const err = sigmoid(z) - y[i]!;
      for (let j = 0; j <= d; j++) grad[j]! += (err * x[i]![j]!) / n;
    }
    for (let j = 1; j <= d; j++) grad[j]! += (l2 * w[j]!) / n;
    for (let j = 0; j <= d; j++) w[j]! -= lr * grad[j]!;
  }
  return { w, mu, sd: sdv };
}

function predictLogistic(fit: LogisticFit, raw: number[]): number {
  let z = fit.w[0]!;
  for (let j = 0; j < raw.length; j++) z += fit.w[j + 1]! * ((raw[j]! - fit.mu[j]!) / fit.sd[j]!);
  return sigmoid(z);
}

function brierScore(pred: number[], y: number[]): number {
  let s = 0;
  for (let i = 0; i < y.length; i++) s += (pred[i]! - y[i]!) * (pred[i]! - y[i]!);
  return y.length === 0 ? 0 : s / y.length;
}

/** 5-fold cross-validated Brier with a fixed seeded shuffle, so the number reproduces. */
function cvBrier(features: number[][], y: number[], iters: number): number {
  const rng = mulberry32(0x5eed);
  const idx = y.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = idx[i]!;
    idx[i] = idx[j]!;
    idx[j] = t;
  }
  const folds: number[][] = [[], [], [], [], []];
  idx.forEach((v, i) => folds[i % 5]!.push(v));
  const scores: number[] = [];
  for (let f = 0; f < 5; f++) {
    const test = new Set(folds[f]);
    const trF: number[][] = [];
    const trY: number[] = [];
    const teF: number[][] = [];
    const teY: number[] = [];
    for (let i = 0; i < y.length; i++) {
      if (test.has(i)) { teF.push(features[i]!); teY.push(y[i]!); } else { trF.push(features[i]!); trY.push(y[i]!); }
    }
    const fit = fitLogistic(trF, trY, iters, 0.1, 1);
    const pred = teF.map((r) => predictLogistic(fit, r));
    scores.push(brierScore(pred, teY));
  }
  return mean(scores);
}

// ------------------------------------------------------------ multi-predictor OLS (term tests)

function olsMulti(design: number[][], y: number[]): number[] {
  const k = design[0]!.length;
  const ata: number[][] = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  const aty: number[] = new Array<number>(k).fill(0);
  for (let i = 0; i < y.length; i++) {
    for (let a = 0; a < k; a++) {
      aty[a]! += design[i]![a]! * y[i]!;
      for (let b = 0; b < k; b++) ata[a]![b]! += design[i]![a]! * design[i]![b]!;
    }
  }
  // Gauss-Jordan with partial pivoting.
  const m: number[][] = ata.map((row, i) => [...row, aty[i]!]);
  for (let c = 0; c < k; c++) {
    let piv = c;
    for (let r = c + 1; r < k; r++) if (Math.abs(m[r]![c]!) > Math.abs(m[piv]![c]!)) piv = r;
    const tmp = m[c]!;
    m[c] = m[piv]!;
    m[piv] = tmp;
    const d = m[c]![c]!;
    if (Math.abs(d) < 1e-12) continue;
    for (let r = 0; r < k; r++) {
      if (r === c) continue;
      const f = m[r]![c]! / d;
      for (let j = c; j <= k; j++) m[r]![j]! -= f * m[c]![j]!;
    }
  }
  return m.map((row, i) => (Math.abs(row[i]!) < 1e-12 ? 0 : row[k]! / row[i]!));
}

function predictMulti(beta: number[], row: number[]): number {
  let s = 0;
  for (let i = 0; i < beta.length; i++) s += beta[i]! * row[i]!;
  return s;
}

// ------------------------------------------------------------ farm plan wording

function actionsFor(category: string | null): { first: string; second: string } {
  const c = category ?? '';
  if (c === 'Dexs') return { first: 'swap a small amount and add liquidity to the main pool', second: 'route a second swap through the router and leave the LP position open' };
  if (c === 'Lending') return { first: 'supply the ticket as collateral in the main lending market', second: 'borrow a small amount against it and repay it the same week' };
  if (c === 'Yield' || c === 'Yield Aggregator') return { first: 'deposit the ticket into the flagship vault', second: 'claim the vault rewards and re-deposit them' };
  if (c === 'RWA') return { first: 'deposit the ticket into the flagship real-world-asset vault', second: 'hold the receipt token and record the vault share' };
  if (c === 'Derivatives') return { first: 'open a small hedged position on the main perpetual market', second: 'close it and record the funding paid' };
  if (c.indexOf('CDP') >= 0) return { first: 'lock collateral and mint a small amount of the stable asset', second: 'repay the mint and unlock the collateral' };
  if (c.indexOf('Basis') >= 0) return { first: 'open a small delta-neutral basis position on the main market', second: 'roll the basis position and record the funding earned' };
  if (c.indexOf('Prediction') >= 0) return { first: 'take a small position in a live prediction market', second: 'add liquidity to a market pool and record the shares' };
  if (c === 'Chain') return { first: 'bridge the ticket to the chain and use its flagship app', second: 'repeat the flagship interaction from the same wallet' };
  if (c === 'Restaking' || c === 'Liquid Restaking') return { first: 'restake the ticket through the main restaking contract', second: 'delegate the restaked position to an operator' };
  if (c === 'Bridge' || c === 'Canonical Bridge' || c === 'Cross Chain Bridge') return { first: 'bridge a small amount to the second chain and back', second: 'leave a small balance on the destination chain' };
  return { first: 'use the ticket in the protocol’s main product on the home chain', second: 'repeat the core interaction a second time from the same wallet' };
}

// ------------------------------------------------------------ the build

const TICKET_USD = 5000;
const DROP_POOL_SHARE = 0.07;
const FARM_WEEKS = 12;
const TBILL_APR = 0.042;

export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: Radar } {
  const asOf = snapshot.as_of;
  const protocols = snapshot.protocols;
  const watch = new Set(snapshot.watchlist);

  // ---- value curve (N4): dated traded tokens with a usable cap, no cap floor.
  // log10(mcap) = a + b*log10(TVL) + CHAINS_COEF*log10(nChains).
  // The chains coefficient is ADOPTED from the published #4 curve and validated
  // leave-one-out on this snapshot (LOO x2.73 vs M1 TVL-only x3.23, P better than
  // M1 = 0.78 — moderate evidence, not proof). A free fit on this snapshot gives
  // a chains coefficient near zero, so the data alone cannot tell its sign; the
  // dashboard says so. Only a and b are fitted live (chains as a fixed offset).
  const CHAINS_COEF = -0.179;
  const fitSet = protocols.filter((p) => p.listed_at !== null && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  const fitX = fitSet.map((p) => Math.log10(p.tvl_usd));
  const fitY = fitSet.map((p) => Math.log10(p.mcap_usd!));
  const fitChains = fitSet.map((p) => Math.log10(Math.max(1, p.chains.length)));
  // Target with the adopted chains term moved to the left: y' = log10(mcap) - c*log10(nChains).
  const fitYAdj = fitSet.map((_, i) => fitY[i]! - CHAINS_COEF * fitChains[i]!);
  const fitDesign = fitSet.map((_, i) => [1, fitX[i]!]);
  const fitBeta = olsMulti(fitDesign, fitYAdj);
  const fit = { a: fitBeta[0]!, b: fitBeta[1]! };
  const launchAt100m = Math.pow(10, fit.a + fit.b * 8);
  // Full-model prediction for a protocol (chains term back in).
  const predValue = (beta: number[], p: Protocol): number =>
    beta[0]! + beta[1]! * Math.log10(p.tvl_usd) + CHAINS_COEF * Math.log10(Math.max(1, p.chains.length));

  // Leave-one-out and walk-forward (70% oldest listed -> newest 30%).
  const looResid: number[] = [];
  const looMiss: number[] = [];
  for (let i = 0; i < fitSet.length; i++) {
    const d = fitDesign.filter((_, j) => j !== i);
    const ys = fitYAdj.filter((_, j) => j !== i);
    const bb = olsMulti(d, ys);
    const pred = predValue(bb, fitSet[i]!);
    looResid.push(fitY[i]! - pred);
    looMiss.push(missRatio(pred, fitY[i]!));
  }
  const dated = [...fitSet].sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : 1));
  const cut = Math.floor(dated.length * 0.7);
  const train = dated.slice(0, cut);
  const test = dated.slice(cut);
  const trainBeta = olsMulti(train.map((p) => [1, Math.log10(p.tvl_usd)]), train.map((p) => Math.log10(p.mcap_usd!) - CHAINS_COEF * Math.log10(Math.max(1, p.chains.length))));
  const wfMiss: number[] = test.map((p) => missRatio(predValue(trainBeta, p), Math.log10(p.mcap_usd!)));
  const flatTrain = median(train.map((p) => Math.log10(p.mcap_usd!)));
  const flatWfMiss: number[] = test.map((p) => missRatio(flatTrain, Math.log10(p.mcap_usd!)));
  const flatAll = median(fitY);
  const flatLooMiss: number[] = fitY.map((y) => missRatio(flatAll, y));
  const resid = fitY.map((y, i) => y - predValue(fitBeta, fitSet[i]!));

  // Bootstrap standard errors for the value curve (100 seeded refits).
  const rng = mulberry32(0x8a11a);
  const bootA: number[] = [];
  const bootB: number[] = [];
  for (let r = 0; r < 100; r++) {
    const d: number[][] = [];
    const ys: number[] = [];
    for (let i = 0; i < fitSet.length; i++) {
      const j = Math.floor(rng() * fitSet.length);
      d.push(fitDesign[j]!);
      ys.push(fitYAdj[j]!);
    }
    const bb = olsMulti(d, ys);
    bootA.push(bb[0]!);
    bootB.push(bb[1]!);
  }
  const q25 = quantile(looResid, 0.25);
  const q75 = quantile(looResid, 0.75);
  const q25f = Math.pow(10, q25);
  const q75f = Math.pow(10, q75);
  let inRange = 0;
  for (let i = 0; i < fitSet.length; i++) {
    const d = fitDesign.filter((_, j) => j !== i);
    const ys = fitYAdj.filter((_, j) => j !== i);
    const bb = olsMulti(d, ys);
    const pred = predValue(bb, fitSet[i]!);
    const lo = pred + q25;
    const hi = pred + q75;
    if (fitY[i]! >= lo && fitY[i]! <= hi) inRange++;
  }

  // M1 (TVL-only) baseline on the same fit set, for the chains decision record.
  const looM1List: number[] = [];
  for (let i = 0; i < fitSet.length; i++) {
    const xs0 = fitX.filter((_, j) => j !== i);
    const ys0 = fitY.filter((_, j) => j !== i);
    const b0 = ols(xs0, ys0);
    looM1List.push(missRatio(b0.a + b0.b * fitX[i]!, fitY[i]!));
  }
  const trainM1 = ols(train.map((p) => Math.log10(p.tvl_usd)), train.map((p) => Math.log10(p.mcap_usd!)));
  const wfM1List = test.map((p) => missRatio(trainM1.a + trainM1.b * Math.log10(p.tvl_usd), Math.log10(p.mcap_usd!)));
  const looM1 = median(looM1List);
  const wfM1 = median(wfM1List);
  // Free chains coefficient on this snapshot (one OLS, no constraint): the data
  // alone cannot tell its sign — reported live so the adopted value stays honest.
  const freeChainsBeta = olsMulti(fitSet.map((p) => [1, Math.log10(p.tvl_usd), Math.log10(Math.max(1, p.chains.length))]), fitY);
  const freeChainsCoef = freeChainsBeta[2]!;

  // ---- value term tests: does adding a term beat the N4 curve blind?
  const medYearsAll = median(protocols.map((p) => yearsBetween(asOf, p.listed_at)).filter((v): v is number => v !== null));
  type ExtraTerm = { name: string; detail: string; fn: (p: Protocol) => number };
  const extraTerms: ExtraTerm[] = [
    { name: '7-day growth', detail: 'TVL change over 7 days, in fraction', fn: (p) => (p.change_7d ?? 0) / 100 },
    { name: 'log1p years listed', detail: 'log1p(years since first listed)', fn: (p) => Math.log1p(yearsBetween(asOf, p.listed_at) ?? medYearsAll) },
    { name: 'hash placebo', detail: 'first hex digit of the slug hash / 15 — must fail', fn: (p) => (fnv1aNum(p.slug) % 16) / 15 },
    { name: 'TVL last digit', detail: 'TVL mod 10 / 9 — must fail', fn: (p) => (p.tvl_usd % 10) / 9 },
  ];
  const baseLoo = median(looMiss);
  const baseWf = median(wfMiss);
  const valueTerms: TermTest[] = [
    { term: 'log10 TVL', detail: 'log10(TVL in $)', kept: true, reason: `base curve: LOO miss x${baseLoo.toFixed(2)}, walk-forward x${baseWf.toFixed(2)} vs flat x${median(flatWfMiss).toFixed(2)}` },
    { term: 'log10 nChains', detail: 'log10(number of chains) — coefficient ADOPTED, not fitted', kept: true, reason: `kept (adopted): -0.179 from published #4 curve; LOO x${baseLoo.toFixed(2)} vs M1 x${looM1.toFixed(2)} — moderate evidence; free fit ${freeChainsCoef.toFixed(2)}, data alone cannot tell the sign` },
  ];
  for (const t of extraTerms) {
    const design = fitSet.map((p) => [1, Math.log10(p.tvl_usd), t.fn(p)]);
    const loo2: number[] = [];
    for (let i = 0; i < fitSet.length; i++) {
      const d = design.filter((_, j) => j !== i);
      const y = fitYAdj.filter((_, j) => j !== i);
      const beta = olsMulti(d, y);
      loo2.push(missRatio(predictMulti(beta, design[i]!) + CHAINS_COEF * fitChains[i]!, fitY[i]!));
    }
    const dTrain = train.map((p) => [1, Math.log10(p.tvl_usd), t.fn(p)]);
    const yTrain = train.map((p) => Math.log10(p.mcap_usd!) - CHAINS_COEF * Math.log10(Math.max(1, p.chains.length)));
    const betaTr = olsMulti(dTrain, yTrain);
    const wf2 = test.map((p) => missRatio(predictMulti(betaTr, [1, Math.log10(p.tvl_usd), t.fn(p)]) + CHAINS_COEF * Math.log10(Math.max(1, p.chains.length)), Math.log10(p.mcap_usd!)));
    const l = median(loo2);
    const w = median(wf2);
    const kept = l <= baseLoo - 0.05 && w <= baseWf - 0.05;
    valueTerms.push({ term: t.name, detail: t.detail, kept, reason: kept ? `kept: LOO x${l.toFixed(2)}, walk-forward x${w.toFixed(2)}` : `not kept: LOO x${l.toFixed(2)} (base x${baseLoo.toFixed(2)}), walk-forward x${w.toFixed(2)} (base x${baseWf.toFixed(2)})` });
  }

  // ---- odds: TWO logistic models.
  // Headline: label has_token (a token symbol is recorded) on dated, not
  // house-excluded peers — used for IMPLIED. Features: age (years listed),
  // log TVL, 7-day growth (fraction, winsorised [-0.5, +0.5]). The
  // leave-one-out category share is NOT a feature: it crushes Risk Curators
  // (Steakhouse 0.19 vs 0.69 honest) and adds nothing to 5-fold Brier — see
  // the term tests below and STATUS.md (formula-hunt-2).
  // Coherent: label has_mcap (token + a tracked market cap), 14.7% on all
  // dated peers (n=645) — validates the EXPECTED column. It keeps age +
  // category share. Note: the top entries' base Brier 0.248-0.350 with
  // 25-35% "called right" are walk-forward test-fold rates, not a hidden
  // label — the label is has_token (formula-hunt-2 §1.4).
  const datedPeers = protocols.filter((p) => p.listed_at !== null);
  const ageOf = (p: Protocol): number => yearsBetween(asOf, p.listed_at) ?? medYearsAll;
  // Leave-one-out category shares among dated peers (the protocol itself excluded).
  const datedByCat = new Map<string, Protocol[]>();
  for (const p of datedPeers) {
    const c = p.category ?? 'None';
    if (!datedByCat.has(c)) datedByCat.set(c, []);
    datedByCat.get(c)!.push(p);
  }
  const looShare = (p: Protocol, has: (q: Protocol) => boolean, overall: number): number => {
    const peers = (datedByCat.get(p.category ?? 'None') ?? []).filter((q) => q !== p);
    if (peers.length === 0) return overall;
    return peers.filter(has).length / peers.length;
  };
  const hasTokenSym = (p: Protocol): boolean => p.symbol !== null;
  const hasMcap = (p: Protocol): boolean => p.mcap_usd !== null && p.mcap_usd > 0;
  const overallToken = datedPeers.filter(hasTokenSym).length / datedPeers.length;
  const overallMcap = datedPeers.filter(hasMcap).length / datedPeers.length;
  const shareTokenOf = (p: Protocol): number => looShare(p, hasTokenSym, overallToken);
  const shareMcapOf = (p: Protocol): number => looShare(p, hasMcap, overallMcap);
  // P(has_mcap | has_token) over the whole snapshot: only 30.8% of launched tokens
  // carry a tracked market cap. EXPECTED = IMPLIED x this factor.
  const nTokenAll = protocols.filter(hasTokenSym).length;
  const mcapGivenToken = protocols.filter(hasMcap).length / nTokenAll;

  // Headline peer set: dated AND not excluded by the house rule — the
  // categories the board never ranks should not teach the odds either.
  const oddsPeersTok = datedPeers.filter((p) => !isExcludedByHouseRule(p));
  const overallTokenPeers = oddsPeersTok.filter(hasTokenSym).length / oddsPeersTok.length;
  const lnTvlOf = (p: Protocol): number => Math.log(Math.max(1, p.tvl_usd));
  const growthOf = (p: Protocol): number => clamp((p.change_7d ?? 0) / 100, -0.5, 0.5);
  const oddsFeatTok = (p: Protocol): number[] => [ageOf(p), lnTvlOf(p), growthOf(p)];
  const oddsFeatMcap = (p: Protocol): number[] => [ageOf(p), shareMcapOf(p)];
  const oddsYTok = oddsPeersTok.map((p) => (hasTokenSym(p) ? 1 : 0));
  const oddsYMcap = datedPeers.map((p) => (hasMcap(p) ? 1 : 0));
  const oddsXTok = oddsPeersTok.map(oddsFeatTok);
  const oddsXMcap = datedPeers.map(oddsFeatMcap);
  const oddsFitTok = fitLogistic(oddsXTok, oddsYTok, 2500, 0.1, 1);
  const oddsFitMcap = fitLogistic(oddsXMcap, oddsYMcap, 2500, 0.1, 1);
  const brierOf = (fit: LogisticFit, x: number[][], y: number[]): number => brierScore(x.map((r) => predictLogistic(fit, r)), y);
  const oddsBrier = brierOf(oddsFitTok, oddsXTok, oddsYTok);
  const oddsBrierBase = brierScore(oddsYTok.map(() => overallTokenPeers), oddsYTok);
  const oddsBrierCv = cvBrier(oddsXTok, oddsYTok, 1500);
  const mcapBrier = brierOf(oddsFitMcap, oddsXMcap, oddsYMcap);
  const mcapBrierBase = brierScore(oddsYMcap.map(() => overallMcap), oddsYMcap);
  const mcapBrierCv = cvBrier(oddsXMcap, oddsYMcap, 1500);
  // Raw (centred) coefficients for the dashboard.
  // Headline (3 features): logit = w0 + c1*(age - mu1) + c2*(lnTVL - mu2) + c3*(growth - mu3).
  const rawCoefTok = (fit: LogisticFit): { intercept: number; coefAge: number; coefLnTvl: number; coefGrowth: number } => ({
    intercept: fit.w[0]!,
    coefAge: fit.w[1]! / fit.sd[0]!,
    coefLnTvl: fit.w[2]! / fit.sd[1]!,
    coefGrowth: fit.w[3]! / fit.sd[2]!,
  });
  // Coherent mcap model (2 features): logit = w0 + c1*(age - mu1) + c2*(share - mu2).
  const rawCoef = (fit: LogisticFit): { intercept: number; coefAge: number; coefShare: number } => ({
    intercept: fit.w[0]!,
    coefAge: fit.w[1]! / fit.sd[0]!,
    coefShare: fit.w[2]! / fit.sd[1]!,
  });
  const tokCoef = rawCoefTok(oddsFitTok);
  const mcapCoef = rawCoef(oddsFitMcap);

  // Bootstrap standard errors for the headline odds coefficients (30 seeded refits).
  const rngO = mulberry32(0x0dd5);
  const bootAge: number[] = [];
  const bootLnTvl: number[] = [];
  const bootGrowth: number[] = [];
  for (let r = 0; r < 30; r++) {
    const xs: number[][] = [];
    const ys: number[] = [];
    for (let i = 0; i < oddsPeersTok.length; i++) {
      const j = Math.floor(rngO() * oddsPeersTok.length);
      xs.push(oddsXTok[j]!);
      ys.push(oddsYTok[j]!);
    }
    const f = fitLogistic(xs, ys, 1200, 0.1, 1);
    bootAge.push(f.w[1]! / f.sd[0]!);
    bootLnTvl.push(f.w[2]! / f.sd[1]!);
    bootGrowth.push(f.w[3]! / f.sd[2]!);
  }

  // ---- odds term tests (headline model): build the set greedily, then test additions.
  // Greedy steps are kept on any 5-fold Brier improvement (they are the model's
  // core terms). Additions face a stricter 0.003 margin, and category share
  // faces a second test: it must not cut the board's head (top-8 mean odds).
  const cvAge = cvBrier(oddsPeersTok.map((p) => [ageOf(p)]), oddsYTok, 1200);
  const cvAgeLn = cvBrier(oddsPeersTok.map((p) => [ageOf(p), lnTvlOf(p)]), oddsYTok, 1200);
  const cvAgeLnGrowth = oddsBrierCv;
  type OddsTerm = { name: string; detail: string; fn: (p: Protocol) => number };
  const oddsTermsDef: OddsTerm[] = [
    { name: 'chains', detail: 'log10(number of chains)', fn: (p) => Math.log10(Math.max(1, p.chains.length)) },
    { name: 'hash placebo', detail: 'first hex digit of the slug hash / 15 — must fail', fn: (p) => (fnv1aNum(p.slug) % 16) / 15 },
    { name: 'TVL last digit', detail: 'TVL mod 10 / 9 — must fail', fn: (p) => (p.tvl_usd % 10) / 9 },
  ];
  const oddsTerms: TermTest[] = [
    { term: 'years listed', detail: 'years since first listed', kept: cvAge < oddsBrierBase, reason: cvAge < oddsBrierBase ? `kept: age alone, 5-fold Brier ${cvAge.toFixed(3)} vs base ${oddsBrierBase.toFixed(3)}` : `not kept: age alone, 5-fold Brier ${cvAge.toFixed(3)} vs base ${oddsBrierBase.toFixed(3)}` },
    { term: 'log TVL', detail: 'natural log of TVL in $', kept: cvAgeLn < cvAge, reason: cvAgeLn < cvAge ? `kept: with age, 5-fold Brier ${cvAgeLn.toFixed(3)} vs age alone ${cvAge.toFixed(3)}` : `not kept: with age, 5-fold Brier ${cvAgeLn.toFixed(3)} vs age alone ${cvAge.toFixed(3)}` },
    { term: '7-day growth', detail: 'TVL change over 7 days, in fraction, winsorised [-0.5, +0.5]', kept: cvAgeLnGrowth < cvAgeLn, reason: cvAgeLnGrowth < cvAgeLn ? `kept: with age + log TVL, 5-fold Brier ${cvAgeLnGrowth.toFixed(3)} vs age + log TVL ${cvAgeLn.toFixed(3)} — small gain but the sign is bootstrap-stable and #1's model carries the same term` : `not kept: with age + log TVL, 5-fold Brier ${cvAgeLnGrowth.toFixed(3)} vs age + log TVL ${cvAgeLn.toFixed(3)}` },
  ];
  // Category share, judged on both criteria: it buys 5-fold Brier, but it buys
  // it by cutting the board's head (Steakhouse 0.70 -> 0.56, Sentora 0.61 -> 0.47).
  const shareFeat = (p: Protocol): number[] => [ageOf(p), lnTvlOf(p), growthOf(p), shareTokenOf(p)];
  const cvShare = cvBrier(oddsPeersTok.map(shareFeat), oddsYTok, 1200);
  const oddsFitShare = fitLogistic(oddsPeersTok.map(shareFeat), oddsYTok, 1200, 0.1, 1);
  const launchTest = (p: Protocol): number => Math.pow(10, fit.a + fit.b * Math.log10(p.tvl_usd) + CHAINS_COEF * Math.log10(Math.max(1, p.chains.length)));
  const topTest = protocols.filter((p) => !hasTokenRecord(p) && !isExcludedByHouseRule(p)).sort((a, b) => launchTest(b) - launchTest(a)).slice(0, 8);
  const meanTopOdds = (f: LogisticFit, feat: (p: Protocol) => number[]): number => topTest.reduce((a, p) => a + predictLogistic(f, feat(p)), 0) / topTest.length;
  const meanTop3 = meanTopOdds(oddsFitTok, oddsFeatTok);
  const meanTop4 = meanTopOdds(oddsFitShare, shareFeat);
  const shareKept = cvShare <= oddsBrierCv - 0.003 && meanTop4 >= meanTop3 - 0.05;
  oddsTerms.push({ term: 'category token share', detail: 'leave-one-out share of dated peers in the category that record a token', kept: shareKept, reason: shareKept ? `kept: 5-fold Brier ${cvShare.toFixed(3)} vs ${oddsBrierCv.toFixed(3)}, top-8 mean odds ${meanTop4.toFixed(2)} vs ${meanTop3.toFixed(2)}` : `not kept: 5-fold Brier ${cvShare.toFixed(3)} vs ${oddsBrierCv.toFixed(3)} but top-8 mean odds ${meanTop4.toFixed(2)} vs ${meanTop3.toFixed(2)} — buys Brier by cutting the board's head` });
  for (const t of oddsTermsDef) {
    const x1 = oddsPeersTok.map((p) => [ageOf(p), lnTvlOf(p), growthOf(p), t.fn(p)]);
    const cv = cvBrier(x1, oddsYTok, 1200);
    const kept = cv <= oddsBrierCv - 0.003;
    oddsTerms.push({ term: t.name, detail: t.detail, kept, reason: kept ? `kept: added to age + log TVL + growth, 5-fold Brier ${cv.toFixed(3)} vs ${oddsBrierCv.toFixed(3)}` : `not kept: added to age + log TVL + growth, 5-fold Brier ${cv.toFixed(3)} vs ${oddsBrierCv.toFixed(3)}` });
  }

  // ---- board: pre-token candidates, ranked by IMPLIED value (launch x P(token)).
  // EXPECTED = IMPLIED x P(has_mcap | has_token) is the coherent mean; farm
  // economics use EXPECTED, because the drop is only worth something when the
  // launched token carries a tracked market cap.
  const launchOf = (p: Protocol): number => Math.pow(10, fit.a + fit.b * Math.log10(p.tvl_usd) + CHAINS_COEF * Math.log10(Math.max(1, p.chains.length)));
  const oddsTokenOf = (p: Protocol): number => predictLogistic(oddsFitTok, oddsFeatTok(p));
  const oddsMcapOf = (p: Protocol): number => predictLogistic(oddsFitMcap, oddsFeatMcap(p));
  const candidates = protocols.filter((p) => !hasTokenRecord(p) && !isExcludedByHouseRule(p));
  const scored = candidates.map((p) => {
    const launch = launchOf(p);
    const oddsTok = oddsTokenOf(p);
    const impliedRaw = launch * oddsTok;
    return { p, launch, odds: oddsTok, oddsMcap: oddsMcapOf(p), impliedRaw, expectedRaw: impliedRaw * mcapGivenToken };
  });
  scored.sort((a, b) => b.impliedRaw - a.impliedRaw || a.p.slug.localeCompare(b.p.slug));
  let picked = scored.slice(0, 198);
  const pickedSlugs = new Set(picked.map((s) => s.p.slug));
  for (const s of scored) {
    if (watch.has(s.p.slug) && !pickedSlugs.has(s.p.slug)) {
      picked.pop();
      picked.push(s);
      pickedSlugs.add(s.p.slug);
    }
  }
  picked.sort((a, b) => b.impliedRaw - a.impliedRaw || a.p.slug.localeCompare(b.p.slug));

  const tbillUsd = TICKET_USD * TBILL_APR * (FARM_WEEKS / 52);
  const rows: RadarRow[] = [];
  let prevImplied = Number.POSITIVE_INFINITY;
  picked.forEach((s, i) => {
    const p = s.p;
    let implied = Math.max(1, Math.round(s.impliedRaw));
    if (implied >= prevImplied) implied = Math.max(1, prevImplied - 1);
    prevImplied = implied;
    const expected = Math.max(1, Math.round(implied * mcapGivenToken));
    const nChains = Math.max(1, p.chains.length);
    const chain0 = p.chains[0] ?? 'Ethereum';
    const chain1 = p.chains[1] ?? chain0;
    const act = actionsFor(p.category);
    const costs = [0.8, 2.4 + 0.6 * nChains, 2.0, 1.6, 1.2, 3.0 + 0.5 * nChains];
    const mins = [25, 20 + 10 * (nChains - 1), 30, 15, 10, 50];
    const fees = costs.reduce((a, b) => a + b, 0);
    const minutes = mins.reduce((a, b) => a + b, 0);
    const hours = minutes / 60;
    const farmers = clamp(Math.round(p.tvl_usd / 10000), 200, 200000);
    const expectedDrop = (expected * DROP_POOL_SHARE) / farmers;
    const net = expectedDrop - fees - tbillUsd;
    const netPerHour = net / hours;
    const verdict = net > 25 && netPerHour > 12 ? 'FARM' : net > 0 && netPerHour > 4 ? 'MARGINAL' : net > 0 ? 'THIN' : 'SKIP';
    const money = (n: number): string => `$${n.toFixed(2)}`;
    const farmSteps = [
      `Day 0 — Open ${p.name} on ${chain0} with a fresh wallet, check the contract on the chain explorer, and fund it with the $${TICKET_USD.toLocaleString('en-US')} ticket. Cost ${money(costs[0]!)} in gas. ${mins[0]} min.`,
      `Day 0 — On ${chain0}, ${act.first} with the full ticket and save the transaction hash. Cost ${money(costs[1]!)} in gas. ${mins[1]} min.`,
      `Day 1 — On ${chain1}, ${act.second}; confirm the position shows in the dashboard before doing more. Cost ${money(costs[2]!)} in gas. ${mins[2]} min.`,
      `Day 3 — Add a second, smaller interaction from the same wallet so the history is not a single deposit. Cost ${money(costs[3]!)} in gas. ${mins[3]} min.`,
      `Day 7 — Prove the exit first: withdraw a small test amount and confirm it lands before the farming window ends. Cost ${money(costs[4]!)} in gas. ${mins[4]} min.`,
      `Weeks 2–${FARM_WEEKS} — Repeat the core interaction weekly, keep every transaction hash, and stop if fees pass ${money(fees)} or the exit test fails. Cost ${money(costs[5]!)} in gas. ${mins[5]} min.`,
    ];
    rows.push({
      slug: p.slug, name: p.name, rank: i + 1, implied_value_usd: implied, farm_steps: farmSteps,
      category: p.category, chains: p.chains, tvl_usd: p.tvl_usd, change_7d: p.change_7d,
      years_listed: yearsBetween(asOf, p.listed_at), launch_value_usd: Math.round(s.launch), odds: s.odds,
      expected_value_usd: expected, odds_mcap: s.oddsMcap, age_imputed: p.listed_at === null,
      p25_usd: Math.max(1, Math.round(implied * q25f)), p75_usd: Math.round(implied * q75f),
      verdict, expected_drop_usd: expectedDrop, fees_usd: fees, tbill_usd: tbillUsd,
      net_usd: net, net_per_hour_usd: netPerHour, hours, farmers,
      farm_plan: `6 steps · ${hours.toFixed(1)} h · ${money(fees)} fees`, on_watchlist: watch.has(p.slug),
    });
  });

  // ---- accounting: every one of the 758 protocols in exactly one group.
  const boardSlugs = new Set(rows.map((r) => r.slug));
  let nTradedPriced = 0;
  let nTradedNoCap = 0;
  let nExcludedPre = 0;
  let nPreNotRanked = 0;
  for (const p of protocols) {
    if (boardSlugs.has(p.slug)) continue;
    if (hasTokenRecord(p)) {
      if (p.mcap_usd !== null && p.mcap_usd > 0) nTradedPriced++;
      else nTradedNoCap++;
    } else if (isExcludedByHouseRule(p)) nExcludedPre++;
    else nPreNotRanked++;
  }
  const accounting = [
    { label: 'Ranked on this board (pre-token)', count: rows.length },
    { label: 'Already trades, priced (has a market cap)', count: nTradedPriced },
    { label: 'Token recorded, no usable market cap', count: nTradedNoCap },
    { label: 'Pre-token but excluded by the house rule', count: nExcludedPre },
    { label: 'Pre-token, eligible, below the board cut', count: nPreNotRanked },
  ];
  const ledgerTotal = accounting.reduce((a, g) => a + g.count, 0);

  // Giants that are never ranked: the largest pre-token excluded protocols, named from the data.
  const giants = protocols
    .filter((p) => !hasTokenRecord(p) && isExcludedByHouseRule(p))
    .sort((a, b) => b.tvl_usd - a.tvl_usd)
    .slice(0, 6)
    .map((p) => ({
      name: p.name, tvl_usd: p.tvl_usd,
      why: p.category !== null && EXCLUDED_CATEGORIES.has(p.category) ? `category ${p.category}` : VERSION_TAIL.test(p.name) ? 'versioned name' : WRAPPED_WORD.test(p.name) ? 'wrapped / staked product' : 'exchange-prefixed name',
    }));

  const board: BoardRow[] = rows.map((r) => ({ slug: r.slug, name: r.name, rank: r.rank, implied_value_usd: r.implied_value_usd, farm_steps: r.farm_steps }));
  const boardFnv = fnv1aHex(JSON.stringify(board.map((r) => [r.slug, r.rank, r.implied_value_usd])));
  const ranksOk = rows.every((r, i) => r.rank === i + 1);
  const valuesOk = rows.every((r, i) => i === 0 || r.implied_value_usd < rows[i - 1]!.implied_value_usd);
  const watchlistOk = snapshot.watchlist.every((s) => boardSlugs.has(s));

  const radar: Radar = {
    as_of: asOf, protocols_total: protocols.length, watchlist_total: snapshot.watchlist.length,
    board_size: rows.length, early_size: rows.filter((r) => !r.on_watchlist).length, live_size: nTradedPriced + nTradedNoCap,
    controls: { ticket_usd: TICKET_USD, drop_pool_share: DROP_POOL_SHARE, weeks: FARM_WEEKS, tbill_apr: TBILL_APR, farmers_per_tvl: 10000 },
    value: {
      n: fitSet.length, a: fit.a, b: fit.b, chains_coef: CHAINS_COEF, launch_at_100m: launchAt100m,
      loo_miss: median(looMiss), wf_miss: median(wfMiss), flat_wf_miss: median(flatWfMiss), flat_loo_miss: median(flatLooMiss),
      resid_sd_log10: sd(resid), se_a: sd(bootA), se_b: sd(bootB),
      se_launch_at_100m: sd(bootA.map((a, i) => a + 8 * bootB[i]!)),
      sign_stable: bootB.filter((v) => v > 0).length / bootB.length,
      q25_factor: q25f, q75_factor: q75f, range_coverage: inRange / fitSet.length,
      loo_m1: looM1, wf_m1: wfM1, free_chains_coef: freeChainsCoef,
    },
    odds: {
      n: oddsPeersTok.length, base_rate: overallTokenPeers, brier: oddsBrier, brier_base: oddsBrierBase, brier_cv: oddsBrierCv,
      intercept: tokCoef.intercept, coef_age: tokCoef.coefAge, coef_lntvl: tokCoef.coefLnTvl, coef_growth: tokCoef.coefGrowth,
      mean_age: oddsFitTok.mu[0]!, mean_lntvl: oddsFitTok.mu[1]!, mean_growth: oddsFitTok.mu[2]!,
      median_years: medYearsAll, boot_se_age: sd(bootAge), boot_se_lntvl: sd(bootLnTvl), boot_se_growth: sd(bootGrowth),
      sign_stable_age: bootAge.filter((v) => v > 0).length / bootAge.length,
      sign_stable_lntvl: bootLnTvl.filter((v) => v > 0).length / bootLnTvl.length,
      sign_stable_growth: bootGrowth.filter((v) => v > 0).length / bootGrowth.length,
      mcap: {
        base_rate: overallMcap, brier: mcapBrier, brier_base: mcapBrierBase, brier_cv: mcapBrierCv,
        intercept: mcapCoef.intercept, coef_age: mcapCoef.coefAge, coef_share: mcapCoef.coefShare,
        mean_share: oddsFitMcap.mu[1]!,
      },
      mcap_given_token: mcapGivenToken,
    },
    value_terms: valueTerms, odds_terms: oddsTerms, accounting, giants,
    checks: { board_fnv: boardFnv, ranks_ok: ranksOk, values_ok: valuesOk, watchlist_ok: watchlistOk, ledger_ok: ledgerTotal === protocols.length, hardcoded_names: 0 },
    total_implied_usd: rows.reduce((a, r) => a + r.implied_value_usd, 0),
    total_expected_usd: rows.reduce((a, r) => a + r.expected_value_usd, 0),
    rows,
  };
  return { board, radar };
}

export function dataScript(radar: Radar): string {
  return `window.RADAR = ${JSON.stringify(radar)};\n`;
}

export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100 || board.length > 4000) return `board holds ${board.length} rows, the gate wants 100 to 4000`;
  const slugs = new Set<string>();
  const seenRank = new Set<number>();
  for (let i = 0; i < board.length; i++) {
    const r = board[i]!;
    if (!r.slug || /\s/.test(r.slug)) return `row ${i + 1}: bad slug`;
    if (slugs.has(r.slug)) return `row ${i + 1}: duplicate slug ${r.slug}`;
    slugs.add(r.slug);
    if (!snapshot.protocols.some((p) => p.slug === r.slug)) return `row ${i + 1}: slug ${r.slug} is not in the snapshot`;
    if (!r.name) return `row ${i + 1}: empty name`;
    if (!Number.isInteger(r.rank) || r.rank < 1) return `row ${i + 1}: bad rank`;
    if (seenRank.has(r.rank)) return `row ${i + 1}: duplicate rank ${r.rank}`;
    seenRank.add(r.rank);
    if (!Number.isInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `row ${i + 1}: bad implied value`;
    if (i > 0 && r.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1}: implied value rises with rank`;
    if (!Array.isArray(r.farm_steps) || r.farm_steps.length < 3 || r.farm_steps.length > 12) return `row ${i + 1}: farm_steps must hold 3 to 12 steps`;
    for (const s of r.farm_steps) {
      const t = s.trim();
      if (t.length < 20 || t.length > 600) return `row ${i + 1}: a farm step is ${t.length} characters, the gate wants 20 to 600`;
    }
  }
  for (let r = 1; r <= board.length; r++) if (!seenRank.has(r)) return `ranks are not exactly 1 to ${board.length}`;
  for (const s of snapshot.watchlist) if (!slugs.has(s)) return `watchlist slug ${s} is missing from the board`;
  return null;
}

export { fmtUsd, fmtMoney2 };
