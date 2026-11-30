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
