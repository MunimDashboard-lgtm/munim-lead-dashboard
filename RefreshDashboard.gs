/**
 * Munim lead dashboard — auto refresh
 * ----------------------------------
 * Reads every month tab in this spreadsheet, applies the agreed rules,
 * builds the dashboard's compact data file and pushes it to GitHub.
 * GitHub Pages then serves the updated dashboard within about a minute.
 *
 * ONE-TIME SETUP
 *   1. Extensions -> Apps Script, paste this file, Save.
 *   2. Project Settings -> Script properties -> add three properties:
 *        GITHUB_TOKEN  a fine-grained personal access token with
 *                      "Contents: Read and write" on the dashboard repo only
 *        GITHUB_REPO   owner/repo        e.g.  amitchoudhary/munim-lead-dashboard
 *        GITHUB_BRANCH main
 *   3. Reload the spreadsheet. A "Dashboard" menu appears.
 *   4. Dashboard -> Refresh dashboard now.
 *
 * Paste a month, hit refresh, done. Nothing else to maintain.
 */

/* ---------- rules (keep in step with the dashboard) ---------- */
var DROP_STAGES  = ['IPT moved', 'FST moved'];
var DROP_SOURCES = ['FST CREATED LEAD'];
var DROP_FLOWS   = ['Renewal GST'];
var SALES_STAGES = ['Verify Payment', 'Unverified Payment', 'Verified',
                    'Unverified Customer', 'Success'];
var SALES_LABEL  = 'Sales Stage';
var CITY_MIN     = 8;           // cities below this are grouped as "Other cities"
var MONTH_TAB_RE = /^[A-Za-z]{3}'\d{2}$/;   // OCT'26, NOV'26, SEP'26 …

var COLS = {
  id:'Lead ID', source:'Lead Source', stage:'Lead Stage', flow:'Lead Workflow',
  owner:'Lead Owner', onboard:'Lead On Board', reg:'Registered Status',
  state:'State', city:'City', campaign:'Campaign'
};

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Dashboard')
    .addItem('Refresh dashboard now', 'refreshDashboard')
    .addItem('Preview (no upload)', 'previewDashboard')
    .addToUi();
}

function previewDashboard() { run_(false); }
function refreshDashboard() { run_(true); }

function run_(upload) {
  var out = buildPayload_();
  var msg = out.summary;
  if (upload) {
    try { msg += '\n\n' + pushToGitHub_(out.js); }
    catch (e) { msg += '\n\nUpload FAILED: ' + e.message; }
  } else {
    msg += '\n\n(preview only — nothing uploaded)';
  }
  SpreadsheetApp.getUi().alert('Munim dashboard', msg, SpreadsheetApp.getUi().ButtonSet.OK);
}

/* ---------- helpers ---------- */
function clean_(v) {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  v = String(v).trim();
  return (v === '' || v === 'NA' || v === '#N/A' || v === 'null') ? '' : v;
}
function asDate_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  v = clean_(v);
  if (!v) return '';
  var m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[0];
  var d = new Date(v);
  return isNaN(d) ? '' : Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}
var MON3 = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
function tabOrder_(name) {
  var m = name.toLowerCase().match(/^([a-z]{3})'(\d{2})$/);
  if (!m) return 1e9;
  return (2000 + parseInt(m[2], 10)) * 12 + MON3.indexOf(m[1]);
}

function buildPayload_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tabs = ss.getSheets()
    .map(function (s) { return s.getName(); })
    .filter(function (n) { return MONTH_TAB_RE.test(n); })
    .sort(function (a, b) { return tabOrder_(a) - tabOrder_(b); });
  if (!tabs.length) throw new Error('No month tabs found. Tabs must be named like OCT\'26.');

  var dicts = { S: [''], W: [''], G: [''], C: [''], T: [''], R: [''], O: [''], Y: [''], D: [''] };
  var index = {}; Object.keys(dicts).forEach(function (k) { index[k] = { '': 0 }; });
  function idx(k, v) {
    if (!(v in index[k])) { index[k][v] = dicts[k].length; dicts[k].push(v); }
    return index[k][v];
  }

  // pass 1 — read rows, apply the drop rules, count cities
  var all = [], cityCount = {}, kept = 0, dropped = 0, perMonth = [], lastDay = {};
  tabs.forEach(function (tab, mi) {
    var sh = ss.getSheetByName(tab);
    var values = sh.getDataRange().getValues();
    if (values.length < 2) { perMonth.push(0); return; }
    var head = values[0].map(function (h) { return String(h).trim(); });
    var at = {}; Object.keys(COLS).forEach(function (k) { at[k] = head.indexOf(COLS[k]); });
    if (at.id < 0 || at.stage < 0) throw new Error('Tab ' + tab + ': header row does not match the template.');

    var n = 0;
    for (var r = 1; r < values.length; r++) {
      var row = values[r];
      if (!clean_(row[at.id])) continue;
      var stage = clean_(row[at.stage]);
      var source = clean_(row[at.source]);
      var flow = clean_(row[at.flow]);
      if (DROP_STAGES.indexOf(stage) >= 0 || DROP_SOURCES.indexOf(source) >= 0 ||
          DROP_FLOWS.indexOf(flow) >= 0) { dropped++; continue; }
      if (SALES_STAGES.indexOf(stage) >= 0) stage = SALES_LABEL;
      var city = clean_(row[at.city]);
      if (city) cityCount[city] = (cityCount[city] || 0) + 1;
      var date = at.onboard >= 0 ? asDate_(row[at.onboard]) : '';
      if (date) { var d = parseInt(date.slice(8, 10), 10);
                  if (!lastDay[mi] || d > lastDay[mi]) lastDay[mi] = d; }
      all.push({ m: mi, s: source, w: flow, g: stage, c: clean_(row[at.campaign]),
                 t: clean_(row[at.state]), r: clean_(row[at.reg]),
                 o: clean_(row[at.owner]), y: city, d: date });
      n++; kept++;
    }
    perMonth.push(n);
  });

  // pass 2 — encode
  var core = {}, own = {}, city = {}, daily = {};
  function bump(o, k) { o[k] = (o[k] || 0) + 1; }
  all.forEach(function (x) {
    var y = x.y && cityCount[x.y] >= CITY_MIN ? x.y : (x.y ? 'Other cities' : '');
    var s = idx('S', x.s), w = idx('W', x.w), g = idx('G', x.g), c = idx('C', x.c),
        t = idx('T', x.t), rg = idx('R', x.r), o = idx('O', x.o), yy = idx('Y', y);
    bump(core, [x.m, s, w, g, c, t, rg].join(','));
    bump(own,  [x.m, s, g, o].join(','));
    bump(city, [x.m, s, g, yy].join(','));
    if (x.d) bump(daily, [idx('D', x.d), s, g].join(','));
  });
  function ser(o) { return Object.keys(o).map(function (k) { return k + ',' + o[k]; }).join(';'); }

  // partial months: last recorded day earlier than the month's final day
  var partial = {};
  tabs.forEach(function (tab, mi) {
    if (!lastDay[mi]) return;
    var m = tab.toLowerCase().match(/^([a-z]{3})'(\d{2})$/);
    var mon = MON3.indexOf(m[1]), yr = 2000 + parseInt(m[2], 10);
    var dim = new Date(yr, mon + 1, 0).getDate();
    if (lastDay[mi] < dim) partial[mi] = '1–' + lastDay[mi] + ' ' + tab.slice(0, 3) + ' only';
  });

  var payload = { d: dicts, core: ser(core), own: ser(own), city: ser(city),
                  daily: ser(daily), months: tabs, partial: partial };
  var js = 'window.DASH_DATA=' + JSON.stringify(payload) + ';';

  var lines = ['Months: ' + tabs.join(', '),
               'Leads loaded: ' + kept,
               'Dropped by rule: ' + dropped];
  tabs.forEach(function (t, i) { lines.push('  ' + t + ': ' + perMonth[i] + (partial[i] ? '  (' + partial[i] + ')' : '')); });
  return { js: js, summary: lines.join('\n') };
}

/* ---------- GitHub ---------- */
function pushToGitHub_(js) {
  var p = PropertiesService.getScriptProperties();
  var token = p.getProperty('GITHUB_TOKEN'),
      repo = p.getProperty('GITHUB_REPO'),
      branch = p.getProperty('GITHUB_BRANCH') || 'main';
  if (!token || !repo) throw new Error('Set GITHUB_TOKEN and GITHUB_REPO in Project Settings -> Script properties.');

  var url = 'https://api.github.com/repos/' + repo + '/contents/data.js';
  var headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' };

  var sha = null;
  var get = UrlFetchApp.fetch(url + '?ref=' + encodeURIComponent(branch),
            { headers: headers, muteHttpExceptions: true });
  if (get.getResponseCode() === 200) sha = JSON.parse(get.getContentText()).sha;

  var body = { message: 'Refresh dashboard data — ' + new Date().toISOString(),
               content: Utilities.base64Encode(js, Utilities.Charset.UTF_8),
               branch: branch };
  if (sha) body.sha = sha;

  var put = UrlFetchApp.fetch(url, { method: 'put', headers: headers,
            contentType: 'application/json', payload: JSON.stringify(body),
            muteHttpExceptions: true });
  var code = put.getResponseCode();
  if (code !== 200 && code !== 201) throw new Error('GitHub ' + code + ': ' + put.getContentText().slice(0, 300));
  return 'Pushed to ' + repo + ' (' + branch + '). The live dashboard updates within a minute — hard-refresh the page.';
}
