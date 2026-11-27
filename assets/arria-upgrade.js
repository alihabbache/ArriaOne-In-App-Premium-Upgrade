/* ArriaOne in-app upgrade prototypes: shared engine.
   Simulated plan detection (Basic, Hero, Champion), app shell, contextual upgrade
   prompts (modal, side panel, bottom sheet, popover, docked chat) and three distinct
   upgrade journeys: free trial, business case for an approver, chat with Arria Pilot.
   Fictional plans and features. No network calls. */
(function () {
  'use strict';

  var ORDER = ['basic', 'hero', 'champion'];
  var NAMES = { basic: 'Basic', hero: 'Hero', champion: 'Champion' };
  var PRICE = { basic: 'USD 19 per user per month', hero: 'USD 49 per user per month', champion: 'Contact sales' };
  var PLANS_URL = 'plans.html';

  /* ---------- fictional feature catalogue (single source for dialogs and plans.html) ---------- */
  function F(id, cap, name, min, v) { return { id: id, cap: cap, name: name, min: min, v: v || null }; }
  var FEATURES = [
    F('plan-board', 'Plan', 'Boards, backlog and sprints', 'basic'),
    F('plan-forecast', 'Plan', 'Sprint forecast and capacity planning', 'hero'),
    F('plan-portfolio', 'Plan', 'Cross-team portfolio roadmaps', 'champion'),
    F('arch-map', 'Architect', 'Component map', 'basic'),
    F('arch-impact', 'Architect', 'Change impact analysis', 'hero'),
    F('code-ide', 'Code', 'Browser IDE and dev containers', 'basic', ['Up to 4 vCPU', 'Up to 8 vCPU', 'Up to 16 vCPU']),
    F('code-prebuilt', 'Code', 'Prebuilt dev containers that start in seconds', 'hero'),
    F('ctl-pr', 'Control', 'Repositories and pull requests', 'basic'),
    F('ctl-policy', 'Control', 'Policy-as-code with signed-commit enforcement', 'champion'),
    F('bld-hist', 'Build', 'Build history and logs', 'basic'),
    F('bld-rca', 'Build', 'Failure root cause with Arria Pilot', 'champion'),
    F('tst-res', 'Test', 'Test results and verdicts', 'basic'),
    F('tst-flaky', 'Test', 'Flaky test quarantine', 'champion'),
    F('rel-plan', 'Release', 'Release plans and manual approval', 'basic'),
    F('rel-evidence', 'Release', 'Audit-ready evidence packs', 'champion'),
    F('dep-env', 'Deploy', 'Environments and deploy history', 'basic'),
    F('dep-window', 'Deploy', 'Deploy windows and approvals', 'hero'),
    F('dep-prog', 'Deploy', 'Canary and blue-green with auto-rollback', 'champion'),
    F('obs-dash', 'Observe', 'Service dashboards', 'basic'),
    F('obs-slo', 'Observe', 'SLOs and error budgets', 'hero'),
    F('pilot', 'Arria Pilot', 'Arria Pilot assistant', 'basic', ['20 prompts a month', 'Unlimited prompts', 'Unlimited, with custom runbooks']),
    F('users', 'Platform', 'Users per workspace', 'basic', ['Up to 25', 'Up to 250', 'Unlimited']),
    F('sso', 'Platform', 'Single sign-on (SAML)', 'hero'),
    F('audit', 'Platform', 'Audit log retention', 'basic', ['30 days', '1 year', '7 years']),
    F('support', 'Platform', 'Support', 'basic', ['Community', 'Business hours', '24x7 named engineer'])
  ];
  function val(f, tier) {
    var i = ORDER.indexOf(tier);
    if (f.v) { return f.v[i]; }
    return i >= ORDER.indexOf(f.min);
  }
  function byId(id) { for (var i = 0; i < FEATURES.length; i++) { if (FEATURES[i].id === id) { return FEATURES[i]; } } return null; }

  /* ---------- state ---------- */
  var cfg = null, main = null, KEY = 'arria.proto.';
  var state = { tier: 'basic', stats: { views: 0, clicks: 0, contacts: 0, plans: 0 }, log: [], trial: null };
  var active = null;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } }
  function load() {
    try { var s = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (s) { state = s; } } catch (e) { /* ignore */ }
    var q = new URLSearchParams(location.search).get('tier');
    if (q && NAMES[q]) { state.tier = q; }
  }

  /* ---------- tier helpers ---------- */
  function rank(t) { return ORDER.indexOf(t); }
  function minTier() { return cfg.feature.min; }
  function isLocked() { return rank(state.tier) < rank(minTier()); }
  function targetTier() { return minTier(); }

  var LOCK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill-rule="evenodd" d="M4 7V5a4 4 0 018 0v2h1v8H3V7h1zm2 0h4V5a2 2 0 00-4 0v2z"/></svg>';
  var GEM = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1L1 6l7 9 7-9z"/></svg>';
  function tierTag(t) { return '<span class="tag tag-' + t + '">' + GEM + NAMES[t] + '</span>'; }
  function lockTag(t) { t = t || targetTier(); return '<span class="lock ' + t + '">' + LOCK + NAMES[t] + '<span class="sr-only"> plan feature</span></span>'; }

  /* ---------- analytics ---------- */
  function track(evt, props) {
    var map = { prompt_viewed: 'views', prompt_cta_clicked: 'clicks', contact_sales_submitted: 'contacts', upgrade_request_submitted: 'contacts', upgrade_completed: 'contacts', trial_started: 'contacts', dry_run_started: 'contacts', call_booked: 'contacts', business_case_sent: 'contacts', compare_plans_clicked: 'plans' };
    if (map[evt]) { state.stats[map[evt]]++; }
    var rec = { t: new Date().toISOString().slice(11, 19), evt: evt, tier: state.tier, feature: cfg ? cfg.feature.id : '' };
    for (var k in props) { rec[k] = props[k]; }
    state.log.unshift(rec); state.log = state.log.slice(0, 30);
    save(); renderCtl();
    if (window.console) { console.info('[arria-upgrade]', rec); }
  }

  /* ---------- dialogs ---------- */
  function closeAll() {
    ['au-scrim-el', 'au-pop-el', 'au-dock-el'].forEach(function (id) { var e = document.getElementById(id); if (e) { e.remove(); } });
    if (active && active.ret && document.body.contains(active.ret)) { active.ret.focus(); }
    active = null;
    document.removeEventListener('keydown', onKey, true);
  }
  function onKey(e) {
    var s = document.getElementById('au-scrim-el') || document.getElementById('au-pop-el') || document.getElementById('au-dock-el');
    if (!s) { return; }
    if (e.key === 'Escape') { e.preventDefault(); track('prompt_dismissed', { how: 'escape' }); closeAll(); return; }
    if (e.key !== 'Tab' || s.id === 'au-dock-el') { return; }
    var f = s.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])');
    if (!f.length) { return; }
    var a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }

  function gainTable(o) {
    var cur = state.tier, tgt = o.target || targetTier();
    var rows = FEATURES.filter(function (f) { return !val(f, cur) && val(f, tgt) && val(f, tgt) === true; });
    var h = '<table class="au-cmp"><caption>What you gain moving from ' + NAMES[cur] + ' to ' + NAMES[tgt] + '</caption><thead><tr><th scope="col">Capability</th>' +
      '<th scope="col" class="cur">' + NAMES[cur] + '<small>Your plan</small></th><th scope="col" class="tgt ' + tgt + '">' + NAMES[tgt] + '<small>' + PRICE[tgt] + '</small></th></tr></thead><tbody>';
    rows.forEach(function (f) {
      var focus = f.id === cfg.feature.id;
      h += '<tr><th scope="row" style="' + (focus ? 'font-weight:600' : 'font-weight:400') + '">' + esc(f.cap) + ': ' + esc(f.name) + '</th>' +
        '<td class="cur"><span class="no" aria-hidden="true">&ndash;</span><span class="sr-only">Not included</span></td>' +
        '<td class="tgt ' + tgt + '"><svg width="16" height="16" viewBox="0 0 32 32" fill="#198038" aria-hidden="true"><path d="M13 24L4 15l1.4-1.4L13 21.2 26.6 7.6 28 9z"/></svg><span class="sr-only">Included</span></td></tr>';
    });
    return h + '</tbody></table><p class="au-note">Fictional plans and prices for this prototype.</p>';
  }

  function openDialog(kind, o) {
    closeAll();
    active = { ret: document.activeElement };
    var tgt = o.target || targetTier();
    if (!o.flow && cfg.flow) { o.flow = cfg.flow; }
    var s = document.createElement('div');
    s.id = 'au-scrim-el'; s.className = 'au-scrim ' + kind;
    s.innerHTML = '<div class="au-dlg ' + tgt + '" role="dialog" aria-modal="true" aria-labelledby="au-title" aria-describedby="au-lead"></div>';
    document.body.appendChild(s);
    var d = s.firstChild; o._kind = kind; o._tgt = tgt;
    s.addEventListener('mousedown', function (e) { if (e.target === s) { track('prompt_dismissed', { how: 'scrim' }); closeAll(); } });
    document.addEventListener('keydown', onKey, true);
    if (o.startAt === 'form') { formView(d, o); }
    else if (o.flow && FLOWS[o.flow]) { FLOWS[o.flow](d, o); if (!o.startAt) { track('prompt_viewed', { trigger: o.trigger, format: kind, path: o.flow }); } }
    else { pitchView(d, o); track('prompt_viewed', { trigger: o.trigger, format: kind }); }
  }
  function shell(d, title, body, foot, tgt) {
    d.innerHTML = '<div class="au-head"><div>' + tierTag(tgt) + '<h2 id="au-title" class="au-title" tabindex="-1">' + esc(title) + '</h2></div>' +
      '<button type="button" class="au-x" aria-label="Close"><svg width="20" height="20" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M24 9.4L22.6 8 16 14.6 9.4 8 8 9.4l6.6 6.6L8 22.6 9.4 24l6.6-6.6 6.6 6.6 1.4-1.4-6.6-6.6z"/></svg></button></div>' +
      '<div class="au-body">' + body + '</div><div class="au-foot">' + foot + '</div>';
    d.querySelector('.au-x').addEventListener('click', function () { track('prompt_dismissed', { how: 'close' }); closeAll(); });
    d.querySelector('#au-title').focus();
  }
  function pitchView(d, o) {
    var tgt = o._tgt;
    var body = '<div class="au-path" aria-label="Upgrade path">' + tierTag(state.tier) + '<span class="arrow" aria-hidden="true">&rarr;</span>' + tierTag(tgt) + '</div>' +
      '<p id="au-lead" class="au-lead" style="margin-top:10px">' + esc(o.lead) + '</p>' + (o.preview ? '<div class="au-prev">' + o.preview + '</div>' : '') +
      '<ul class="au-ben">' + o.benefits.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>' +
      (o._kind === 'panel' ? '<p class="au-note">You are on <strong>' + NAMES[state.tier] + '</strong>. ' + NAMES[tgt] + ' is ' + PRICE[tgt].toLowerCase() + '.</p>' : gainTable(o));
    var foot = '<button type="button" class="btn btn-up ' + tgt + '" data-act="contact">Contact sales</button>' +
      '<a class="btn btn-outline" data-act="plans" href="' + PLANS_URL + '" target="_blank" rel="noopener noreferrer">Compare plans<span class="sr-only"> (opens in a new tab)</span></a>' +
      '<span class="sp"></span><button type="button" class="btn btn-ghost" data-act="later">Maybe later</button>';
    shell(d, o.title, body, foot, tgt);
    d.querySelector('[data-act=contact]').addEventListener('click', function () { track('prompt_cta_clicked', { cta: 'contact_sales', trigger: o.trigger }); formView(d, o); });
    d.querySelector('[data-act=plans]').addEventListener('click', function () { track('compare_plans_clicked', { trigger: o.trigger }); });
    d.querySelector('[data-act=later]').addEventListener('click', function () { track('prompt_dismissed', { how: 'maybe_later' }); closeAll(); });
  }
  function formView(d, o) {
    var tgt = o._tgt || o.target || targetTier(); o._tgt = tgt;
    var body = '<p id="au-lead" class="au-lead">Tell us a little about your team. An ArriaOne sales specialist will follow up about moving to ' + NAMES[tgt] + '. This is a prototype: nothing is sent.</p>' +
      '<form id="au-form" novalidate>' +
      '<div class="au-f"><label for="au-name">Full name</label><input id="au-name" autocomplete="name" value="Alex Harper"></div>' +
      '<div class="au-f"><label for="au-email">Work email</label><input id="au-email" type="email" autocomplete="email" value="alex.harper@example.com"><div class="au-err" id="au-email-err" hidden>Enter a valid work email address.</div></div>' +
      '<div class="au-f"><label for="au-users">Users who need ' + NAMES[tgt] + '</label><select id="au-users"><option>1 to 10</option><option>11 to 50</option><option>51 to 250</option><option>251 or more</option></select></div>' +
      '<div class="au-f"><label for="au-msg">What do you want to achieve? (optional)</label><textarea id="au-msg">' + esc(o.formMsg || ('We want ' + cfg.feature.label + ' for our team.')) + '</textarea></div>' +
      '</form><p class="au-note">Current plan: ' + NAMES[state.tier] + '. Requested: ' + NAMES[tgt] + '. Started from: ' + esc(o.trigger) + '.</p>';
    var foot = '<button type="button" class="btn btn-up ' + tgt + '" data-act="send">Request a call</button><button type="button" class="btn btn-ghost" data-act="back">Back</button>';
    shell(d, 'Contact sales', body, foot, tgt);
    d.querySelector('[data-act=back]').addEventListener('click', function () { if (o._back) { o._back(); } else if (o.startAt === 'form') { closeAll(); } else { pitchView(d, o); } });
    d.querySelector('[data-act=send]').addEventListener('click', function () {
      var em = d.querySelector('#au-email'), er = d.querySelector('#au-email-err');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em.value)) { em.setAttribute('aria-invalid', 'true'); em.setAttribute('aria-describedby', 'au-email-err'); er.hidden = false; em.focus(); return; }
      track('contact_sales_submitted', { trigger: o.trigger, seats: d.querySelector('#au-users').value, from: state.tier, to: tgt });
      doneView(d, em.value, tgt);
    });
  }
  function doneView(d, email, tgt) {
    var body = '<div class="au-done" role="status"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2a14 14 0 1014 14A14 14 0 0016 2zm-2 21l-7-7 1.4-1.4L14 20.2l8.6-8.6L24 13z"/></svg><h3>Request received</h3>' +
      '<p class="au-lead">An ArriaOne sales specialist will contact ' + esc(email) + ' about ' + NAMES[tgt] + '. Meanwhile you can compare plans.</p></div>';
    var foot = '<a class="btn btn-outline" data-act="plans" href="' + PLANS_URL + '" target="_blank" rel="noopener noreferrer">Compare plans<span class="sr-only"> (opens in a new tab)</span></a><span class="sp"></span><button type="button" class="btn btn-up ' + tgt + '" data-act="done">Done</button>';
    shell(d, 'Thanks, we will be in touch', body, foot, tgt);
    d.querySelector('[data-act=done]').addEventListener('click', closeAll);
    d.querySelector('[data-act=plans]').addEventListener('click', function () { track('compare_plans_clicked', { trigger: 'confirmation' }); });
  }

  /* ---------- three distinct upgrade journeys ----------
     1 free trial that unlocks immediately, 2 business case sent to the person who signs off,
     3 docked chat with Arria Pilot that ends in a specialist hand-off. */
  var FLOWS = {};
  var CHECK = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2a14 14 0 1014 14A14 14 0 0016 2zm-2 21l-7-7 1.4-1.4L14 20.2l8.6-8.6L24 13z"/></svg>';
  function pathBlock(o) { return '<div class="au-path" aria-label="Upgrade path">' + tierTag(state.tier) + '<span class="arrow" aria-hidden="true">&rarr;</span>' + tierTag(o._tgt) + '</div>'; }
  function leadP(o, txt) { return '<p id="au-lead" class="au-lead" style="margin-top:10px">' + esc(txt || o.lead) + '</p>'; }
  function benList(o) { return '<ul class="au-ben">' + o.benefits.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>'; }
  function stepper(labels, i) {
    return '<ol class="au-steps" aria-label="Progress">' + labels.map(function (l, k) {
      return '<li class="' + (k < i ? 'done' : k === i ? 'cur' : '') + '"' + (k === i ? ' aria-current="step"' : '') + '><span aria-hidden="true">' + (k < i ? '&#10003;' : k + 1) + '</span>' + esc(l) + '</li>';
    }).join('') + '</ol>';
  }
  function plansBtn() { return '<a class="btn btn-outline" data-act="plans" href="' + PLANS_URL + '" target="_blank" rel="noopener noreferrer">Compare plans<span class="sr-only"> (opens in a new tab)</span></a>'; }
  function laterBtn(label) { return '<button type="button" class="btn btn-ghost" data-act="later">' + (label || 'Maybe later') + '</button>'; }
  function upBtn(act, label, tgt) { return '<button type="button" class="btn btn-up ' + tgt + '" data-act="' + act + '">' + label + '</button>'; }
  function doneBlock(title, text) { return '<div class="au-done" role="status">' + CHECK + '<h3>' + esc(title) + '</h3><p id="au-lead" class="au-lead">' + esc(text) + '</p></div>'; }
  function wire(d, o, map) {
    var p = d.querySelector('[data-act=plans]');
    if (p) { p.addEventListener('click', function () { track('compare_plans_clicked', { trigger: o.trigger }); }); }
    var l = d.querySelector('[data-act=later]');
    if (l && !map.later) { l.addEventListener('click', function () { track('prompt_dismissed', { how: 'maybe_later' }); closeAll(); }); }
    Object.keys(map).forEach(function (k) { var e = d.querySelector('[data-act=' + k + ']'); if (e) { e.addEventListener('click', map[k]); } });
  }
  function unlock(t) {
    state.tier = t; save(); renderCtl();
    var sn = document.querySelector('.snack'); if (sn) { sn.remove(); }
    cfg.render(main, api);
  }

  /* 1. Free trial: self-serve, time-boxed, unlocks immediately */
  FLOWS.trial = function (d, o) {
    var tgt = o._tgt, N = NAMES[tgt];
    var body = pathBlock(o) + leadP(o) + (o.preview ? '<div class="au-prev">' + o.preview + '</div>' : '') + benList(o) +
      '<div class="au-callout"><b>Try ' + N + ' free for 14 days</b><ul><li>No card and no call needed</li><li>Everyone in Payments Platform gets ' + N + ' during the trial</li><li>On day 14 your plan returns to ' + NAMES[state.tier] + ' unless you keep ' + N + '. Nothing is deleted.</li></ul></div>';
    shell(d, o.title, body, upBtn('start', 'Start 14-day ' + N + ' trial', tgt) + plansBtn() + '<span class="sp"></span>' + laterBtn(), tgt);
    wire(d, o, {
      start: function () {
        track('prompt_cta_clicked', { cta: 'start_trial', trigger: o.trigger });
        track('trial_started', { trigger: o.trigger, from: state.tier, to: tgt });
        state.trial = { tier: tgt, from: state.tier, days: 14 };
        unlock(tgt);
        shell(d, 'Your ' + N + ' trial has started', doneBlock('14 days of ' + N, cfg.feature.label.charAt(0).toUpperCase() + cfg.feature.label.slice(1) + ' is unlocked for everyone in Payments Platform. A reminder appears on day 12.'),
          upBtn('done', 'Try it now', tgt), tgt);
        wire(d, o, { done: closeAll });
      }
    });
  };
  function renderTrial() {
    var old = document.getElementById('au-trial'); if (old) { old.remove(); }
    var t = state.trial;
    if (!t || rank(state.tier) < rank(t.tier)) { return; }
    var b = document.createElement('div');
    b.id = 'au-trial'; b.className = 'au-trialbar'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Trial status');
    b.innerHTML = '<span><b>' + NAMES[t.tier] + ' trial</b> &middot; ' + t.days + ' days left</span>' +
      '<button type="button" class="btn btn-sm btn-up ' + t.tier + '" data-t="keep">Keep ' + NAMES[t.tier] + '</button><button type="button" class="btn btn-sm btn-outline" data-t="end">End trial</button>';
    document.body.appendChild(b);
    b.addEventListener('click', function (e) {
      var a = e.target.closest('[data-t]'); if (!a) { return; }
      if (a.getAttribute('data-t') === 'keep') {
        track('prompt_cta_clicked', { cta: 'keep_plan', trigger: 'trial_bar' });
        openDialog('modal', { trigger: 'trial_keep', startAt: 'form', target: t.tier, formMsg: 'We want to keep ' + NAMES[t.tier] + ' after our trial ends.' });
      } else {
        var f = t.from; state.trial = null; track('trial_ended', { how: 'user' }); toast('Trial ended. Back on ' + NAMES[f] + '.'); unlock(f);
      }
    });
  }

  /* 2. Share a business case with the person who signs off */
  FLOWS.bizcase = function (d, o) {
    var tgt = o._tgt, N = NAMES[tgt], labels = ['Choose approver', 'Review the case', 'Sent'];
    var c = o._case || (o._case = { who: 0, picks: [true, true, true] });
    var WHO = ['Jordan Ellis, Head of security', 'Sam Okafor, Engineering director', 'Riya Shah, Procurement'];
    var WHY = ['Block unsigned commits and secrets before they reach main', 'Keep a policy history that answers audit questions', 'Stop relying on reviewers to remember the rules'];
    function first() { return WHO[c.who].split(' ')[0]; }
    function choose() {
      var body = stepper(labels, 0) + leadP(o) +
        '<p class="au-note" style="margin:0 0 10px">The person who approves ' + N + ' is usually not the person who feels the problem. Build a one-page case and send it to them.</p>' +
        '<div class="au-f"><label for="au-who">Who signs off?</label><select id="au-who">' + WHO.map(function (w, i) { return '<option value="' + i + '"' + (i === c.who ? ' selected' : '') + '>' + esc(w) + '</option>'; }).join('') + '</select></div>' +
        '<fieldset class="au-opts"><legend>What should the case say?</legend>' + WHY.map(function (w, i) {
          return '<label class="au-opt"><input type="checkbox" name="au-why" value="' + i + '"' + (c.picks[i] ? ' checked' : '') + '><span>' + esc(w) + '</span></label>';
        }).join('') + '</fieldset><div class="au-err" id="au-why-err" hidden>Pick at least one reason.</div>';
      shell(d, o.title, body, upBtn('next', 'Preview the case', tgt) + plansBtn() + '<span class="sp"></span>' + laterBtn(), tgt);
      wire(d, o, { next: function () {
        c.who = +d.querySelector('#au-who').value;
        c.picks = [0, 1, 2].map(function (i) { return d.querySelector('input[name=au-why][value="' + i + '"]').checked; });
        if (!c.picks.some(Boolean)) { d.querySelector('#au-why-err').hidden = false; d.querySelector('input[name=au-why]').focus(); return; }
        track('prompt_cta_clicked', { cta: 'preview_case', trigger: o.trigger });
        preview();
      } });
    }
    function preview() {
      var body = stepper(labels, 1) + leadP(o, 'This is what ' + first() + ' will receive. It links to the plan comparison so they can check the detail.') +
        '<div class="au-doc"><h3>Why Payments Platform needs ' + esc(cfg.feature.label) + '</h3>' +
        '<p><b>Requested by</b> Alex Harper, Checkout team</p><p><b>For</b> ' + esc(WHO[c.who]) + '</p>' +
        '<p><b>Plan change</b> ' + NAMES[state.tier] + ' to ' + N + ' (' + esc(PRICE[tgt]) + ')</p><p><b>Why it matters</b></p><ul>' +
        WHY.filter(function (w, i) { return c.picks[i]; }).map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul><p class="au-note">Sample data for illustration.</p></div>';
      shell(d, 'Review the case', body, upBtn('send', 'Send to ' + esc(first()), tgt) + '<button type="button" class="btn btn-outline" data-act="copy">Copy link</button><button type="button" class="btn btn-ghost" data-act="back">Back</button>', tgt);
      wire(d, o, {
        back: choose,
        copy: function () { track('business_case_link_copied', { trigger: o.trigger }); toast('Link copied (simulated).'); },
        send: function () {
          track('business_case_sent', { trigger: o.trigger, to: first(), reasons: c.picks.filter(Boolean).length });
          shell(d, 'Case sent', stepper(labels, 3) + doneBlock('Sent to ' + WHO[c.who].split(',')[0], 'They get a one-page summary and a link to compare plans. You will be notified when they open it. Sales only contacts you if you or ' + first() + ' ask.'), plansBtn() + '<span class="sp"></span>' + upBtn('done', 'Done', tgt), tgt);
          wire(d, o, { done: closeAll });
        }
      });
    }
    choose();
  };

  /* 3. Chat with Arria Pilot: a docked, non-modal window that ends in a specialist hand-off */
  function openDock(o) {
    closeAll();
    var tgt = o.target || targetTier(), N = NAMES[tgt];
    active = { ret: document.activeElement };
    var Q = [
      { q: 'How many people build, test and release together?', a: ['1 to 10', '11 to 50', '51 or more'] },
      { q: 'What costs you the most time when a build fails?', a: ['Reading build logs', 'Repeating the same failures', 'Handoffs between teams'] },
      { q: 'When do you need this?', a: ['This month', 'This quarter', 'Just exploring'] }
    ];
    var FIX = { 'Reading build logs': 'Root cause reads the logs, test output and linked pull request, then names the failing change.', 'Repeating the same failures': 'Root cause ties repeat failures to the same change, so you fix it once.', 'Handoffs between teams': 'Root cause notifies the author in chat with the evidence attached, so nobody has to chase.' };
    var el = document.createElement('section');
    el.id = 'au-dock-el'; el.className = 'au-dock ' + tgt; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Chat with Arria Pilot');
    el.innerHTML = '<header><span>&#10022; Arria Pilot</span><button type="button" class="au-x" aria-label="Close chat"><svg width="18" height="18" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M24 9.4L22.6 8 16 14.6 9.4 8 8 9.4l6.6 6.6L8 22.6 9.4 24l6.6-6.6 6.6 6.6 1.4-1.4-6.6-6.6z"/></svg></button></header>' +
      '<div class="au-chat" id="au-chat" role="log" aria-live="polite" aria-label="Conversation with Arria Pilot"></div><div class="au-chips" id="au-chips"></div><div class="au-dock-f" id="au-dock-f"></div>' +
      '<footer><a href="' + PLANS_URL + '" target="_blank" rel="noopener noreferrer">Compare plans<span class="sr-only"> (opens in a new tab)</span></a></footer>';
    document.body.appendChild(el);
    document.addEventListener('keydown', onKey, true);
    var box = el.querySelector('#au-chat'), cb = el.querySelector('#au-chips'), ff = el.querySelector('#au-dock-f');
    var msgs = [], chips = [], ans = [], busy = false, stage = 0, handoff = false;
    function draw() {
      box.innerHTML = msgs.map(function (m) { return '<div class="au-msg ' + m.who + '"><span class="who">' + (m.who === 'pilot' ? 'Arria Pilot' : 'You') + '</span>' + esc(m.t) + '</div>'; }).join('') +
        (busy ? '<div class="au-msg pilot typing" aria-hidden="true"><span class="who">Arria Pilot</span>Typing...</div>' : '');
      cb.innerHTML = busy ? '' : chips.map(function (c, i) { return '<button type="button" class="au-chip" data-i="' + i + '">' + esc(c) + '</button>'; }).join('');
      box.scrollTop = box.scrollHeight;
      var f = cb.querySelector('button'); if (f) { f.focus(); }
    }
    function pilot(t, c) {
      busy = true; draw();
      setTimeout(function () { if (!document.body.contains(el)) { return; } busy = false; msgs.push({ who: 'pilot', t: t }); chips = c || []; draw(); if (handoff) { showEmail(); } }, 650);
    }
    function showEmail() {
      ff.innerHTML = '<label for="au-dock-mail">Work email</label><div class="r"><input id="au-dock-mail" type="email" autocomplete="email" value="alex.harper@example.com"><button type="button" class="btn btn-up btn-sm ' + tgt + '" data-send="1">Send summary</button></div><div class="au-err" id="au-dock-err" hidden>Enter a valid work email address.</div>';
      ff.querySelector('#au-dock-mail').focus();
    }
    ff.addEventListener('click', function (e) {
      if (!e.target.closest('[data-send]')) { return; }
      var em = ff.querySelector('#au-dock-mail'), er = ff.querySelector('#au-dock-err');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em.value)) { em.setAttribute('aria-invalid', 'true'); er.hidden = false; em.focus(); return; }
      track('specialist_handoff_requested', { trigger: o.trigger, team: ans[0], pain: ans[1], timing: ans[2] });
      msgs.push({ who: 'you', t: em.value }); ff.innerHTML = ''; handoff = false;
      pilot('Done. A specialist will email ' + em.value + ' within one business day with this summary. You do not need to repeat anything.', ['Close']);
    });
    cb.addEventListener('click', function (e) {
      var b = e.target.closest('[data-i]'); if (!b) { return; }
      var txt = chips[+b.getAttribute('data-i')]; msgs.push({ who: 'you', t: txt }); chips = [];
      if (stage < 3) {
        ans[stage] = txt; stage++;
        if (stage < 3) { pilot(Q[stage].q, Q[stage].a); }
        else { pilot('Thanks. For a team of ' + ans[0] + ' people where "' + ans[1].toLowerCase() + '" is the pain: ' + FIX[ans[1]] + ' That is part of ' + N + '. Timing noted: ' + ans[2].toLowerCase() + '. Want me to bring in a specialist with this summary?', ['Send this to a specialist', 'Not yet']); }
        return;
      }
      if (txt === 'Close') { closeAll(); return; }
      if (txt === 'Not yet') { track('prompt_dismissed', { how: 'chat_not_yet' }); pilot('No problem. I will keep your answers so you do not have to repeat them next time.', ['Close']); return; }
      track('prompt_cta_clicked', { cta: 'send_to_specialist', trigger: o.trigger });
      handoff = true; pilot('Where should the specialist send it?', []);
    });
    el.querySelector('.au-x').addEventListener('click', function () { track('prompt_dismissed', { how: 'close_chat' }); closeAll(); });
    track('prompt_viewed', { trigger: o.trigger, format: 'dock', path: 'chat' });
    msgs.push({ who: 'pilot', t: 'Hi Alex, I am Arria Pilot. ' + (o.lead || '') + ' I can check whether ' + N + ' fits your team. Three quick questions.' });
    msgs.push({ who: 'pilot', t: Q[0].q }); chips = Q[0].a; draw();
  }

  function openPopover(anchor, o) {
    closeAll();
    var tgt = o.target || targetTier();
    active = { ret: anchor };
    var p = document.createElement('div');
    p.id = 'au-pop-el'; p.className = 'au-pop ' + tgt; p.setAttribute('role', 'dialog'); p.setAttribute('aria-labelledby', 'au-pop-t');
    p.innerHTML = tierTag(tgt) + '<h2 id="au-pop-t" tabindex="-1">' + esc(o.title) + '</h2><p>' + esc(o.lead) + '</p>' +
      '<div class="r"><button type="button" class="btn btn-up btn-sm ' + tgt + '" data-act="more">See what you get</button><button type="button" class="btn btn-ghost btn-sm" data-act="later">Not now</button></div>';
    document.body.appendChild(p);
    var r = anchor.getBoundingClientRect();
    var left = Math.min(Math.max(8, r.left), window.innerWidth - 346);
    var top = r.bottom + 8; if (top + 200 > window.innerHeight) { top = Math.max(8, r.top - 208); }
    p.style.left = left + 'px'; p.style.top = top + 'px';
    p.querySelector('#au-pop-t').focus();
    document.addEventListener('keydown', onKey, true);
    track('prompt_viewed', { trigger: o.trigger, format: 'popover' });
    p.querySelector('[data-act=later]').addEventListener('click', function () { track('prompt_dismissed', { how: 'not_now' }); closeAll(); });
    p.querySelector('[data-act=more]').addEventListener('click', function () {
      track('prompt_cta_clicked', { cta: 'see_what_you_get', trigger: o.trigger });
      var ret = anchor; p.remove(); document.removeEventListener('keydown', onKey, true); active = null;
      openDialog('modal', o); active.ret = ret;
    });
    setTimeout(function () {
      document.addEventListener('mousedown', function h(e) {
        var el = document.getElementById('au-pop-el');
        if (!el) { document.removeEventListener('mousedown', h); return; }
        if (!el.contains(e.target)) { document.removeEventListener('mousedown', h); closeAll(); }
      });
    }, 0);
  }

  function toast(msg) {
    var t = document.createElement('div');
    t.className = 'au-toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, 3000);
    setTimeout(function () { t.remove(); }, 3400);
  }

  /* ---------- app shell ---------- */
  var ICON = {
    Overview: 'M2 7l6-5 6 5v7H2zM6 14V9h4v5',
    'Arria Pilot': 'M8 2l1.5 4.5L14 8l-4.5 1.5L8 14l-1.5-4.5L2 8l4.5-1.5z',
    'Trace a change': 'M4 2v6a3 3 0 003 3h5M10 8l3 3-3 3',
    Plan: 'M2 3h12v10H2zM6 3v10M10 3v10',
    Architect: 'M8 1.5l5.5 3v7L8 14.5l-5.5-3v-7zM8 8l5.5-3.5M8 8v6.5M8 8L2.5 4.5',
    Code: 'M5.5 4L2 8l3.5 4M10.5 4L14 8l-3.5 4',
    Control: 'M4 2v8M4 10a2 2 0 100 4 2 2 0 000-4zM12 6a2 2 0 100-4 2 2 0 000 4zM12 6c0 3-8 2-8 4',
    Build: 'M8 2l6 3-6 3-6-3zM2 8l6 3 6-3M2 11l6 3 6-3',
    Test: 'M2 4h7M2 8h7M2 12h4M10 11l2 2 3-4',
    Release: 'M3 3l5 5-5 5M8 3l5 5-5 5',
    Deploy: 'M3 13l3-1 6-6a3 3 0 00-3-3l-6 6zM5 11l-1 3 3-1',
    Observe: 'M2 13h12M3 10l3-3 2 2 4-5',
    Nexus: 'M8 2v11M4 8h8M3 10c0 2 2.5 3 5 3s5-1 5-3',
    'Before vs ArriaOne': 'M2 3h5v10H2zM9 3h5v10H9z'
  };
  function ico(n) { return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + (ICON[n] || ICON.Plan) + '"/></svg>'; }
  function navItem(n, extra) {
    var cur = n === cfg.nav;
    var dot = { Build: 'r', Test: 'y', Release: 'y' }[n];
    return '<button type="button" class="nav' + (n === 'Nexus' ? ' off' : '') + '" data-nav="' + n + '"' + (cur ? ' aria-current="page"' : '') + '>' + ico(n) + n +
      (dot ? '<span class="dot ' + dot + '" aria-hidden="true"></span>' : '') + (n === 'Nexus' ? '<small>Not enabled</small>' : '') + '</button>';
  }
  function buildShell() {
    var bar = document.createElement('div');
    bar.className = 'au-home';
    bar.innerHTML = '<span class="path"><b style="color:#fff">Prototype ' + cfg.num + ' of 3</b><span>' + esc(cfg.path) + (cfg.journey ? ' · Upgrade path: ' + esc(cfg.journey) : '') + '. Illustrative concept, not a committed roadmap.</span></span>' +
      '<button type="button" class="au-reset" id="au-reset">Reset demo</button><a href="index.html"><svg width="14" height="14" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M14 26l1.4-1.4L7.8 17H28v-2H7.8l7.6-7.6L14 6 4 16z"/></svg>Go back to home</a>';
    var app = document.createElement('div');
    app.className = 'app';
    app.innerHTML =
      '<header class="topbar"><span class="brand"><svg width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="#fff" stroke-width="2.2" aria-hidden="true"><path d="M13 7c-2-4-4-5.5-6-5.5a5.5 5.5 0 000 11c2 0 4-1.5 6-5.5s4-5.5 6-5.5a5.5 5.5 0 010 11c-2 0-4-1.5-6-5.5z"/></svg>ArriaOne</span>' +
      '<span class="proj"><b>Payments Platform</b><span>Team: Checkout &middot; All environments</span></span>' +
      '<span class="search"><input type="search" placeholder="Search work items, repos, builds, releases..." aria-label="Search"></span><span class="grow"></span>' +
      '<span class="concept">Concept prototype</span><span class="plan-chip" id="au-chip" data-tier="' + state.tier + '">' + NAMES[state.tier] + ' plan</span>' +
      '<button type="button" class="arria">&#10022; Arria</button><span class="avatar" aria-label="Signed in as Alex Harper">AH</span></header>' +
      '<nav class="side" aria-label="Capabilities"><div class="grp">Stream</div>' + ['Overview', 'Arria Pilot', 'Trace a change'].map(navItem).join('') +
      '<div class="grp">Capabilities</div>' + ['Plan', 'Architect', 'Code', 'Control', 'Build', 'Test', 'Release', 'Deploy', 'Observe', 'Nexus'].map(navItem).join('') +
      '<div class="grp">Concept</div>' + navItem('Before vs ArriaOne') +
      '<div class="foot"><b>One window, one context</b>Payments Platform applied to all 9 capabilities</div></nav>' +
      '<main class="main" id="au-main"></main>';
    document.body.insertBefore(app, document.body.firstChild);
    document.body.insertBefore(bar, document.body.firstChild);
    main = app.querySelector('#au-main');
    bar.querySelector('#au-reset').addEventListener('click', reset);
    app.querySelector('.side').addEventListener('click', function (e) {
      var b = e.target.closest('[data-nav]');
      if (b && b.getAttribute('data-nav') !== cfg.nav) { toast('Prototype: only the ' + cfg.nav + ' page is interactive here.'); }
    });
  }

  /* ---------- demo reset and plan chip ---------- */
  function renderCtl() {
    renderTrial();
    var c = document.getElementById('au-chip'); if (c) { c.textContent = NAMES[state.tier] + ' plan'; c.setAttribute('data-tier', state.tier); }
  }
  function reset() {
    state = { tier: cfg.start, stats: { views: 0, clicks: 0, contacts: 0, plans: 0 }, log: [], trial: null };
    save(); closeAll();
    var sn = document.querySelector('.snack'); if (sn) { sn.remove(); }
    renderCtl(); cfg.render(main, api);
    toast('Demo reset to the ' + NAMES[cfg.start] + ' plan.');
  }
  function setTier(t) {
    state.tier = t; save(); closeAll(); renderCtl();
    var sn = document.querySelector('.snack'); if (sn) { sn.remove(); }
    cfg.render(main, api);
  }

  /* ---------- public API ---------- */
  var api = {
    init: function (c) {
      cfg = c; KEY += c.id; state.tier = c.start;
      load(); buildShell(); renderCtl();
      cfg.render(main, api);
    },
    isLocked: isLocked, tier: function () { return state.tier; }, target: targetTier,
    names: NAMES, price: PRICE, lockTag: lockTag, tierTag: tierTag, esc: esc, ico: ico, LOCK: LOCK,
    modal: function (o) { openDialog('modal', o); },
    panel: function (o) { openDialog('panel', o); },
    sheet: function (o) { openDialog('sheet', o); },
    dock: openDock,
    contact: function (o) { var c = {}; for (var k in o) { c[k] = o[k]; } if (!(c.flow || cfg.flow)) { c.startAt = 'form'; } openDialog('modal', c); },
    popover: openPopover, toast: toast, track: track, close: closeAll,
    rerender: function () { cfg.render(main, api); },
    features: FEATURES, value: val, feature: byId, order: ORDER, plansUrl: PLANS_URL,
    snack: function (html) {
      var old = document.querySelector('.snack'); if (old) { old.remove(); }
      var s = document.createElement('div'); s.className = 'snack'; s.setAttribute('role', 'status'); s.innerHTML = html;
      document.body.appendChild(s); return s;
    }
  };
  window.AU = api;
})();
