/* LOOP-264 prototype: shared upgrade-prompt engine.
   Simulated tier detection, contextual prompts (modal / side panel / popover),
   Contact Sales flow, pricing link, and analytics event log. No network calls. */
(function () {
  'use strict';

  var PRICING = 'https://www.ibm.com/products/devops-loop/pricing';
  var TIERS = { essential: 'Essential', standard: 'Standard', premium: 'Premium' };
  var KEY = 'loop264.proto';
  var state = { tier: 'standard', stats: { views: 0, clicks: 0, contacts: 0, pricing: 0 }, log: [], dismissed: {} };
  var ctx = { surface: 'unknown', capability: 'DORA metrics' };
  var listeners = [];

  function load() {
    try {
      var s = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      if (s) { state = s; }
    } catch (e) { /* storage unavailable: keep in-memory state */ }
    var q = new URLSearchParams(location.search).get('tier');
    if (q && TIERS[q]) { state.tier = q; }
  }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- analytics ---------- */
  function track(evt, props) {
    var map = { prompt_viewed: 'views', prompt_cta_clicked: 'clicks', contact_sales_submitted: 'contacts', pricing_link_clicked: 'pricing' };
    if (map[evt]) { state.stats[map[evt]]++; }
    var rec = { t: new Date().toISOString().slice(11, 19), evt: evt, tier: state.tier, surface: ctx.surface, capability: ctx.capability };
    for (var k in props) { rec[k] = props[k]; }
    state.log.unshift(rec);
    state.log = state.log.slice(0, 30);
    save(); renderPanel();
    if (window.console) { console.info('[LOOP-264 analytics]', rec); }
  }

  /* ---------- tier ---------- */
  function isGated() { return state.tier !== 'premium'; }
  function setTier(t) {
    state.tier = t; save();
    document.documentElement.setAttribute('data-tier', t);
    closeAll();
    renderPanel();
    listeners.forEach(function (fn) { fn(t); });
  }

  /* ---------- comparison table (source: ibm.com/products/devops-loop/pricing + docs licensing page) ---------- */
  var ROWS = [
    ['Plan, Control, Code', 1, 1, 1],
    ['Build, Test, Deploy', 0, 1, 1],
    ['DORA metrics and delivery-risk insights (Measure)', 0, 0, 1],
    ['AI analytics that predict delivery risk', 0, 0, 1],
    ['Release orchestration and metrics-based release gates', 0, 0, 1],
    ['Release readiness reports (audit-ready)', 0, 0, 1]
  ];
  var CHECK = '<svg width="16" height="16" viewBox="0 0 32 32" aria-hidden="true" fill="#198038"><path d="M13 24L4 15l1.4-1.4L13 21.2 26.6 7.6 28 9z"/></svg><span class="sr-only">Included</span>';
  var DASH = '<span class="no" aria-hidden="true">&ndash;</span><span class="sr-only">Not included</span>';
  var DIAMOND = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2L2 12l14 18 14-18z"/></svg>';

  function compareTable() {
    var cur = state.tier;
    function th(k, label, sub) {
      return '<th scope="col" class="' + (cur === k ? 'cur' : (k === 'premium' ? 'prem' : '')) + '">' + label +
        (cur === k ? '<small>Your plan</small>' : '') + (sub ? '<small>' + sub + '</small>' : '') + '</th>';
    }
    var h = '<table class="lu-compare"><caption>What each plan includes</caption><thead><tr><th scope="col">Capability</th>' +
      th('essential', 'Essential', 'USD 25/user/mo') + th('standard', 'Standard', 'USD 150/user/mo') + th('premium', 'Premium', 'Contact sales') +
      '</tr></thead><tbody>';
    ROWS.forEach(function (r) {
      h += '<tr><th scope="row" style="font-weight:400;background:none">' + esc(r[0]) + '</th>' +
        [1, 2, 3].map(function (i, ix) {
          var k = ['essential', 'standard', 'premium'][ix];
          return '<td class="' + (cur === k ? 'cur' : (k === 'premium' ? 'prem' : '')) + '">' + (r[i] ? CHECK : DASH) + '</td>';
        }).join('') + '</tr>';
    });
    return h + '</tbody></table><p class="lu-note">List prices from the public pricing page. Test and Deploy include capabilities that need additional licenses.</p>';
  }

  /* ---------- dialog engine ---------- */
  var active = null; // {scrim, returnFocus}
  function closeAll() {
    ['lu-scrim-el', 'lu-pop-el'].forEach(function (id) { var e = document.getElementById(id); if (e) { e.remove(); } });
    if (active && active.returnFocus && document.body.contains(active.returnFocus)) { active.returnFocus.focus(); }
    active = null;
    document.removeEventListener('keydown', onKey, true);
  }
  function onKey(e) {
    var scrim = document.getElementById('lu-scrim-el') || document.getElementById('lu-pop-el');
    if (!scrim) { return; }
    if (e.key === 'Escape') { e.preventDefault(); track('prompt_dismissed', { how: 'escape' }); closeAll(); return; }
    if (e.key !== 'Tab') { return; }
    var f = scrim.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])');
    if (!f.length) { return; }
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function tag() { return '<span class="tag-premium">' + DIAMOND + 'Premium</span>'; }

  function openDialog(kind, o) {
    closeAll();
    active = { returnFocus: document.activeElement };
    var scrim = document.createElement('div');
    scrim.id = 'lu-scrim-el';
    scrim.className = 'lu-scrim lu-' + kind;
    scrim.innerHTML = '<div class="lu-dialog" role="dialog" aria-modal="true" aria-labelledby="lu-title" aria-describedby="lu-lead"></div>';
    document.body.appendChild(scrim);
    var dlg = scrim.firstChild;
    scrim.addEventListener('mousedown', function (e) { if (e.target === scrim) { track('prompt_dismissed', { how: 'scrim' }); closeAll(); } });
    document.addEventListener('keydown', onKey, true);
    o._kind = kind;
    (o.startAt === 'form' ? formView : pitchView)(dlg, o);
    if (o.startAt !== 'form') { track('prompt_viewed', { trigger: o.trigger, format: kind }); }
  }

  function shell(dlg, headTitle, bodyHtml, footHtml) {
    dlg.innerHTML =
      '<div class="lu-head"><div>' + tag() + '<h2 id="lu-title" class="lu-title" tabindex="-1">' + esc(headTitle) + '</h2></div>' +
      '<button class="lu-x" type="button" aria-label="Close"><svg width="20" height="20" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M24 9.4L22.6 8 16 14.6 9.4 8 8 9.4l6.6 6.6L8 22.6 9.4 24l6.6-6.6 6.6 6.6 1.4-1.4-6.6-6.6z"/></svg></button></div>' +
      '<div class="lu-body">' + bodyHtml + '</div><div class="lu-foot">' + footHtml + '</div>';
    dlg.querySelector('.lu-x').addEventListener('click', function () { track('prompt_dismissed', { how: 'close' }); closeAll(); });
    dlg.querySelector('#lu-title').focus();
  }

  function pitchView(dlg, o) {
    var curName = TIERS[state.tier];
    var body = '<p id="lu-lead" class="lu-lead">' + esc(o.lead) + '</p>' +
      (o.preview || '') +
      '<ul class="lu-benefits">' + o.benefits.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>' +
      (o._kind !== 'panel' ? compareTable() : '<p class="lu-note">You are on the <strong>' + curName + '</strong> plan. Premium adds Measure and Release on top of everything in Standard.</p>');
    var foot = '<button type="button" class="btn btn-primary" data-act="contact">Contact sales</button>' +
      '<a class="btn btn-outline" data-act="pricing" href="' + PRICING + '" target="_blank" rel="noopener noreferrer">View pricing<span class="sr-only"> (opens in a new tab)</span></a>' +
      '<span class="spacer"></span><button type="button" class="btn btn-ghost" data-act="later">Maybe later</button>';
    shell(dlg, o.title, body, foot);
    dlg.querySelector('[data-act=contact]').addEventListener('click', function () { track('prompt_cta_clicked', { cta: 'contact_sales', trigger: o.trigger }); formView(dlg, o); });
    dlg.querySelector('[data-act=pricing]').addEventListener('click', function () { track('pricing_link_clicked', { trigger: o.trigger }); });
    dlg.querySelector('[data-act=later]').addEventListener('click', function () { track('prompt_dismissed', { how: 'maybe_later' }); closeAll(); });
  }

  function formView(dlg, o) {
    var body = '<p id="lu-lead" class="lu-lead">Tell us a little about your team. An IBM sales specialist will follow up about upgrading to Premium. This is a prototype: nothing is sent.</p>' +
      '<form id="lu-form" novalidate>' +
      '<div class="lu-field"><label for="lu-name">Full name</label><input id="lu-name" autocomplete="name" value="Ali Habbache" required></div>' +
      '<div class="lu-field"><label for="lu-email">Work email</label><input id="lu-email" type="email" autocomplete="email" value="alihabbache@ibm.com" required><div class="lu-err" id="lu-email-err" hidden>Enter a valid work email address.</div></div>' +
      '<div class="lu-field"><label for="lu-users">Users who need Premium</label><select id="lu-users"><option>1 to 10</option><option>11 to 50</option><option>51 to 250</option><option>251 or more</option></select></div>' +
      '<div class="lu-field"><label for="lu-msg">What do you want to achieve? (optional)</label><textarea id="lu-msg">I want ' + esc(ctx.capability) + ' for my team.</textarea></div>' +
      '</form><p class="lu-note">Current plan: ' + TIERS[state.tier] + '. Request context: ' + esc(o.trigger) + '.</p>';
    var foot = '<button type="button" class="btn btn-primary" data-act="send">Request a call</button>' +
      '<button type="button" class="btn btn-ghost" data-act="back">Back</button>';
    shell(dlg, 'Contact IBM sales', body, foot);
    dlg.querySelector('[data-act=back]').addEventListener('click', function () { pitchView(dlg, o); });
    dlg.querySelector('[data-act=send]').addEventListener('click', function () {
      var em = dlg.querySelector('#lu-email'), err = dlg.querySelector('#lu-email-err');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em.value)) {
        em.setAttribute('aria-invalid', 'true'); em.setAttribute('aria-describedby', 'lu-email-err'); err.hidden = false; em.focus(); return;
      }
      track('contact_sales_submitted', { trigger: o.trigger, seats: dlg.querySelector('#lu-users').value });
      doneView(dlg, em.value);
    });
  }

  function doneView(dlg, email) {
    var body = '<div class="lu-done" role="status"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2a14 14 0 1014 14A14 14 0 0016 2zm-2 21l-7-7 1.4-1.4L14 20.2l8.6-8.6L24 13z"/></svg>' +
      '<h3>Request received</h3><p class="lu-lead">An IBM sales specialist will contact ' + esc(email) + ' about Premium. In the meantime, you can compare plans on the pricing page.</p></div>';
    var foot = '<a class="btn btn-outline" data-act="pricing" href="' + PRICING + '" target="_blank" rel="noopener noreferrer">View pricing<span class="sr-only"> (opens in a new tab)</span></a>' +
      '<span class="spacer"></span><button type="button" class="btn btn-primary" data-act="done">Done</button>';
    shell(dlg, 'Thanks, we will be in touch', body, foot);
    dlg.querySelector('[data-act=done]').addEventListener('click', closeAll);
    dlg.querySelector('[data-act=pricing]').addEventListener('click', function () { track('pricing_link_clicked', { trigger: 'confirmation' }); });
  }

  /* ---------- popover (lightweight, anchored) ---------- */
  function openPopover(anchor, o) {
    closeAll();
    active = { returnFocus: anchor };
    var p = document.createElement('div');
    p.id = 'lu-pop-el'; p.className = 'lu-pop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-labelledby', 'lu-pop-t');
    p.innerHTML = tag() + '<h2 id="lu-pop-t" tabindex="-1">' + esc(o.title) + '</h2><p>' + esc(o.lead) + '</p>' +
      '<div class="row"><button type="button" class="btn btn-primary btn-sm" data-act="more">Learn more</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-act="later">Not now</button></div>';
    document.body.appendChild(p);
    var r = anchor.getBoundingClientRect();
    var left = Math.min(Math.max(8, r.left), window.innerWidth - 336);
    var top = r.bottom + 8; if (top + 190 > window.innerHeight) { top = Math.max(8, r.top - 198); }
    p.style.left = left + 'px'; p.style.top = top + 'px';
    p.querySelector('#lu-pop-t').focus();
    document.addEventListener('keydown', onKey, true);
    track('prompt_viewed', { trigger: o.trigger, format: 'popover' });
    p.querySelector('[data-act=later]').addEventListener('click', function () { track('prompt_dismissed', { how: 'not_now' }); closeAll(); });
    p.querySelector('[data-act=more]').addEventListener('click', function () {
      track('prompt_cta_clicked', { cta: 'learn_more', trigger: o.trigger });
      var ret = anchor; p.remove(); document.removeEventListener('keydown', onKey, true); active = null;
      openDialog('modal', o); active.returnFocus = ret;
    });
    setTimeout(function () {
      document.addEventListener('mousedown', function h(e) {
        var el = document.getElementById('lu-pop-el');
        if (!el) { document.removeEventListener('mousedown', h); return; }
        if (!el.contains(e.target)) { document.removeEventListener('mousedown', h); closeAll(); }
      });
    }, 0);
  }

  /* ---------- return-to-home bar ---------- */
  function mountHome() {
    var b = document.createElement('div');
    b.className = 'lu-home';
    b.innerHTML = '<a href="index.html"><svg width="14" height="14" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M14 26l1.4-1.4L7.8 17H28v-2H7.8l7.6-7.6L14 6 4 16z"/></svg>Go back to home</a><span class="lu-home-t">Prototype. Not a roadmap.</span>';
    document.body.insertBefore(b, document.body.firstChild);
  }

  /* ---------- toast ---------- */
  function toast(msg) {
    var t = document.createElement('div');
    t.className = 'lu-toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, 3200);
    setTimeout(function () { t.remove(); }, 3600);
  }

  /* ---------- prototype control panel ---------- */
  function mountPanel() {
    var d = document.createElement('aside');
    d.className = 'lu-proto'; d.setAttribute('aria-label', 'Prototype controls');
    d.innerHTML = '<button type="button" class="tg" aria-expanded="true">Prototype controls: LOOP-264<span aria-hidden="true">&#9662;</span></button><div class="in">' +
      '<fieldset><legend>Simulated tenant tier</legend>' +
      Object.keys(TIERS).map(function (k) { return '<label><input type="radio" name="lu-tier" value="' + k + '"' + (state.tier === k ? ' checked' : '') + '>' + TIERS[k] + '</label>'; }).join('') +
      '</fieldset><div class="lu-stats" aria-label="Engagement metrics"><div><b id="s-v">0</b>views</div><div><b id="s-c">0</b>clicks</div><div><b id="s-p">0</b>pricing</div><div><b id="s-s">0</b>contacts</div></div>' +
      '<ul class="lu-log" id="lu-log" aria-label="Analytics event log" aria-live="polite"></ul>' +
      '<button type="button" class="reset">Reset session</button></div>';
    document.body.appendChild(d);
    var tg = d.querySelector('.tg');
    tg.addEventListener('click', function () { var m = d.classList.toggle('min'); tg.setAttribute('aria-expanded', String(!m)); });
    d.addEventListener('change', function (e) { if (e.target.name === 'lu-tier') { setTier(e.target.value); } });
    d.querySelector('.reset').addEventListener('click', function () { state.stats = { views: 0, clicks: 0, contacts: 0, pricing: 0 }; state.log = []; state.dismissed = {}; save(); renderPanel(); listeners.forEach(function (fn) { fn(state.tier); }); });
  }
  function renderPanel() {
    var s = state.stats, set = function (id, v) { var e = document.getElementById(id); if (e) { e.textContent = v; } };
    set('s-v', s.views); set('s-c', s.clicks); set('s-p', s.pricing); set('s-s', s.contacts);
    var l = document.getElementById('lu-log');
    if (l) {
      l.innerHTML = state.log.length ? state.log.slice(0, 8).map(function (r) { return '<li>' + r.t + ' ' + esc(r.evt) + (r.trigger ? ' [' + esc(r.trigger) + ']' : '') + '</li>'; }).join('') : '<li>No events yet</li>';
    }
    var r = document.querySelector('input[name=lu-tier][value=' + state.tier + ']'); if (r) { r.checked = true; }
  }

  /* ---------- public API ---------- */
  window.LoopUpgrade = {
    init: function (c) {
      load(); ctx = c;
      document.documentElement.setAttribute('data-tier', state.tier);
      mountHome(); mountPanel(); renderPanel();
    },
    dora: function (small) {
      return '<div class="dora-grid" role="group" aria-label="DORA metrics for LoopOne (sample data)">' +
        [['Deployment frequency', '4.2 / week', 'high', 'High'], ['Lead time for changes', '1.8 days', 'elite', 'Elite'],
         ['Change failure rate', '3.1%', 'elite', 'Elite'], ['Time to restore service', '2.4 hrs', 'high', 'High']]
        .map(function (m) { return '<div class="dora-tile"><div class="l">' + m[0] + '</div><div class="v">' + m[1] + '</div><span class="lvl ' + m[2] + '">' + m[3] + '</span></div>'; }).join('') + '</div>' +
        (small ? '' : '<div class="dora-row"><div class="card"><h3>Delivery trend (8 weeks)</h3><div class="body"><svg viewBox="0 0 400 110" width="100%" height="110" role="img" aria-label="Deployment frequency trending up over eight weeks"><polyline fill="none" stroke="#0f62fe" stroke-width="3" points="10,90 66,80 122,84 178,62 234,55 290,40 346,32 390,22"/><line x1="10" y1="100" x2="390" y2="100" stroke="#c6c6c6"/></svg></div></div>' +
        '<div class="card"><h3>Predicted delivery risk</h3><div class="body risk"><b style="font-size:20px;font-weight:400">Low (22%)</b><div class="meter"><i></i></div><span class="sample">AI analytics flag 2 changes likely to slip the next release.</span></div></div></div>') +
        '<p class="sample">Sample data for illustration.</p>';
    },
    isGated: isGated,
    tier: function () { return state.tier; },
    onTierChange: function (fn) { listeners.push(fn); },
    openModal: function (o) { openDialog('modal', o); },
    openPanel: function (o) { openDialog('panel', o); },
    openSheet: function (o) { openDialog('sheet', o); },
    openContact: function (o) { var c = {}; for (var k in o) { c[k] = o[k]; } c.startAt = 'form'; openDialog('modal', c); },
    toast: toast,
    openPopover: openPopover,
    track: track,
    isDismissed: function (k) { return !!state.dismissed[k]; },
    dismiss: function (k) { state.dismissed[k] = 1; save(); track('banner_dismissed', { trigger: k }); },
    diamond: DIAMOND,
    pricing: PRICING
  };
})();
