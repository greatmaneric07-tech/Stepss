/* premade.js
   Pre-made content (hierarchy), user "Add block", PC Journey, and Top Conditions for Physical Examination tracking.
   All content lives in content/*.json. Nothing in here is hardcoded content.
   Pre-made topics are ordinary topics (same learn / revise / help / reminder / XP code) stored in S.mods.<section>
   as modules flagged pre:1, so the existing completion rules, tasks and XP are untouched. */
(function () {
  'use strict';
  var DEF = {
    pcLevels: [[0, 'Not started'], [1, 'Beginner'], [3, 'Competent'], [6, 'Proficient'], [11, 'Expert']],
    pcSettings: ['Ward', 'OPD', 'Mock', 'Peer practice'],
    maxPerEntry: 20, backdateDays: 14,
    selfXp: { perEntry: 2, dailyCap: 10 }
  };
  var CT = null, CF = DEF, ERR = '', NODES = {}, MODS = [], PCS = [], SHARED = [], SIG = '';

  /* ---------- load the seed files ---------- */
  function getJ(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }); }
  function boot() {
    Promise.all([getJ('content/curriculum.json'), getJ('content/config.json').catch(function () { return {}; })]).then(function (r) {
      CT = r[0]; CF = Object.assign({}, DEF, r[1]); build(); try { reconcile(); } catch (e) { ERR = String(e.message || e); }
      try { render(); } catch (e2) {}
    }).catch(function (e) { ERR = String(e.message || e); try { render(); } catch (e2) {} });
  }

  function hash(s) { var h = 5381, i; for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  function build() {
    NODES = {}; MODS = []; PCS = []; SHARED = [];
    var occ = {}, sig = [];
    function walk(n, sec, path, parent) {
      n.type = n.type || 'folder';
      NODES[n.id] = { n: n, sec: sec, path: path, parent: parent };
      if (n.type === 'module' || n.type === 'system') {
        MODS.push({ node: n, sec: sec });
        sig.push(n.id + '|' + n.name);
        (n.topics || []).forEach(function (t) { (occ[t.id] = occ[t.id] || []).push(n.id); sig.push(t.id + '|' + t.n); });
      }
      if (n.type === 'pcs') (n.items || []).forEach(function (p) { PCS.push(p); });
      (n.children || []).forEach(function (c) { walk(c, sec, path.concat(c.id), n.id); });
    }
    CT.sections.forEach(function (sec) { sec.years.forEach(function (y) { walk(y, sec.id, [y.id], null); }); });
    Object.keys(occ).forEach(function (k) { if (occ[k].length > 1) SHARED.push([k, occ[k]]); });
    SIG = CT.version + ':' + hash(sig.join('~'));
  }

  /* ---------- keep S.mods in step with the seed (progress is kept by topic id) ---------- */
  function modOf(nid) {
    var N = NODES[nid]; if (!N) return null; var l = (S.mods && S.mods[N.sec]) || [], i;
    for (i = 0; i < l.length; i++) if (l[i].id === 'pm_' + nid) return l[i];
    return null;
  }
  function topicOf(nid, tid) { var m = modOf(nid), i; if (!m) return null; for (i = 0; i < m.topics.length; i++) if (m.topics[i].tid === tid) return m.topics[i]; return null; }
  function mergeT(a, b) {
    if (a === b) return;
    a.d = !!(a.d || b.d); a.p = a.d ? 0 : ((a.p || b.p) ? 1 : 0);
    a.c = a.c || [0, 0, 0]; for (var j = 0; j < 3; j++) a.c[j] = (a.c[j] || (b.c && b.c[j])) ? 1 : 0;
    if (!a.h && b.h) a.h = b.h; if (!a.hd && b.hd) a.hd = b.hd;
  }
  function linked() {
    for (var i = 0; i < SHARED.length; i++) {
      var o = SHARED[i][1], base = topicOf(o[0], SHARED[i][0]), j;
      if (!base) return false;
      for (j = 1; j < o.length; j++) if (topicOf(o[j], SHARED[i][0]) !== base) return false;
    }
    return true;
  }
  function reconcile() {
    if (!CT) return;
    S.mods = S.mods || {};
    MODS.forEach(function (x) {
      var list = S.mods[x.sec] = S.mods[x.sec] || [], id = 'pm_' + x.node.id, ex = null, i;
      for (i = 0; i < list.length; i++) if (list[i].id === id) { ex = list[i]; break; }
      if (!ex) { ex = { id: id, name: x.node.name, topics: [] }; list.push(ex); }
      ex.name = x.node.name; ex.pre = 1; ex.nid = x.node.id; if (x.node.type === 'system') ex.sys = x.node.id;
      var old = {}; ex.topics.forEach(function (t) { if (t.tid) old[t.tid] = t; });
      ex.topics = (x.node.topics || []).map(function (tp) {
        var t = old[tp.id] || { d: false, c: [0, 0, 0] };
        t.tid = tp.id; t.n = tp.n; t.l = t.l || ''; if (!t.c) t.c = [0, 0, 0]; delete t.cid; return t;
      });
    });
    SHARED.forEach(function (s) {
      var o = s[1], base = topicOf(o[0], s[0]); if (!base) return;
      base.cid = 'pm_' + o[0] + ':' + s[0];
      o.slice(1).forEach(function (nid) {
        var m = modOf(nid); if (!m) return;
        m.topics.forEach(function (t, i) { if (t.tid === s[0]) { mergeT(base, t); m.topics[i] = base; } });
      });
    });
    if (S.pmsig !== SIG) { S.pmsig = SIG; try { save(); } catch (e) {} }
  }
  function ensure() {
    if (!CT || !S || !S.mods) return;
    if (S.pmsig !== SIG || !linked()) reconcile();
    if (!ui.hp) ui.hp = { pre: [], clin: [] };
  }
  var _render = window.render;
  window.render = function () { try { ensure(); } catch (e) { ERR = String(e.message || e); } return _render.apply(this, arguments); };

  /* ---------- keep existing totals correct (shared topics count once) ---------- */
  window.all = function () {
    var o = [], seen = new Set(), k;
    for (k in S.mods) lv(k).forEach(function (m) { m.topics.forEach(function (t) { if (seen.has(t)) return; seen.add(t); o.push({ t: t, m: m, k: k }); }); });
    return o;
  };
  var _pl = window.pl;
  window.pl = function (id) {
    var q = String(id).split(':');
    if (q[0].indexOf('pm_') === 0 && q[1] && isNaN(+q[1])) {
      var r = null;
      Object.keys(S.mods).forEach(function (k) { (S.mods[k] || []).forEach(function (m) { if (m.id === q[0]) m.topics.forEach(function (t, i) { if (t.tid === q[1]) r = { m: m, t: t, i: i }; }); }); });
      return r;
    }
    return _pl(id);
  };

  /* ---------- self-reported practice XP (separate from topic XP; capped per day) ---------- */
  function dkey(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function selfXP() {
    var X = CF.selfXp || DEF.selfXp, day = {};
    function add(d, n) { if (d) day[d] = (day[d] || 0) + n; }
    Object.keys(S.pc || {}).forEach(function (k) { ((S.pc[k] || {}).logs || []).forEach(function (l) { add(l.d, 1); }); });
    Object.keys(S.px || {}).forEach(function (k) { var r = S.px[k] || {}; (r.pl || []).forEach(function (l) { add(l.d, l.n || 1); }); (r.wl || []).forEach(function (l) { add(l.d, 1); }); });
    var x = 0; Object.keys(day).forEach(function (d) { x += Math.min(X.dailyCap, X.perEntry * day[d]); });
    return x;
  }
  var _pts = window.points;
  window.points = function () { return _pts() + selfXP(); };

  /* ---------- records ---------- */
  function rid() { return Math.random().toString(36).slice(2, 9); }
  function pcRec(id, make) { S.pc = S.pc || {}; var r = S.pc[id]; if (!r && make) r = S.pc[id] = { n: 0, logs: [] }; return r; }
  function pxRec(id, make) { S.px = S.px || {}; var r = S.px[id]; if (!r && make) r = S.px[id] = { pn: 0, pl: [], ms: null, wp: '', wn: 0, wl: [] }; return r; }
  function pcStats() {
    var d = 0, t = 0, ids = {}; PCS.forEach(function (p) { ids[p.id] = 1; });
    Object.keys(S.pc || {}).forEach(function (k) { if (PCS.length && !ids[k]) return; var n = (S.pc[k] && S.pc[k].n) || 0; if (n > 0) { d++; t += n; } });
    return { d: d, t: t, of: PCS.length };
  }
  window.pcStats = pcStats;
  function lvl(n) { var L = CF.pcLevels, o = 0, i; for (i = 0; i < L.length; i++) if (n >= L[i][0]) o = i; return { i: o, name: L[o][1], next: L[o + 1] || null }; }
  var LCLS = ['', 'pb', 'po', 'pg', 'pg'];
  function lpill(n) { var v = lvl(n); return '<span class="pill ' + (LCLS[v.i] || 'pg') + '" style="' + (v.i === 0 ? 'background:var(--l);color:var(--m)' : '') + '">' + esc(v.name) + '</span>'; }
  function pcName(id) { var r = ''; PCS.forEach(function (p) { if (p.id === id) r = p.n; }); return r || id; }
  function sysName(id) { var N = NODES[id]; return N ? N.n.name : id; }
  function times(n) { return n + (n === 1 ? ' time' : ' times'); }
  function sysSummary(sid) {
    var m = modOf(sid), td = 0, tt = 0, r = pxRec(sid) || {};
    if (m) { tt = m.topics.length; m.topics.forEach(function (t) { if (t.d) td++; }); }
    return { td: td, tt: tt, pn: r.pn || 0, wn: r.wn || 0 };
  }
  function sumTxt(s) { return s.td + '/' + s.tt + ' topics · ' + np(s.pn, 'presentation') + ' · ' + np(s.wn, 'ward visit'); }

  /* ---------- tree helpers ---------- */
  function stats(node) {
    var seen = {}, tot = 0, done = 0;
    (function rec(n) {
      if (n.type === 'module' || n.type === 'system') {
        var m = modOf(n.id);
        (n.topics || []).forEach(function (tp) { if (seen[tp.id]) return; seen[tp.id] = 1; tot++; var t = m && m.topics.filter(function (x) { return x.tid === tp.id; })[0]; if (t && t.d) done++; });
      }
      (n.children || []).forEach(rec);
    })(node);
    return { t: tot, d: done, p: tot ? Math.round(done / tot * 100) : 0 };
  }
  function hasPremade(n) { return n.type === 'module' || n.type === 'system' || n.type === 'pcs' || n.type === 'exam' || n.type === 'guide' || n.type === 'tour' || n.type === 'tourSaved' || (n.type === 'cx' && (n.items || []).length > 0) || (n.children || []).some(hasPremade); }
  function hasStudy(n) { return n.type === 'module' || n.type === 'system' || n.type === 'pcs' || n.type === 'exam' || (n.children || []).some(hasStudy); }
  function cntGuides(n) { var c = n.type === 'guide' || n.type === 'tour' || n.type === 'cx' ? 1 : 0; (n.children || []).forEach(function (k) { c += cntGuides(k); }); return c; }
  function hp(t) { ui.hp = ui.hp || { pre: [], clin: [] }; return ui.hp[t] || (ui.hp[t] = []); }
  function blocksFor(nid, sec) { return (S.mods[sec] || []).filter(function (m) { return m.at === nid; }); }
  function blockRows(nid, sec) {
    return blocksFor(nid, sec).map(function (m) {
      return mrow('data-a="gomod" data-k="' + sec + '" data-id="' + m.id + '"', ico('cap', '#18A84F'), esc(m.name), m.topics.length ? np(m.topics.length, 'topic') : 'Needs setup',
        '<span class="pill pg">Your block</span>', '<div class="prog"><i style="width:' + pct(m) + '%"></i></div>');
    }).join('');
  }
  function blocksHtml(nid, sec) {
    var rows = blockRows(nid, sec);
    return (rows ? '<h3 style="margin:18px 0 4px">Your blocks</h3><p class="meta" style="margin:0 0 4px">Only you can see these.</p>' + rows : '') +
      '<button class="btn" data-a="pm_ab" data-id="' + nid + '" style="width:100%;margin-top:12px">+ Add block</button>';
  }

  /* ---------- views ---------- */
  var _vSec = window.vSec;
  window.vSec = function (t) {
    var p = hp(t);
    if (p[0] === 'mine') return vMine(t);
    if (!CT) return '<p class="mk">Pick a year</p><h1>' + secName(t) + '</h1>' + (ERR ? '<div class="empty">Could not load the pre-made content.<br><small>' + esc(ERR) + '</small></div><div class="row" style="margin-top:8px"><button class="btn" data-a="pm_mine">Open my modules</button></div>' : '<div class="empty">Loading…</div>');
    if (!p.length) return vRoot(t);
    var N = NODES[p[p.length - 1]];
    if (!N || N.sec !== t) { ui.hp[t] = []; return vRoot(t); }
    if (N.n.type === 'pcs') return vPCs(N, t);
    if (N.n.type === 'exam') return vExam2(N, t);
    if (N.n.type === 'guide') return vGuide(N, t);
    if (N.n.type === 'cx' && window.omCx) return omCx.view(N, '<button class="btn s" data-a="pm_up">← ' + esc(N.parent && NODES[N.parent] ? NODES[N.parent].n.name : 'Back') + '</button><div style="height:10px"></div>');
    if ((N.n.type === 'tour' || N.n.type === 'tourSaved') && window.omTour) return omTour.view(N, '<button class="btn s" data-a="pm_up">← ' + esc(N.parent && NODES[N.parent] ? NODES[N.parent].n.name : 'Back') + '</button><div style="height:10px"></div>');
    return vFolder(N, t);
  };
  function top(label, name, extra) { return '<button class="btn s" data-a="pm_up">← Back</button><p class="mk" style="margin-top:14px">' + esc(label) + '</p><h1 style="margin:0 0 6px">' + esc(name) + '</h1>' + (extra || ''); }
  function trail(N) { var sec = CT.sections.filter(function (x) { return x.id === N.sec; })[0]; return [sec ? sec.name : ''].concat(N.path.slice(0, -1).map(function (id) { return NODES[id] ? NODES[id].n.name : ''; })).filter(Boolean).join(' › '); }

  function vRoot(t) {
    var sec = CT.sections.filter(function (s) { return s.id === t; })[0], h = '<p class="mk">Pick a year</p><h1>' + esc(sec ? sec.name : secName(t)) + '</h1>';
    var YR = window.curYr ? window.curYr() : '', yid = YR ? 'y' + (window.YRL.indexOf(YR) + 1) : '';
    if (!YR && window.yrPrompt) return h + window.yrPrompt();
    (sec ? sec.years : []).forEach(function (y) {
      var st = stats(y), has = hasPremade(y);
      h += mrow('data-a="pm_go" data-id="' + y.id + '"', ico('folder', '#e0a030'), esc(y.name), has ? np(st.t, 'topic') : 'Coming soon', has ? '<span class="meta">' + st.p + '%</span>' : '', has ? '<div class="prog"><i style="width:' + st.p + '%"></i></div>' : '');
    });
    var mine = (S.mods[t] || []).filter(function (m) { return !m.pre && !m.at; });
    h += '<h3 style="margin:18px 0 4px">Your own</h3>' + mrow('data-a="pm_mine"', ico('cap', '#5b5bd6'), 'My modules', mine.length ? np(mine.length, 'module or folder') : 'Create your own modules and folders');
    return h;
  }

  function vFolder(N, t) {
    var n = N.n, kids = n.children || [], h = top(trail(N), n.name) + (window.omTour ? omTour.folderTop(n) : '') + (window.omCx ? omCx.folderTop(n) : '');
    if (!kids.length) h += '<div class="empty">Nothing here yet.<br>Content for this folder is coming soon.</div>';
    kids.forEach(function (c) {
      if ((c.type === 'tour' || c.type === 'tourSaved') && window.omTour) { h += omTour.row(c); return; }
      if (c.type === 'cx' && window.omCx) { h += omCx.row(c); return; }
      var st = stats(c), has = hasPremade(c), a, ic, sub;
      if (c.type === 'module' || c.type === 'system') { a = 'data-a="gomod" data-k="' + N.sec + '" data-id="pm_' + c.id + '"'; ic = ico('cap', '#e0559c'); sub = np((c.topics || []).length, 'topic'); }
      else if (c.type === 'guide') { a = 'data-a="pm_go" data-id="' + c.id + '"'; ic = ico('doc', '#18A84F'); sub = np((c.sections || []).length, 'section'); st = { p: 0, t: 0 }; has = true; }
      else if (c.type === 'pcs') { a = 'data-a="pm_go" data-id="' + c.id + '"'; ic = ico('doc', '#5b5bd6'); sub = ''; st = { p: 0 }; has = true; }
      else { a = 'data-a="pm_go" data-id="' + c.id + '"'; ic = ico(c.type === 'exam' ? 'chart' : 'folder', c.type === 'exam' ? '#18A84F' : '#e0a030'); sub = has ? (st.t ? np(st.t, 'topic') : (cntGuides(c) ? np(cntGuides(c), (c.children || []).some(function (k) { return k.type === 'tour'; }) ? 'guided tour' : /^y5-cx/.test(c.id) ? 'section' : 'guide') : '')) : 'Coming soon'; }
      var showSt = has && c.type !== 'pcs' && c.type !== 'guide' && !(st.t === 0 && cntGuides(c));
      h += mrow(a, ic, esc(c.name), sub, showSt ? '<span class="meta">' + st.p + '%</span>' : '', showSt ? '<div class="prog"><i style="width:' + st.p + '%"></i></div>' : '');
    });
    if (hasStudy(n)) h += blocksHtml(n.id, N.sec);
    return h;
  }

  /* guide pages: plain reading material (no topics, no progress) */
  function vGuide(N, t) {
    var n = N.n, h = top(trail(N), n.name, n.intro ? '<p class="meta" style="margin:0 0 8px">' + esc(n.intro) + '</p>' : '');
    (n.sections || []).forEach(function (sec) {
      var plain = '', boxes = '';
      (sec.items || []).forEach(function (it) {
        if (typeof it === 'string') plain += '<li style="margin:6px 0;line-height:1.5">' + esc(it) + '</li>';
        else if (it.tip || it.warn) {
          var w = !!it.warn;
          boxes += '<div style="margin:10px 0 2px;padding:10px 12px;border-radius:12px;line-height:1.5;border-left:4px solid ' + (w ? '#f59e0b' : '#18A84F') + ';background:' + (w ? '#f59e0b1f' : '#18A84F1f') + '"><b style="font-size:.78rem;letter-spacing:.04em;text-transform:uppercase;color:' + (w ? '#b86e00' : '#0d8a3e') + '">' + (w ? 'Important' : 'Pro-tip') + '</b><div style="margin-top:3px">' + esc(it.warn || it.tip) + '</div></div>';
        }
      });
      h += '<div class="card" style="padding:14px 16px"><h3 style="margin:0 0 4px">' + esc(sec.h) + '</h3>' + (plain ? '<ul style="margin:4px 0 0;padding-left:20px">' + plain + '</ul>' : '') + boxes + '</div>';
    });
    return h;
  }

  function vExam2(N, t) {
    var n = N.n, h = top(trail(N), n.name, '<p class="meta" style="margin:0 0 8px">Each system has its topics, plus Practice Presentation, Marking Scheme and Ward Signs.</p>');
    (n.children || []).forEach(function (c) {
      var st = stats(c), s = sysSummary(c.id);
      h += mrow('data-a="gomod" data-k="' + N.sec + '" data-id="pm_' + c.id + '"', ico('chart', '#18A84F'), esc(c.name), sumTxt(s), '<span class="meta">' + st.p + '%</span>', '<div class="prog"><i style="width:' + st.p + '%"></i></div>');
    });
    return h + blocksHtml(n.id, N.sec);
  }

  function vPCs(N, t) {
    var n = N.n, s = pcStats(), pc = s.of ? Math.round(s.d / s.of * 100) : 0;
    var h = top(trail(N), n.name) + '<div class="card" style="margin:10px 0"><h3 style="margin:0 0 4px">PC Journey</h3><p class="meta" style="margin:0 0 8px"><b>' + s.d + '</b> of ' + s.of + ' PCs practiced · <b>' + s.t + '</b> total ' + (s.t === 1 ? 'practice' : 'practices') + '</p><div class="prog"><i style="width:' + pc + '%"></i></div></div>';
    h += '<p class="meta">Take a history for a PC on the ward or anywhere else, then log it here. Listed in the order examiners ask them.</p>';
    (n.items || []).forEach(function (p) {
      var r = pcRec(p.id), c = (r && r.n) || 0;
      h += '<div class="card" style="padding:12px 14px;margin:8px 0"><div class="row" style="align-items:center;gap:10px"><button data-a="pm_trk" data-kind="pc" data-key="' + p.id + '" style="flex:1;min-width:0;text-align:left;background:none;border:0;padding:0;color:inherit;cursor:pointer;font:inherit"><b>' + esc(p.n) + '</b><span style="display:block;margin-top:4px">' + lpill(c) + (c ? ' <span class="pill pg">Practiced ×' + c + '</span>' : '') + '</span></button><button class="btn s p" data-a="pm_trk" data-kind="pc" data-key="' + p.id + '">I’ve done this PC</button></div></div>';
    });
    return h;
  }

  function vMine(t) {
    var list = (S.mods[t] || []).filter(function (m) { return !m.pre && !m.at; });
    var h = '<button class="btn s" data-a="pm_root">← Back</button><p class="mk" style="margin-top:14px">My modules</p><h1>' + secName(t) + '</h1>';
    if (!list.length) h += '<div class="empty">No modules yet in ' + secName(t) + '.<br>Create a module like “Module 232”, or a folder like “Paediatrics” to hold sub-modules.</div>';
    list.forEach(function (mm) {
      if (mm.subs) { h += mrow('data-a="gofold" data-k="' + t + '" data-id="' + mm.id + '"', ico('folder', '#e0a030'), esc(mm.name), np(mm.subs.length, 'sub-module') + ' · ' + np(ftop(mm), 'topic'), '<span class="meta">' + fpct(mm) + '%</span>', '<div class="prog"><i style="width:' + fpct(mm) + '%"></i></div>'); return; }
      h += mrow('data-a="gomod" data-k="' + t + '" data-id="' + mm.id + '"', ico('cap', '#e0559c'), esc(mm.name), (mm.topics.length ? np(mm.topics.length, 'topic') : 'Needs AI setup'), '<span class="meta">' + pct(mm) + '%</span>', '<div class="prog"><i style="width:' + pct(mm) + '%"></i></div>');
    });
    return h + '<div class="row" style="margin-top:8px;gap:8px"><button class="btn p" data-a="newmod">+ New module</button><button class="btn" data-a="newfold">+ New folder</button></div>';
  }

  /* inside a pre-made module: tracked items for exam systems, then the user's own blocks */
  var _vMod = window.vMod;
  window.vMod = function () {
    var h = _vMod(), f = ui.open && findMod(ui.open);
    if (f && f.m.pre) { if (f.m.sys) h += vTracked(f.m); h += blocksHtml(f.m.nid, f.k); }
    return h;
  };
  function item(title, status, btns) {
    return '<div style="padding:12px 0;border-top:1px dashed var(--l)"><b>' + title + '</b><div class="meta" style="margin-top:2px">' + status + '</div><div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">' + btns + '</div></div>';
  }
  function wardFreq(r) {
    var n = r.wn || 0; if (!n) return 'No ward visits yet';
    var ds = (r.wl || []).map(function (l) { return l.d; }).filter(Boolean).sort(), last = ds.length ? fmtD(ds[ds.length - 1]) : '';
    var weeks = 1; if (ds.length) { weeks = Math.max(1, Math.round((new Date(today() + 'T00:00') - new Date(ds[0] + 'T00:00')) / 6048e5)); }
    var rate = Math.round(n / weeks * 10) / 10;
    return np(n, 'visit') + (last ? ' · last ' + last : '') + ' · about ' + rate + ' a week';
  }
  function vTracked(m) {
    var sid = m.sys, r = pxRec(sid) || {}, s = sysSummary(sid), ms = r.ms || {};
    var h = '<div class="card" style="margin-top:12px"><h3 style="margin:0 0 4px">Exam practice</h3><p class="meta" style="margin:0">' + sumTxt(s) + '</p>';
    h += item('Practice Presentation', (r.pn ? 'Presented ' + times(r.pn) : 'Not practiced yet'), '<button class="btn s p" data-a="pm_trk" data-kind="pp" data-key="' + sid + '">Log practice</button>');
    h += item('Marking Scheme', ms.seen ? 'Seen on ' + fmtD(ms.d) : 'Not seen yet', '<button class="btn s' + (ms.seen ? '' : ' p') + '" data-a="pm_ms" data-key="' + sid + '">' + (ms.seen ? 'Change' : 'Mark as seen') + '</button>');
    var wp = r.wp ? (r.wp >= today() ? 'Planned for ' + fmtD(r.wp) : 'Planned for ' + fmtD(r.wp) + ' (did you go?)') : 'No ward date set';
    h += item('Ward Signs', wp + '<br>' + wardFreq(r), '<button class="btn s" data-a="pm_wd" data-key="' + sid + '">' + (r.wp ? 'Change date' : 'Set ward date') + '</button><button class="btn s p" data-a="pm_trk" data-kind="wv" data-key="' + sid + '">I went to the ward</button>');
    return h + '</div>';
  }

  /* ---------- count trackers (PC practices, presentations, ward visits) ---------- */
  var KINDS = {
    pc: { get: pcRec, tot: 'n', logs: 'logs', each: true, title: function (k) { return pcName(k); }, ask: 'How many times did you practise it?', act: 'PC' },
    pp: { get: pxRec, tot: 'pn', logs: 'pl', each: false, title: function (k) { return sysName(k) + ': Practice Presentation'; }, ask: 'How many times did you present?', act: 'presentation' },
    wv: { get: pxRec, tot: 'wn', logs: 'wl', each: true, title: function (k) { return sysName(k) + ': Ward Signs'; }, ask: 'How many ward visits?', act: 'ward visit' }
  };
  function minDate() { var d = new Date(); d.setDate(d.getDate() - CF.backdateDays); return dkey(d); }
  function trkDlg(kind, key) {
    var K = KINDS[kind], r = K.get(key) || {}, n = r[K.tot] || 0, logs = (r[K.logs] || []).slice().sort(function (a, b) { return (b.t || 0) - (a.t || 0); }).slice(0, 40);
    var h = '<h2 style="margin-top:0">' + esc(K.title(key)) + '</h2><p class="meta" style="margin:0 0 4px">Total: <b>' + n + '</b>' + (kind === 'pc' ? ' · ' + lpill(n) : '') + '</p>';
    if (kind === 'pc') { var v = lvl(n); if (v.next) h += '<p class="meta" style="margin:0">' + (v.next[0] - n) + ' more to reach ' + esc(v.next[1]) + '.</p>'; }
    if (kind === 'wv') h += '<p class="meta" style="margin:4px 0 0">' + wardFreq(r) + '</p>';
    h += '<label for="pm_n">' + K.ask + '</label><input id="pm_n" type="number" inputmode="numeric" min="1" max="' + CF.maxPerEntry + '" value="1">';
    h += '<label for="pm_d">When</label><input id="pm_d" type="date" min="' + minDate() + '" max="' + today() + '" value="' + today() + '">';
    if (kind === 'pc') h += '<label for="pm_s">Setting (optional)</label><select id="pm_s"><option value="">Not specified</option>' + CF.pcSettings.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('') + '</select>';
    h += '<div class="row" style="margin-top:14px;gap:8px"><button class="btn g" data-a="pm_trkadd" data-kind="' + kind + '" data-key="' + key + '">' + (kind === 'pc' ? 'Add to my journey' : 'Add') + '</button><button class="btn" data-a="close">Close</button></div>';
    h += '<h3 style="margin:18px 0 4px">History</h3>';
    if (!logs.length) h += '<p class="meta">Nothing logged yet.</p>';
    logs.forEach(function (l) {
      h += '<div class="row" style="align-items:center;gap:8px;padding:6px 0;border-bottom:1px dashed var(--l)"><span style="flex:1;min-width:0">' + esc(fmtD(l.d)) + (l.s ? ' · ' + esc(l.s) : '') + (l.n > 1 ? ' · ×' + l.n : '') + '</span><button class="btn s" data-a="pm_trkdel" data-kind="' + kind + '" data-key="' + key + '" data-id="' + l.id + '" style="color:#c0392b;border-color:#c0392b" aria-label="Delete this log">Delete</button></div>';
    });
    h += '<h3 style="margin:18px 0 4px">Correct the total</h3><p class="meta" style="margin:0 0 6px">Only change this to fix a mistake. Practice XP comes from your dated logs.</p><div class="row" style="gap:8px"><input id="pm_t" type="number" inputmode="numeric" min="0" max="9999" value="' + n + '" style="flex:1"><button class="btn s" data-a="pm_trkfix" data-kind="' + kind + '" data-key="' + key + '">Set total</button></div>';
    dlg(h);
  }
  function goodDate(v) {
    v = v || today(); if (v > today()) v = today();
    if (v < minDate()) { alert('You can log practice from the last ' + CF.backdateDays + ' days.'); return null; }
    return v;
  }
  function trkAdd(kind, key) {
    var K = KINDS[kind], n = Math.max(1, Math.min(CF.maxPerEntry, parseInt(($('#pm_n') || {}).value, 10) || 1)), d = goodDate(($('#pm_d') || {}).value), s = (($('#pm_s') || {}).value || '');
    if (!d) return; var r = K.get(key, true), i;
    if (K.each) { for (i = 0; i < n; i++) { var e = { id: rid(), t: Date.now() + i, d: d }; if (s) e.s = s; r[K.logs].push(e); } }
    else r[K.logs].push({ id: rid(), t: Date.now(), d: d, n: n });
    r[K.tot] = (r[K.tot] || 0) + n;
    logAct('Logged ' + K.act + ': ' + K.title(key) + (n > 1 ? ' ×' + n : ''));
    save();
  }
  function trkDel(kind, key, id) {
    var K = KINDS[kind], r = K.get(key); if (!r) return; var i, l = null;
    for (i = 0; i < r[K.logs].length; i++) if (r[K.logs][i].id === id) { l = r[K.logs][i]; r[K.logs].splice(i, 1); break; }
    if (l) { r[K.tot] = Math.max(0, (r[K.tot] || 0) - (l.n || 1)); save(); }
  }
  function trkFix(kind, key) { var K = KINDS[kind], r = K.get(key, true), v = parseInt(($('#pm_t') || {}).value, 10); if (isNaN(v)) return; r[K.tot] = Math.max(0, Math.min(9999, v)); save(); }

  /* ward date + reminder (uses the app's existing reminder list) */
  function wardReminder(sid) {
    var r = pxRec(sid), id = 'wd:' + sid; S.tr = (S.tr || []).filter(function (x) { return x.id !== id; });
    if (r && r.wp) S.tr.push({ id: id, d: r.wp, t: S.rt || '08:00', b: '0', n: 'Go to the ward: ' + sysName(sid), m: 'Physical examination signs', f: 0 });
  }

  /* ---------- click handling for everything new (runs before the main handler) ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-a^="pm_"]'); if (!el) return;
    e.stopImmediatePropagation(); e.preventDefault();
    var a = el.dataset.a, d = el.dataset, t = ui.tab, p = (t === 'pre' || t === 'clin') ? hp(t) : null;
    if (a === 'pm_go' && p) { p.push(d.id); if (ui.trs) ui.trs[d.id] = -1; if (ui.cxs) ui.cxs[d.id] = -1; }
    else if (a === 'pm_up' && p) { p.pop(); }
    else if (a === 'pm_root' && p) { p.length = 0; ui.fold = null; ui.open = null; }
    else if (a === 'pm_mine' && p) { p.length = 0; p.push('mine'); }
    else if (a === 'pm_trk') { render(); return trkDlg(d.kind, d.key); }
    else if (a === 'pm_trkadd') { trkAdd(d.kind, d.key); render(); return trkDlg(d.kind, d.key); }
    else if (a === 'pm_trkdel') { trkDel(d.kind, d.key, d.id); render(); return trkDlg(d.kind, d.key); }
    else if (a === 'pm_trkfix') { trkFix(d.kind, d.key); render(); return trkDlg(d.kind, d.key); }
    else if (a === 'pm_ms') {
      var ms = (pxRec(d.key) || {}).ms || {};
      return dlg('<h2 style="margin-top:0">Marking Scheme</h2><p class="meta">' + esc(sysName(d.key)) + '</p><label for="pm_md">Date you saw it</label><input id="pm_md" type="date" max="' + today() + '" value="' + esc(ms.d || today()) + '"><div class="row" style="margin-top:16px;gap:8px;flex-wrap:wrap"><button class="btn g" data-a="pm_msok" data-key="' + d.key + '">Mark as seen</button>' + (ms.seen ? '<button class="btn" data-a="pm_msno" data-key="' + d.key + '">Mark as not seen</button>' : '') + '<button class="btn" data-a="close">Cancel</button></div>');
    }
    else if (a === 'pm_msok') { var dv = ($('#pm_md') || {}).value || today(); if (dv > today()) dv = today(); pxRec(d.key, true).ms = { seen: true, d: dv }; save(); $('#dlg').close(); }
    else if (a === 'pm_msno') { pxRec(d.key, true).ms = null; save(); $('#dlg').close(); }
    else if (a === 'pm_wd') {
      var wr = pxRec(d.key) || {};
      return dlg('<h2 style="margin-top:0">Ward visit date</h2><p class="meta">' + esc(sysName(d.key)) + ' signs. I will remind you on the day.</p><label for="pm_wdd">Date I will go to the ward</label><input id="pm_wdd" type="date" min="' + today() + '" value="' + esc(wr.wp && wr.wp >= today() ? wr.wp : '') + '"><div class="row" style="margin-top:16px;gap:8px;flex-wrap:wrap"><button class="btn g" data-a="pm_wdok" data-key="' + d.key + '">Save date</button>' + (wr.wp ? '<button class="btn" data-a="pm_wdclr" data-key="' + d.key + '" style="color:#c0392b;border-color:#c0392b">Clear</button>' : '') + '<button class="btn" data-a="close">Cancel</button></div>');
    }
    else if (a === 'pm_wdok') { var wv = ($('#pm_wdd') || {}).value; if (!wv || wv < today()) { alert('Pick today or a future day.'); return; } pxRec(d.key, true).wp = wv; wardReminder(d.key); save(); $('#dlg').close(); }
    else if (a === 'pm_wdclr') { pxRec(d.key, true).wp = ''; wardReminder(d.key); save(); $('#dlg').close(); }
    else if (a === 'pm_ab') {
      return dlg('<h2 style="margin-top:0">Add block</h2><p class="meta">Your own block of topics. Only you can see it. You can paste your notes into it to build a checklist.</p><label for="pm_bn">Block name</label><input id="pm_bn" placeholder="e.g. My ward notes" autocomplete="off"><div class="row" style="margin-top:16px;gap:8px"><button class="btn p" data-a="pm_abok" data-id="' + d.id + '">Create</button><button class="btn" data-a="close">Cancel</button></div>');
    }
    else if (a === 'pm_abok') {
      var nm = (($('#pm_bn') || {}).value || '').trim(), N = NODES[d.id]; if (!nm || !N) return;
      var nb = { id: rid(), name: nm, topics: [], at: d.id, ub: 1 }; (S.mods[N.sec] = S.mods[N.sec] || []).push(nb);
      logAct('Created block ' + nm); ui.fold = null; ui.open = { k: N.sec, id: nb.id }; S.last = ui.open; ui.ask = null; ui.msg = ''; ui.src = ''; save(); touch(); $('#dlg').close();
    }
    render();
  }, true);

  window.pmInfo = function () { return { CT: CT, NODES: NODES, MODS: MODS }; };
  /* The curriculum tree, for the topic picker in Study buddies (arena.js). */
  window.pmTree = function () { return CT; };
  window.pmShared = function (tid, nid) {
    var out = [];
    for (var i = 0; i < SHARED.length; i++) if (SHARED[i][0] === tid) SHARED[i][1].forEach(function (n) { if (n !== nid && NODES[n] && out.indexOf(NODES[n].n.name) < 0) out.push(NODES[n].n.name); });
    return out;
  };

  boot();
  /* MCQ page for the Learn button (mcq.js + content/mcq.json) */
  try { var mq = document.createElement('script'); mq.src = 'mcq.js'; document.head.appendChild(mq); } catch (e) {}
})();

/* ===== Clinical Exams viewer (same code as cx.js, bundled here so one file is enough) ===== */
/* cx.js
   Fifth Year > Clinical Exams. Curriculum nodes of type "cx" hold cards ("items"). A section opens as a list of cards
   (grouped when items have a "g" label). Tapping a card zooms into it: pictures you can open full screen, and
   drop-down parts: paragraphs (tx), lists (li), tap-to-reveal questions (q) and tick-off checklists (ck).
   Pictures live in content/ (cx-*.jpg); if missing there, content/img/cx/ is tried.
   Ticks are saved in S.cxk[itemId] = { rowIndex: 1 }. */
(function () {
  'use strict';
  if (window.omCx) return; /* already loaded (premade.js includes this code) */
  function e(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function svg(p, sz, x) { return '<svg viewBox="0 0 24 24" width="' + (sz || 22) + '" height="' + (sz || 22) + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (x || '') + '>' + p + '</svg>'; }
  var IC = {
    check: '<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 9l2 2 4-4M8 15.5h8"/>',
    chart: '<path d="M4 4v16h16"/><path d="M7 15l4-4 3 3 5-6"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10.1A4.4 4.4 0 0112 7.3a4.4 4.4 0 017.5 2.6C19.5 15.4 12 20 12 20z"/><path d="M5 12h3l1.5-2.5 2.5 5 1.5-2.5H19"/>',
    tool: '<path d="M14.5 5.5l4 4M4 20l6.5-6.5M12.5 7.5l4 4-6 6-4-4z"/><path d="M15 3l6 6"/>',
    chat: '<path d="M4 5.5h16v10H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.2c2.6.2 4.5 2.4 4.5 5.3"/>',
    steth: '<path d="M6 3v6a4 4 0 008 0V3"/><path d="M10 13v2a5 5 0 0010 0v-3"/><circle cx="20" cy="10" r="2"/>',
    img: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M4 17l5-4.5 3.5 3 3-2.5L20 17"/>',
    chev: '<path d="M9 5l7 7-7 7"/>',
    tick: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    para: '<path d="M4 6h16M4 10h16M4 14h16M4 18h10"/>'
  };
  function src(n) { return 'content/' + n; }
  function im(n, alt, cls) { return '<img class="' + (cls || '') + '" src="' + e(src(n)) + '" alt="' + e(alt || '') + '" loading="lazy" onerror="if(!this.dataset.f){this.dataset.f=1;this.src=\'content/img/cx/' + e(n) + '\'}">'; }
  function st() { S.cxk = S.cxk || {}; ui.cxs = ui.cxs || {}; ui.cxb = ui.cxb || {}; ui.cxr = ui.cxr || {}; }
  function ticks(it) { st(); return S.cxk[it.id] || {}; }
  function ckRows(it) { var n = 0; (it.b || []).forEach(function (b) { (b.ck || []).forEach(function (r) { if (!r.s) n++; }); }); return n; }
  function ckDone(it) { var t = ticks(it), n = 0; for (var k in t) if (t[k]) n++; return n; }
  function css() {
    if (document.getElementById('cx-css')) return;
    var s = document.createElement('style'); s.id = 'cx-css';
    s.textContent = '@keyframes cxZoom{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:none}}@keyframes cxIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}' +
      '.cx-z{animation:cxZoom .28s cubic-bezier(.2,.7,.2,1)}main:has(.cx-zm)>*{animation:cxZoom .26s cubic-bezier(.2,.7,.2,1)}@media (prefers-reduced-motion:reduce){.cx-z,main:has(.cx-zm)>*{animation:none}}' +
      '.cx-hero{border-radius:22px;padding:18px;margin:6px 0 14px;background:var(--card);border:1px solid var(--l);display:flex;gap:14px;align-items:flex-start}.cx-hi{flex:0 0 auto;width:48px;height:48px;border-radius:14px;display:flex;align-items:center;justify-content:center;color:#fff}' +
      '.cx-hero h1{margin:0 0 4px}.cx-hero p{margin:0;line-height:1.5;color:var(--m)}' +
      '.cx-g{margin:18px 2px 6px;font-size:.8rem;letter-spacing:.06em;text-transform:uppercase;color:var(--m)}' +
      '.cx-card{display:flex;gap:12px;align-items:center;width:100%;text-align:left;background:var(--card);border:1px solid var(--l);border-radius:18px;padding:10px 12px;margin:8px 0;font:inherit;color:inherit;cursor:pointer;transition:transform .15s,box-shadow .15s;animation:cxIn .25s ease-out both}' +
      '.cx-card:active{transform:scale(.98)}.cx-th{flex:0 0 auto;width:58px;height:58px;border-radius:12px;overflow:hidden;background:var(--pb);display:flex;align-items:center;justify-content:center;font-weight:800}.cx-th img{width:100%;height:100%;object-fit:cover}' +
      '.cx-card b{display:block;line-height:1.3}.cx-card small{display:block;color:var(--m);margin-top:3px}.cx-mini{height:4px;border-radius:4px;background:var(--l);margin-top:6px;overflow:hidden}.cx-mini i{display:block;height:100%}' +
      '.cx-top{display:flex;justify-content:space-between;align-items:center;gap:8px}.cx-pos{font-weight:700;color:var(--m);font-size:.85rem}' +
      '.cx-strip{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding:4px 2px 10px;margin:6px -2px 4px}.cx-strip button{flex:0 0 auto;scroll-snap-align:start;border:1px solid var(--l);background:#fff;border-radius:14px;overflow:hidden;padding:0;cursor:zoom-in;position:relative}' +
      '.cx-strip img{display:block;height:210px;width:auto;max-width:78vw;object-fit:contain}.cx-strip span{position:absolute;right:6px;bottom:6px;font-size:.7rem;color:#fff;background:#0009;padding:2px 7px;border-radius:999px}' +
      '.cx-acc{border:1px solid var(--l);border-radius:16px;margin:10px 0;background:var(--card);overflow:hidden}.cx-acc.on{border-color:var(--cxc,var(--b))}' +
      '.cx-ah{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:none;border:0;padding:14px 16px;font:inherit;font-weight:700;color:inherit;cursor:pointer}.cx-ah .cx-cv{margin-left:auto;transition:transform .2s;color:var(--m)}.cx-acc.on .cx-cv{transform:rotate(90deg)}' +
      '.cx-ab{padding:0 16px 14px;line-height:1.55;animation:cxIn .2s ease-out}.cx-ab ul{margin:0;padding-left:20px}.cx-ab li{margin:6px 0}.cx-ab p{margin:0}' +
      '.cx-q{border:1px solid var(--l);border-radius:12px;margin:8px 0;overflow:hidden}.cx-qq{display:flex;gap:10px;width:100%;text-align:left;background:none;border:0;padding:11px 12px;font:inherit;font-weight:600;color:inherit;cursor:pointer;line-height:1.45}.cx-qa{padding:0 12px 12px 12px;line-height:1.55;animation:cxIn .18s ease-out}.cx-qa div{background:var(--pb);border-radius:10px;padding:10px 12px}' +
      '.cx-ck{display:flex;gap:10px;align-items:flex-start;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--l);padding:10px 2px;font:inherit;color:inherit;cursor:pointer;line-height:1.45}.cx-ck:first-child{border-top:0}' +
      '.cx-box{flex:0 0 auto;width:24px;height:24px;border-radius:8px;border:2px solid var(--l);display:flex;align-items:center;justify-content:center;margin-top:1px;color:#fff}.cx-ck.on .cx-box{border-color:#18A84F;background:#18A84F}.cx-ck.on .cx-tx{color:var(--m);text-decoration:line-through;text-decoration-color:#18A84F88}' +
      '.cx-mk{display:inline-block;margin-top:3px;font-size:.72rem;font-weight:700;color:var(--b);background:var(--pb);border-radius:999px;padding:1px 8px}.cx-sh{font-size:.74rem;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--m);padding:12px 2px 4px}' +
      '.cx-prog{display:flex;align-items:center;gap:10px;margin:2px 0 6px}.cx-prog .prog{flex:1}' +
      '.cx-nav{display:flex;gap:10px;margin-top:14px}.cx-nav .btn{flex:1}' +
      '#cx-view{position:fixed;inset:0;z-index:960;background:#000;display:flex;flex-direction:column;touch-action:pan-x pan-y pinch-zoom}#cx-view .cx-vi{flex:1;display:flex;align-items:center;justify-content:center;overflow:auto}#cx-view img{max-width:100%;max-height:100%;object-fit:contain}' +
      '#cx-view .cx-vb{display:flex;justify-content:space-between;align-items:center;padding:calc(10px + env(safe-area-inset-top,0px)) 12px 10px;color:#fff}#cx-view button{background:#ffffff22;color:#fff;border:0;border-radius:999px;padding:8px 14px;font:inherit;font-weight:700}' +
      '.cx-soon{text-align:center;padding:30px 18px;border:1.5px dashed var(--l);border-radius:20px;color:var(--m)}';
    document.head.appendChild(s);
  }

  /* ---------- rows and folder tops ---------- */
  function row(c) {
    css(); var n = (c.items || []).length;
    return mrow('data-a="pm_go" data-id="' + c.id + '"', '<span style="display:inline-flex;width:36px;height:36px;border-radius:11px;align-items:center;justify-content:center;color:#fff;background:' + c.color + '">' + svg(IC[c.ic] || IC.check, 20) + '</span>', e(c.name), n ? np(n, 'card') : 'Coming soon', '');
  }
  function folderTop(n) {
    if (n.id === 'y5-cx') { css(); return '<span class="cx-zm"></span><p class="meta" style="margin:-2px 0 12px;line-height:1.5">Everything for your clinical exams, by rotation. Open a rotation, pick a section, then tap a card to zoom in.</p>'; }
    if (/^y5-cx-/.test(n.id)) { css(); return '<span class="cx-zm"></span>'; }
    return '';
  }

  /* ---------- section: list of cards ---------- */
  function vList(n, back) {
    var h = back + '<div class="cx-z"><div class="cx-hero"><span class="cx-hi" style="background:' + n.color + '">' + svg(IC[n.ic] || IC.check, 26) + '</span><div><h1>' + e(n.name) + '</h1><p>' + e(n.intro || '') + '</p></div></div>';
    if (window.omLec && omLec.has(n.id)) { var lp = omLec.pct(n.id); h += '<button class="cx-card" data-a="cx_lec" style="border:1.5px solid ' + n.color + '"><span class="cx-th" style="background:' + n.color + ';color:#fff;font-size:1.6rem">📖</span><span style="flex:1;min-width:0"><b>Road map: learn it step by step</b><small>' + e(n.lecSub || 'Walk through the full guide with checkpoints') + (lp ? ' · ' + lp + '% done' : '') + '</small>' + (lp ? '<span class="cx-mini"><i style="width:' + lp + '%;background:' + n.color + '"></i></span>' : '') + '</span><span style="color:var(--m)">' + svg(IC.chev, 18) + '</span></button>' + ((n.items || []).length ? '<p class="cx-g">Quick cards</p>' : ''); }
    if (!(n.items || []).length) return h + '<div class="cx-soon">' + svg(IC[n.ic] || IC.check, 34) + '<p style="margin:8px 0 0"><b>Coming soon</b><br>' + e(n.empty || 'Content will be added here soon.') + '</p></div></div>';
    var g = null;
    n.items.forEach(function (it, i) {
      if (it.g && it.g !== g) { g = it.g; h += '<p class="cx-g">' + e(g) + '</p>'; }
      var th = it.img && it.img.length ? im(it.img[0], '') : '<span style="color:' + n.color + '">' + (i + 1) + '</span>', rows = ckRows(it), dn = rows ? ckDone(it) : 0;
      h += '<button class="cx-card" data-a="cx_open" data-i="' + i + '" style="animation-delay:' + Math.min(i, 12) * 25 + 'ms"><span class="cx-th">' + th + '</span><span style="flex:1;min-width:0"><b>' + e(it.t) + '</b><small>' + e(it.sub || '') + (it.img && it.img.length > 1 ? ' · ' + it.img.length + ' pictures' : '') + '</small>' +
        (rows ? '<span class="cx-mini"><i style="width:' + Math.round(dn / rows * 100) + '%;background:#18A84F"></i></span>' : '') + '</span><span style="color:var(--m)">' + svg(IC.chev, 18) + '</span></button>';
    });
    return h + '</div>';
  }

  /* ---------- one card ---------- */
  function block(it, b, j, color) {
    var key = it.id + ':' + j, open = ui.cxb[key] != null ? ui.cxb[key] : j === 0, body = '';
    if (open) {
      if (b.tx) body += '<p>' + e(b.tx) + '</p>';
      if (b.li) body += '<ul>' + b.li.map(function (x) { return '<li>' + e(x) + '</li>'; }).join('') + '</ul>';
      if (b.q) b.q.forEach(function (q, k) {
        var rk = key + ':' + k, on = !!ui.cxr[rk];
        body += '<div class="cx-q"><button class="cx-qq" data-a="cx_rev" data-k="' + e(rk) + '" aria-expanded="' + on + '"><span style="color:' + color + '">Q</span><span style="flex:1">' + e(q[0]) + '</span><span class="cx-cv" style="color:var(--m);transform:rotate(' + (on ? 90 : 0) + 'deg)">' + svg(IC.chev, 16) + '</span></button>' + (on ? '<div class="cx-qa"><div>' + e(q[1]) + '</div></div>' : '') + '</div>';
      });
      if (b.ck) {
        var t = ticks(it), idx = 0, tot = b.ck.filter(function (r) { return !r.s; }).length, dn = 0, rows = '';
        b.ck.forEach(function (r, k) {
          if (r.s) { rows += '<div class="cx-sh">' + e(r.s) + '</div>'; return; }
          var on = !!t[j + '.' + k]; if (on) dn++; idx++;
          rows += '<button class="cx-ck' + (on ? ' on' : '') + '" data-a="cx_tick" data-k="' + j + '.' + k + '" aria-pressed="' + on + '"><span class="cx-box">' + (on ? svg(IC.tick, 16) : '') + '</span><span style="flex:1"><span class="cx-tx">' + idx + '. ' + e(r.x) + '</span>' + (r.m ? '<br><span class="cx-mk">' + e(r.m) + '</span>' : '') + '</span></button>';
        });
        body += '<div class="cx-prog"><div class="prog"><i style="width:' + Math.round(dn / tot * 100) + '%;background:#18A84F"></i></div><small class="meta">' + dn + ' of ' + tot + '</small>' + (dn ? '<button class="btn s" data-a="cx_reset" data-j="' + j + '" style="padding:4px 10px">Reset</button>' : '') + '</div>' + rows;
        if (b.ck.some(function (r) { return r.m && /·/.test(r.m); })) body += '<p class="meta" style="margin:8px 0 0;font-size:.78rem">Marks: Not done · Done poorly · Satisfactory · Very good</p>';
      }
      if (b.img) body += '<div class="cx-strip">' + b.img.map(function (x, k) { return '<button data-a="cx_zoom" data-n="' + e(x) + '">' + im(x, b.h) + '<span>Tap to enlarge</span></button>'; }).join('') + '</div>';
    }
    var ic = b.ck ? IC.check : b.q ? IC.chat : b.img ? IC.img : b.li ? IC.list : IC.para;
    return '<div class="cx-acc' + (open ? ' on' : '') + '" style="--cxc:' + color + '"><button class="cx-ah" data-a="cx_acc" data-k="' + e(key) + '" data-o="' + (open ? 1 : 0) + '" aria-expanded="' + open + '"><span style="color:' + color + ';display:inline-flex">' + svg(ic, 18) + '</span>' + e(b.h) + '<span class="cx-cv">' + svg(IC.chev, 18) + '</span></button>' + (open ? '<div class="cx-ab">' + body + '</div>' : '') + '</div>';
  }
  function vItem(n, i, back) {
    var it = n.items[i], h = '<div class="cx-top"><button class="btn s" data-a="cx_list">← ' + e(n.name) + '</button><span class="cx-pos">' + (i + 1) + ' of ' + n.items.length + '</span></div>';
    h += '<div class="cx-z" id="cx-card" style="transform-origin:' + (ui.cxo || '50% 30%') + '">';
    h += '<p class="meta" style="margin:14px 0 2px;font-weight:700;color:' + n.color + '">' + e(it.g || n.name) + '</p><h1 style="margin:0 0 4px">' + e(it.t) + '</h1>' + (it.sub ? '<p class="meta" style="margin:0 0 6px">' + e(it.sub) + '</p>' : '');
    if (it.img && it.img.length) h += '<div class="cx-strip">' + it.img.map(function (x, k) { return '<button data-a="cx_zoom" data-n="' + e(x) + '" data-all="' + e(it.img.join(',')) + '" aria-label="Open picture ' + (k + 1) + '">' + im(x, it.t + ' picture ' + (k + 1)) + '<span>' + (it.img.length > 1 ? (k + 1) + '/' + it.img.length : 'Tap to enlarge') + '</span></button>'; }).join('') + '</div>';
    if (it.n) h += '<p class="meta" style="margin:0 0 6px;font-style:italic;line-height:1.5">' + e(it.n) + '</p>';
    var all = (it.b || []).every(function (b, j) { var k = it.id + ':' + j; return ui.cxb[k] != null ? ui.cxb[k] : j === 0; });
    if ((it.b || []).length > 1) h += '<div style="text-align:right"><button class="btn s" data-a="cx_all" data-v="' + (all ? 0 : 1) + '" style="padding:4px 12px">' + (all ? 'Close all' : 'Open all') + '</button></div>';
    (it.b || []).forEach(function (b, j) { h += block(it, b, j, n.color); });
    h += '<p class="meta" style="margin:12px 2px 0;font-size:.76rem;line-height:1.5">Explanations written with Claude AI from your uploaded materials and standard paediatric teaching. Check them against your slides and seniors.</p></div>';
    h += '<div class="cx-nav"><button class="btn s" data-a="cx_step" data-d="-1"' + (i === 0 ? ' disabled style="opacity:.45"' : '') + '>‹ Previous</button><button class="btn p" data-a="cx_step" data-d="1"' + (i === n.items.length - 1 ? ' disabled style="opacity:.45"' : ' style="background:' + n.color + ';border-color:' + n.color + ';color:#fff"') + '>Next ›</button></div>';
    return back + h;
  }
  function view(N, back) {
    css(); st(); var n = N.n, i = ui.cxs[n.id];
    if (i == null || i < 0 || i >= (n.items || []).length) return vList(n, back);
    return vItem(n, i, '');
  }

  /* ---------- full-screen pictures (swipe between them) ---------- */
  var ZV = null;
  function zoom(list, at) {
    zoomOff(); ZV = { l: list, i: at };
    var z = document.createElement('div'); z.id = 'cx-view'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-label', 'Picture viewer');
    document.body.appendChild(z); zpaint();
    z.addEventListener('click', function (ev) { var b = ev.target.closest('button'); if (!b) return; if (b.dataset.z === 'x') zoomOff(); else zgo(+b.dataset.z); });
    var t0 = null;
    z.addEventListener('touchstart', function (ev) { t0 = ev.touches.length === 1 ? ev.touches[0].clientX : null; }, { passive: true });
    z.addEventListener('touchend', function (ev) { if (t0 == null) return; var dx = ev.changedTouches[0].clientX - t0; t0 = null; if (Math.abs(dx) > 60) zgo(dx < 0 ? 1 : -1); }, { passive: true });
  }
  function zpaint() { var z = document.getElementById('cx-view'); if (!z || !ZV) return; var n = ZV.l[ZV.i]; z.innerHTML = '<div class="cx-vb"><span>' + (ZV.l.length > 1 ? (ZV.i + 1) + ' of ' + ZV.l.length : '') + '</span><span>' + (ZV.l.length > 1 ? '<button data-z="-1" aria-label="Previous picture">‹</button> <button data-z="1" aria-label="Next picture">›</button> ' : '') + '<button data-z="x">Close ✕</button></span></div><div class="cx-vi">' + im(n, 'Picture ' + (ZV.i + 1)) + '</div>'; }
  function zgo(d) { if (!ZV) return; ZV.i = (ZV.i + d + ZV.l.length) % ZV.l.length; zpaint(); }
  function zoomOff() { var z = document.getElementById('cx-view'); if (z) z.remove(); ZV = null; }

  /* ---------- taps ---------- */
  function cur() { var p = ui.hp && ui.hp[ui.tab], id = p && p[p.length - 1], N = id && window.pmInfo ? window.pmInfo().NODES[id] : null; return N && N.n.type === 'cx' ? N.n : null; }
  function step(d) { var n = cur(); if (!n) return; var i = ui.cxs[n.id]; if (i == null || i < 0) return; var j = i + d; if (j < 0 || j >= n.items.length) return; ui.cxs[n.id] = j; ui.cxo = (d > 0 ? '100%' : '0%') + ' 40%'; render(); window.scrollTo(0, 0); }
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest && ev.target.closest('[data-a^="cx_"]'); if (!el) return;
    ev.stopImmediatePropagation(); ev.preventDefault(); st();
    var a = el.dataset.a, n = cur(); if (!n && a !== 'cx_zoom') return;
    if (a === 'cx_open') { var r = el.getBoundingClientRect(); ui.cxo = Math.round((r.left + r.width / 2) / innerWidth * 100) + '% ' + Math.round(Math.min(r.top + r.height / 2, innerHeight) / innerHeight * 60) + '%'; ui.cxs[n.id] = +el.dataset.i; render(); window.scrollTo(0, 0); }
    else if (a === 'cx_list') { ui.cxs[n.id] = -1; render(); window.scrollTo(0, 0); }
    else if (a === 'cx_step') step(+el.dataset.d);
    else if (a === 'cx_acc') { ui.cxb[el.dataset.k] = el.dataset.o !== '1'; render(); }
    else if (a === 'cx_lec') { if (window.omLec) omLec.open(n.id, n.name); }
    else if (a === 'cx_all') { var it = n.items[ui.cxs[n.id]]; (it.b || []).forEach(function (b, j) { ui.cxb[it.id + ':' + j] = el.dataset.v === '1'; }); render(); }
    else if (a === 'cx_rev') { ui.cxr[el.dataset.k] = !ui.cxr[el.dataset.k]; render(); }
    else if (a === 'cx_tick') { var it2 = n.items[ui.cxs[n.id]], t = S.cxk[it2.id] = S.cxk[it2.id] || {}; if (t[el.dataset.k]) delete t[el.dataset.k]; else t[el.dataset.k] = 1; try { save(); } catch (x) {} render(); }
    else if (a === 'cx_reset') { var it3 = n.items[ui.cxs[n.id]], t3 = S.cxk[it3.id] || {}, pre = el.dataset.j + '.'; Object.keys(t3).forEach(function (k) { if (k.indexOf(pre) === 0) delete t3[k]; }); try { save(); } catch (x) {} render(); }
    else if (a === 'cx_zoom') { var l = (el.dataset.all || el.dataset.n).split(','); zoom(l, Math.max(0, l.indexOf(el.dataset.n))); }
  }, true);
  var TX = null;
  document.addEventListener('touchstart', function (ev) { var c = ev.target.closest && ev.target.closest('#cx-card'); TX = c && ev.touches.length === 1 && !ev.target.closest('.cx-strip') ? { x: ev.touches[0].clientX, y: ev.touches[0].clientY } : null; }, { passive: true });
  document.addEventListener('touchend', function (ev) { if (!TX) return; var t0 = TX; TX = null; var c = ev.changedTouches[0], dx = c.clientX - t0.x, dy = c.clientY - t0.y; if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) step(dx < 0 ? 1 : -1); }, { passive: true });
  document.addEventListener('keydown', function (ev) {
    if (document.getElementById('cx-view')) { if (ev.key === 'Escape') zoomOff(); else if (ev.key === 'ArrowRight') zgo(1); else if (ev.key === 'ArrowLeft') zgo(-1); return; }
    if (!cur() || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) return;
    if (ev.key === 'ArrowRight') step(1); else if (ev.key === 'ArrowLeft') step(-1);
  });
  window.omCx = { row: row, view: view, folderTop: folderTop };
})();
