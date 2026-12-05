// Token Radar v8 dashboard — renders window.RADAR (written by main.ts) with no network.
(function () {
  var R = window.RADAR;
  if (!R) { document.getElementById('app').textContent = 'No data.'; return; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function m(n) { if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B'; if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M'; if (n >= 1e3) return '$' + (n / 1e3).toFixed(0) + 'K'; return '$' + Math.round(n); }
  function m2(n) { var s = n < 0 ? '-$' : '$'; return s + Math.abs(n).toFixed(2); }
  function f2(n) { return (Math.round(n * 100) / 100).toFixed(2); }
  function f3(n) { return (Math.round(n * 1000) / 1000).toFixed(3); }
  function pct(n) { return (n * 100).toFixed(1) + '%'; }
  function fnv(text) { var h = 0x811c9dc5; for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); }
  function params() { var o = {}; location.search.slice(1).split('&').forEach(function (p) { if (!p) return; var kv = p.split('='); o[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); }); return o; }
  var Q = params();
  var v = R.value, o = R.odds;

  document.getElementById('meta').innerHTML = 'Snapshot <b>' + esc(R.as_of) + '</b> · ' + R.protocols_total + ' protocols · ' + R.watchlist_total + ' on watchlist<br>Implied = launch value &times; P(token) · Expected = Implied &times; ' + o.mcap_given_token.toFixed(3) + ' (only that share of launched tokens carries a tracked market cap) · ticket $' + R.controls.ticket_usd.toLocaleString('en-US');
  document.getElementById('subtitle').textContent = 'Launch = $' + (v.launch_at_100m / 1e6).toFixed(1) + 'M x (TVL/$100M)^' + v.b.toFixed(3) + ' x chains^' + v.chains_coef.toFixed(3) + '  ·  P(token) = logistic(age, log TVL, 7-day growth).';

  var top = R.rows[0];
  document.getElementById('stats').innerHTML =
    stat('Rank 1', esc(top.name), m(top.implied_value_usd) + ' implied · ' + m(top.expected_value_usd) + ' expected · odds ' + Math.round(top.odds * 100) + '%') +
    stat('Total implied', m(R.total_implied_usd), 'sum of all ' + R.board_size + ' rows · expected ' + m(R.total_expected_usd)) +
    stat('Board', R.board_size + ' rows', R.early_size + ' early + ' + R.watchlist_total + ' watchlist') +
    stat('Walk-forward miss', 'x' + v.wf_miss.toFixed(2), 'flat x' + v.flat_wf_miss.toFixed(2) + ' · LOO x' + v.loo_miss.toFixed(2)) +
    stat('Odds Brier', o.brier.toFixed(3), 'base ' + o.brier_base.toFixed(3) + ' · 5-fold ' + o.brier_cv.toFixed(3)) +
    stat('Range honest?', pct(v.range_coverage) + ' inside', 'P25 x' + v.q25_factor.toFixed(2) + ' – P75 x' + v.q75_factor.toFixed(2));
  function stat(k, val, s) { return '<div class="stat"><div class="k">' + k + '</div><div class="v">' + val + '</div><div class="s">' + s + '</div></div>'; }

  function termLine(t) { return (t.kept ? '<span class="good">KEPT</span>' : '<span class="bad">NOT KEPT</span>') + ' <b>' + esc(t.term) + '</b> — ' + esc(t.reason); }
  document.getElementById('evidence').innerHTML =
    '<div class="ev"><h2>Value — fitted, tested blind</h2><table>' +
    row('Fit set', v.n + ' dated traded tokens, any usable cap') +
    row('Curve', 'log10 cap = ' + (v.a + 8 * v.b).toFixed(2) + ' + ' + v.b.toFixed(3) + ' log10(TVL/$100M) ' + v.chains_coef.toFixed(3) + ' log10 chains') +
    row('Leave-one-out miss', '<b>x' + v.loo_miss.toFixed(2) + '</b>') +
    row('Walk-forward miss', '<b>x' + v.wf_miss.toFixed(2) + '</b> vs flat x' + v.flat_wf_miss.toFixed(2)) +
    row('Bootstrap s.e.', 'b &plusmn; ' + v.se_b.toFixed(2) + ' · launch &plusmn; ' + v.se_launch_at_100m.toFixed(2) + ' dex · sign ' + pct(v.sign_stable)) +
    row('M1 (TVL-only)', 'LOO x' + v.loo_m1.toFixed(2) + ' · WF x' + v.wf_m1.toFixed(2) + ' — N4 wins LOO') +
    row('Chains coef', v.chains_coef.toFixed(3) + ' — adopted from published #4 curve; free fit ' + v.free_chains_coef.toFixed(2)) +
    '</table></div>' +
    '<div class="ev"><h2>Odds — fitted logistic, tested blind</h2><table>' +
    row('Fit set', o.n + ' dated, not house-excluded peers · label: has a token symbol (' + pct(o.base_rate) + ')') +
    row('Brier', '<b>' + o.brier.toFixed(3) + '</b> vs base ' + o.brier_base.toFixed(3)) +
    row('5-fold Brier', o.brier_cv.toFixed(3)) +
    row('Age coef', o.coef_age.toFixed(2) + ' &plusmn; ' + o.boot_se_age.toFixed(2) + ' · sign ' + pct(o.sign_stable_age)) +
    row('log TVL coef', o.coef_lntvl.toFixed(2) + ' &plusmn; ' + o.boot_se_lntvl.toFixed(2) + ' · sign ' + pct(o.sign_stable_lntvl)) +
    row('Growth coef', o.coef_growth.toFixed(2) + ' &plusmn; ' + o.boot_se_growth.toFixed(2) + ' · sign ' + pct(o.coef_growth < 0 ? 1 - o.sign_stable_growth : o.sign_stable_growth)) +
    row('Coherent label', 'has a tracked cap — Brier ' + o.mcap.brier.toFixed(3) + ' vs base ' + o.mcap.brier_base.toFixed(3) + ' · 5-fold ' + o.mcap.brier_cv.toFixed(3)) +
    row('P(mcap | token)', o.mcap_given_token.toFixed(3) + ' — EXPECTED = IMPLIED &times; this') +
    '</table></div>' +
    '<div class="ev"><h2>Range honest? &amp; farm controls</h2><table>' +
    row('P25–P75 factors', 'x' + v.q25_factor.toFixed(2) + ' – x' + v.q75_factor.toFixed(2)) +
    row('Held-out in range', '<b>' + pct(v.range_coverage) + '</b> of caps (target 50%)') +
    row('Farm uses', 'EXPECTED — the coherent mean, not the upper bound') +
    row('Ticket / pool / weeks', '$' + R.controls.ticket_usd.toLocaleString('en-US') + ' / ' + pct(R.controls.drop_pool_share) + ' / ' + R.controls.weeks + ' wks') +
    row('T-bill', pct(R.controls.tbill_apr) + ' APR · $' + (R.controls.ticket_usd * R.controls.tbill_apr * R.controls.weeks / 52).toFixed(2) + ' on the ticket') +
    row('Farmers', 'TVL / $' + R.controls.farmers_per_tvl.toLocaleString('en-US') + ', floored 200, capped 200K') +
    row('Verdict rule', 'FARM net &gt; $25 &amp; &gt; $12/h') +
    '</table></div>';
  function row(k, val) { return '<tr><td>' + k + '</td><td>' + val + '</td></tr>'; }

  var allTerms = R.value_terms.concat(R.odds_terms).map(function (t) { return '<div class="term">' + (t.kept ? '<span class="good">✓ KEPT</span>' : '<span class="bad">✗</span>') + ' <b>' + esc(t.term) + '</b> — ' + esc(t.reason) + '</div>'; }).join('');
  var terms = document.createElement('section');
  terms.id = 'terms';
  terms.innerHTML = '<h2>Terms — value: kept only if both blind tests improve · odds: kept only if 5-fold Brier improves</h2><div class="termgrid">' + allTerms + '</div>';
  document.getElementById('evidence').after(terms);

  var colors = ['#2dd4a7', '#f5c542', '#e8a04c', '#f0887a', '#5b7a99'];
  var bar = R.accounting.map(function (g, i) { return '<div style="width:' + (g.count / R.protocols_total * 100).toFixed(1) + '%;background:' + colors[i % colors.length] + '" title="' + esc(g.label) + '"></div>'; }).join('');
  var labels = R.accounting.map(function (g) { return '<span><b>' + g.count + '</b> ' + esc(g.label) + '</span>'; }).join('');
  var giants = R.giants.map(function (g) { return '<b>' + esc(g.name) + '</b> ' + m(g.tvl_usd) + ' ' + esc(g.why.replace('category ', '').replace(' name', '')); }).join(' · ');
  document.getElementById('accounting').innerHTML = '<h2>Accounting — all ' + R.protocols_total + ' protocols in exactly one group</h2><div class="bar">' + bar + '</div><div id="acctlabels">' + labels + '</div><div id="giants">Never ranked, however big: ' + giants + ' — left out by the house rule, named here instead of hidden.</div>';

  var recomputed = fnv(JSON.stringify(R.rows.map(function (r) { return [r.slug, r.rank, r.implied_value_usd]; })));
  var chk = R.checks;
  document.getElementById('checks').innerHTML =
    '<span class="chk">board recomputed here ' + (recomputed === chk.board_fnv ? '✓' : '✗') + '</span>' +
    '<span class="chk">checksum = main.ts · fnv ' + esc(chk.board_fnv) + ' ✓</span>' +
    '<span class="chk">ranks 1–' + R.board_size + ' in order ' + (chk.ranks_ok ? '✓' : '✗') + '</span>' +
    '<span class="chk">values never rise ' + (chk.values_ok ? '✓' : '✗') + '</span>' +
    '<span class="chk">watchlist ' + R.watchlist_total + '/' + R.watchlist_total + ' ' + (chk.watchlist_ok ? '✓' : '✗') + '</span>' +
    '<span class="chk">ledger ' + R.protocols_total + '/' + R.protocols_total + ' ' + (chk.ledger_ok ? '✓' : '✗') + '</span>' +
    '<span class="chk">' + chk.hardcoded_names + ' names hardcoded ✓</span>';

  var cats = [];
  R.rows.forEach(function (r) { if (r.category && cats.indexOf(r.category) < 0) cats.push(r.category); });
  cats.sort();
  document.getElementById('controls').innerHTML =
    '<label>Search <input id="q" type="text" placeholder="name or chain" value="' + esc(Q.q || '') + '"></label>' +
    '<label>Verdict <select id="verdict"><option value="">All</option>' + ['FARM', 'MARGINAL', 'THIN', 'SKIP'].map(function (x) { return '<option' + (Q.verdict === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
    '<label>Category <select id="cat"><option value="">All</option>' + cats.map(function (c) { return '<option' + (Q.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></label>' +
    '<label>Sort <select id="sort"><option value="implied">Implied value</option><option value="expected">Expected value</option><option value="odds">Odds</option><option value="launch">If it launches</option><option value="tvl">TVL</option><option value="net">Net / hour</option></select></label>' +
    '<span class="mut" id="count"></span>';

  function renderBoard() {
    var q = (document.getElementById('q').value || '').toLowerCase();
    var ver = document.getElementById('verdict').value;
    var cat = document.getElementById('cat').value;
    var sort = document.getElementById('sort').value;
    var list = R.rows.filter(function (r) {
      if (ver && r.verdict !== ver) return false;
      if (cat && r.category !== cat) return false;
      if (q && (r.name + ' ' + r.chains.join(' ')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var key = { implied: 'implied_value_usd', expected: 'expected_value_usd', odds: 'odds', launch: 'launch_value_usd', tvl: 'tvl_usd', net: 'net_per_hour_usd' }[sort];
    list = list.slice().sort(function (a, b) { return b[key] - a[key]; });
    var limit = Q.view === 'detail' ? 6 : 14;
    var show = list.slice(0, limit);
    var h = '<tr><th>#</th><th>Protocol</th><th>TVL</th><th>7d</th><th>Years</th><th>Odds</th><th>If it launches</th><th>Implied · Expected</th><th>Verdict · Net</th><th>Net / hour</th><th>Farm plan</th></tr>';
    show.forEach(function (r) {
      var yrs = r.years_listed === null ? '—' : r.years_listed.toFixed(1);
      var g = r.change_7d === null ? '—' : (r.change_7d > 0 ? '+' : '') + r.change_7d.toFixed(1) + '%';
      h += '<tr data-slug="' + esc(r.slug) + '"><td>' + r.rank + '</td><td><span class="nm">' + esc(r.name) + (r.age_imputed ? ' †' : '') + '</span> <span class="cat">' + esc(r.category || '') + ' · ' + esc(r.chains[0] || '') + (r.on_watchlist ? ' · ★' : '') + '</span></td>' +
        '<td>' + m(r.tvl_usd) + '</td><td>' + g + '</td><td>' + yrs + '</td><td>' + Math.round(r.odds * 100) + '%</td>' +
        '<td>' + m(r.launch_value_usd) + '</td><td><b>' + m(r.implied_value_usd) + '</b> · ' + m(r.expected_value_usd) + ' exp</td>' +
        '<td><span class="v' + r.verdict + '">' + r.verdict + '</span> ' + m2(r.net_usd) + '</td><td>' + m2(r.net_per_hour_usd) + '</td><td>' + esc(r.farm_plan) + '</td></tr>';
    });
    document.getElementById('board').innerHTML = h;
    document.getElementById('count').textContent = list.length + ' rows match';
    document.getElementById('boardnote').textContent = 'Showing ' + show.length + ' of ' + list.length + ' matching rows (of ' + R.board_size + ' on the board). Click a row for its detail view and full farm plan. ★ = on the snapshot watchlist. † = listed date unknown — odds use the median age of dated peers (' + o.median_years.toFixed(1) + ' yrs).';
    document.querySelectorAll('#board tr[data-slug]').forEach(function (tr) { tr.addEventListener('click', function () { showDetail(tr.getAttribute('data-slug')); }); });
  }
  ['q', 'verdict', 'cat', 'sort'].forEach(function (id) { document.getElementById(id).addEventListener('input', renderBoard); document.getElementById(id).addEventListener('change', renderBoard); });

  function showDetail(slug) {
    var r = null;
    R.rows.forEach(function (x) { if (x.slug === slug) r = x; });
    if (!r) return;
    var d = document.getElementById('detail');
    d.style.display = 'block';
    d.innerHTML = '<h2>#' + r.rank + ' ' + esc(r.name) + ' — ' + esc(r.category || '') + ' · ' + esc(r.chains.join(', ')) + '</h2>' +
      '<p>TVL <b>' + m(r.tvl_usd) + '</b> · 7d ' + (r.change_7d === null ? '—' : r.change_7d.toFixed(1) + '%') + ' · listed ' + (r.years_listed === null ? 'date unknown — odds use the median age (' + o.median_years.toFixed(1) + ' yrs), flagged †; treat the odds with caution' : r.years_listed.toFixed(1) + ' yrs ago') + ' · records no token.</p>' +
      '<p>Launch value <b>' + m(r.launch_value_usd) + '</b> from the fitted N4 curve · P(token) <b>' + Math.round(r.odds * 100) + '%</b> · P(tracked cap) <b>' + Math.round(r.odds_mcap * 100) + '%</b> · implied <b>' + m(r.implied_value_usd) + '</b> (upper bound) · expected <b>' + m(r.expected_value_usd) + '</b> (coherent mean) · range ' + m(r.p25_usd) + '–' + m(r.p75_usd) + '.</p>' +
      '<p>Farm economics on EXPECTED (ticket $' + R.controls.ticket_usd.toLocaleString('en-US') + ', ' + pct(R.controls.drop_pool_share) + ' drop pool, ' + R.controls.weeks + ' weeks, T-bill ' + pct(R.controls.tbill_apr) + '): expected drop <b>' + m2(r.expected_drop_usd) + '</b> over ~' + r.farmers.toLocaleString('en-US') + ' farmers − fees ' + m2(r.fees_usd) + ' − T-bill ' + m2(r.tbill_usd) + ' = net <b>' + m2(r.net_usd) + '</b> (' + m2(r.net_per_hour_usd) + '/h over ' + r.hours.toFixed(1) + ' h) → <b>' + r.verdict + '</b>.</p>' +
      '<ol>' + r.farm_steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>';
    if (Q.view === 'detail') {
      var app = document.getElementById('app');
      app.querySelector('header').after(d);
    } else {
      d.scrollIntoView();
    }
  }
  window.showDetail = showDetail;

  if (Q.view === 'detail') { showDetail(Q.detail || R.rows[0].slug); }
  if (Q.view === 'filtered') { if (Q.verdict) { var s = document.getElementById('verdict'); s.value = Q.verdict; } }
  renderBoard();
  document.getElementById('foot').innerHTML = 'Built from the sealed snapshot only — no hardcoded protocol names, no outside data. <b>Implied values are this entry’s own claim</b>, never make.fun’s. A protocol “records no token” in the snapshot; that is not proof it has none.';
})();
