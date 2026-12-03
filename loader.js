/* ============================================================
   Munim lead dashboard — live loader
   ------------------------------------------------------------
   Reads the stripped feed spreadsheet (no personal data) on every
   page load, applies the agreed rules, builds window.DASH_DATA and
   then starts the dashboard.

   Paste a month into the raw spreadsheet -> reload this page.
   Nothing else to do.
   ============================================================ */
(function () {
  "use strict";

  var FEED_ID  = "1B5nN_lZeBORQ2ylRjTIxZ2gSQ2fPJEUqgODl6zGE3R0";
  var FEED_GID = "1534183140";
  var FEED_URL = "https://docs.google.com/spreadsheets/d/" + FEED_ID +
                 "/gviz/tq?tqx=out:csv&gid=" + FEED_GID + "&_=";

  /* ---- rules (keep in step with README) ---- */
  var DROP_STAGES  = ["IPT moved", "FST moved"];
  /* No source is dropped any more. Sources the dashboard leaves out of the
     default view are listed in app.js (OFF_SOURCE_NAMES) and stay fully
     available — ticking one in the Lead source filter brings it back. */
  var DROP_SOURCES = [];
  var DROP_FLOWS   = ["Renewal GST"];
  var SALES_STAGES = ["Verify Payment", "Unverified Payment", "Verified",
                      "Unverified Customer", "Success"];
  var SALES_LABEL  = "Sales Stage";
  var CITY_MIN     = 8;
  var MON3 = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];

  function note(msg, bad) {
    var el = document.getElementById("loadNote");
    if (!el) {
      el = document.createElement("div");
      el.id = "loadNote";
      el.style.cssText = "margin:24px auto;max-width:720px;padding:16px 18px;" +
        "border-radius:10px;font:14px/1.5 system-ui,sans-serif;text-align:center";
      var host = document.querySelector("main") || document.body;
      host.insertBefore(el, host.firstChild);
    }
    el.style.background = bad ? "#fdf0ef" : "#f4f5f7";
    el.style.color = bad ? "#9b2c22" : "#666";
    el.textContent = msg;
  }
  function clearNote() {
    var el = document.getElementById("loadNote");
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  /* ---- csv ---- */
  function parseCSV(text) {
    var rows = [], row = [], field = "", q = false, i, c;
    for (i = 0; i < text.length; i++) {
      c = text.charAt(i);
      if (q) {
        if (c === '"') { if (text.charAt(i + 1) === '"') { field += '"'; i++; } else q = false; }
        else field += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
      else if (c !== "\r") field += c;
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  function clean(v) {
    v = (v == null ? "" : String(v)).trim();
    return (v === "" || v === "NA" || v === "#N/A" || v === "null") ? "" : v;
  }
  function monthOrder(name) {
    var m = String(name).toLowerCase().match(/^([a-z]{3})'(\d{2})$/);
    if (!m) return 1e9;
    return (2000 + parseInt(m[2], 10)) * 12 + MON3.indexOf(m[1]);
  }

  function build(rows) {
    var head = rows[0].map(function (h) { return clean(h); });
    var at = {};
    ["M","S","G","W","O","D","R","T","Y","C"].forEach(function (k) { at[k] = head.indexOf(k); });
    if (at.M < 0 || at.G < 0) throw new Error("feed header does not match");

    /* pass 1 — rows that survive the rules */
    var recs = [], cityCount = {}, monthSet = {};
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i];
      if (!r || r.length < 2) continue;
      var mo = clean(r[at.M]); if (!mo) continue;
      var stage = clean(r[at.G]), source = clean(r[at.S]), flow = clean(r[at.W]);
      if (DROP_STAGES.indexOf(stage) >= 0) continue;
      if (DROP_SOURCES.indexOf(source) >= 0) continue;
      if (DROP_FLOWS.indexOf(flow) >= 0) continue;
      if (SALES_STAGES.indexOf(stage) >= 0) stage = SALES_LABEL;
      var city = clean(r[at.Y]);
      if (city) cityCount[city] = (cityCount[city] || 0) + 1;
      var date = clean(r[at.D]);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) date = "";
      monthSet[mo] = 1;
      recs.push({ mo: mo, s: source, w: flow, g: stage, c: clean(r[at.C]),
                  t: clean(r[at.T]), r: clean(r[at.R]), o: clean(r[at.O]),
                  y: city, d: date });
    }

    var months = Object.keys(monthSet).sort(function (a, b) {
      return monthOrder(a) - monthOrder(b);
    });
    var mIndex = {}; months.forEach(function (m, i) { mIndex[m] = i; });

    /* pass 2 — dictionary encode into the four cubes */
    var dicts = { S: [""], W: [""], G: [""], C: [""], T: [""], R: [""], O: [""], Y: [""], D: [""] };
    var index = {}; Object.keys(dicts).forEach(function (k) { index[k] = { "": 0 }; });
    function idx(k, v) {
      if (!(v in index[k])) { index[k][v] = dicts[k].length; dicts[k].push(v); }
      return index[k][v];
    }
    var core = {}, own = {}, city = {}, daily = {}, lastDay = {};
    function bump(o, k) { o[k] = (o[k] || 0) + 1; }

    recs.forEach(function (x) {
      var m = mIndex[x.mo];
      var y = x.y ? (cityCount[x.y] >= CITY_MIN ? x.y : "Other cities") : "";
      var s = idx("S", x.s), w = idx("W", x.w), g = idx("G", x.g), c = idx("C", x.c),
          t = idx("T", x.t), rg = idx("R", x.r), o = idx("O", x.o), yy = idx("Y", y);
      bump(core, [m, s, w, g, c, t, rg].join(","));
      bump(own,  [m, s, g, o].join(","));
      bump(city, [m, s, g, yy].join(","));
      if (x.d) {
        bump(daily, [idx("D", x.d), s, g].join(","));
        var dd = parseInt(x.d.slice(8, 10), 10);
        if (!lastDay[m] || dd > lastDay[m]) lastDay[m] = dd;
      }
    });
    function ser(o) {
      return Object.keys(o).map(function (k) { return k + "," + o[k]; }).join(";");
    }

    /* partial months — last day seen is before the month actually ends */
    var partial = {};
    months.forEach(function (tab, mi) {
      if (!lastDay[mi]) return;
      var m = String(tab).toLowerCase().match(/^([a-z]{3})'(\d{2})$/);
      if (!m) return;
      var mon = MON3.indexOf(m[1]), yr = 2000 + parseInt(m[2], 10);
      var dim = new Date(yr, mon + 1, 0).getDate();
      if (lastDay[mi] < dim) partial[mi] = "1–" + lastDay[mi] + " " + tab.slice(0, 3) + " only";
    });

    return { d: dicts, core: ser(core), own: ser(own), city: ser(city),
             daily: ser(daily), months: months, partial: partial, n: recs.length };
  }

  function startApp() {
    var s = document.createElement("script");
    s.src = "app.js";
    document.body.appendChild(s);
  }

  function emptyData() {
    return { d: { S: [""], W: [""], G: [""], C: [""], T: [""], R: [""], O: [""], Y: [""], D: [""] },
             core: "", own: "", city: "", daily: "", months: [], partial: {} };
  }

  note("Loading the latest data from your spreadsheet…");

  fetch(FEED_URL + Date.now(), { cache: "no-store" })
    .then(function (r) {
      if (!r.ok) throw new Error("feed returned HTTP " + r.status);
      return r.text();
    })
    .then(function (txt) {
      var payload = build(parseCSV(txt));
      window.DASH_DATA = payload;
      window.DASH_LOADED_AT = new Date();
      clearNote();
      if (!payload.n) note("The spreadsheet has no lead rows yet. Paste a month into a tab such as OCT'26 and reload this page.");
      startApp();
    })
    .catch(function (e) {
      window.DASH_DATA = emptyData();
      note("Could not read the data feed (" + e.message + "). The dashboard is showing no data. " +
           "Reload in a moment; if it keeps failing the feed spreadsheet may have been moved or unshared.", true);
      startApp();
    });
})();
