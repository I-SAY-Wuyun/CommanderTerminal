/* Helldivers Tactical Command — UI controller. */
(function () {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const num = new Intl.NumberFormat('en-US');
  const COLORS = {
    humans: '#4cc2ff', terminids: '#d7a52e', automaton: '#e04a3b', illuminate: '#a27bde', unknown: '#8b8a71'
  };
  const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  const APP = {
    state: null,
    settings: {},
    features: {},
    modules: [],
    history: [],
    autostart: false,
    version: '1.0.0',
    booted: false,
    activeView: 'command',
    map: null,
    miniClock: null,
    grandClock: null,
    widgetClock: null,
    widgetModule: 'hd2',
    widgetPane: 'mo',
    widgetAlert: null,
    events: null,
    evPrimary: {},
    evCollapsed: readCollapsed(),
    evPickerGame: '',
    mode: 'widget',
    alertQueue: [],
    alertOpen: false,
    seenAlertIds: new Set(),
    lastRenderedFetch: null,
    selectedPlanet: null,
    pendingPayloads: [],
    refreshBusy: false
  };

  /* ── utilities ──────────────────────────────────────────────────────── */
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function compact(value) {
    const n = Number(value || 0);
    if (Math.abs(n) >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'B';
    if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
    if (Math.abs(n) >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return num.format(Math.round(n));
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function duration(seconds) {
    let s = Math.max(0, Math.floor(Number(seconds) || 0));
    const d = Math.floor(s / 86400); s %= 86400;
    const h = Math.floor(s / 3600); s %= 3600;
    const m = Math.floor(s / 60); s %= 60;
    if (d > 0) return `${d}D ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  function remaining(expiresAt, fallbackSeconds) {
    if (expiresAt) {
      const t = Date.parse(expiresAt);
      if (Number.isFinite(t)) return Math.max(0, (t - Date.now()) / 1000);
    }
    return Number(fallbackSeconds) || 0;
  }
  function localTime(iso, withDate = false) {
    if (!iso) return '--:--:--';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '--:--:--';
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    if (!withDate) return `${hh}:${mm}:${ss}`;
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} ${hh}:${mm}`;
  }
  function dateLabel(d) {
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  }
  function timezoneLabel() {
    const offset = -new Date().getTimezoneOffset();
    const sign = offset >= 0 ? '+' : '-';
    const hh = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0');
    const mm = String(Math.abs(offset) % 60).padStart(2, '0');
    return `UTC${sign}${hh}:${mm}`;
  }
  function toast(message, type = '') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    $('#toast-layer').appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 350); }, 3600);
  }
  function apiReady() {
    return !!(window.pywebview && window.pywebview.api);
  }
  async function callApi(name, ...args) {
    if (!apiReady()) throw new Error('bridge not ready');
    return window.pywebview.api[name](...args);
  }
  function ownerColor(planet) {
    return COLORS[(planet && planet.owner && planet.owner.key) || 'unknown'] || COLORS.unknown;
  }

  /* ── boot ───────────────────────────────────────────────────────────── */
  function boot() {
    if (APP.booted) return;
    APP.booted = true;
    initClocks();
    APP.map = new window.GalaxyMap({
      stage: $('#map-stage'), canvas: $('#galaxy-map'), tooltip: $('#map-tooltip'), readout: $('#map-readout'),
      onSelect: (planet) => { APP.selectedPlanet = planet; renderDossier(planet); }
    });
    bindEvents();
    tickClock();
    setInterval(tickClock, 250);
    setInterval(tickCountdowns, 1000);
    setInterval(pollState, 15000);
    bootData();
  }

  async function bootData() {
    let payload = null;
    for (let attempt = 0; attempt < 12; attempt += 1) {
      try {
        if (!apiReady()) throw new Error('bridge not ready');
        payload = await callApi('bootstrap');
        break;
      } catch (err) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
    if (!payload) {
      finishBoot();
      toast('数据链桥接失败，请查看日志。', 'error');
      return;
    }
    APP.settings = payload.settings || {};
    APP.features = payload.features || {};
    APP.modules = payload.modules || [];
    APP.autostart = !!payload.autostart;
    APP.version = payload.version || APP.version;
    APP.events = payload.events || null;
    try { APP.evPrimary = JSON.parse(localStorage.getItem('ev.primary') || '{}') || {}; } catch (err) { APP.evPrimary = {}; }
    APP.mode = payload.mode === 'expanded' ? 'expanded' : 'widget';
    APP.history = payload.history || [];
    applySettings();
    if (payload.state) {
      APP.state = payload.state;
      renderAll();
    }
    finishBoot();
    if (payload.error) toast('数据源暂时不可用，正在使用缓存。', 'error');
    APP.pendingPayloads.forEach((p) => receive(p));
    APP.pendingPayloads.forEach((p) => receive(p));
    APP.pendingPayloads = [];
  }

  function finishBoot() {
    renderClockMeta();
    try {
      setWidgetModule(localStorage.getItem('hd2.widgetModule') || 'hd2', false);
      setWidgetPane(localStorage.getItem('hd2.widgetPane') || 'mo', false);
    } catch (err) {
      setWidgetModule('hd2', false);
      setWidgetPane('mo', false);
    }
    applyModules();
    renderModuleNav();
    renderEventBoard();
    setTimeout(() => {
      $('#boot').classList.add('is-done');
      applyMode(APP.mode);
      setTimeout(() => {
        $('#boot').style.display = 'none';
        if (APP.state && APP.mode === 'expanded') toast('战术指挥终端已上线 // UPLINK ESTABLISHED');
      }, 650);
    }, 250);
  }

  // The whole window takes the active program's palette: HD2 is a dark amber
  // surface, the shell modules are paper white. Mixing both at once looked like
  // two applications stacked together.
  function applyModuleTheme(module) {
    document.body.classList.toggle('hd2-theme', module === 'hd2');
  }

  function applyMode(mode) {
    APP.mode = mode === 'expanded' ? 'expanded' : 'widget';
    const expanded = APP.mode === 'expanded';
    document.body.classList.toggle('mode-expanded', expanded);
    document.body.classList.toggle('mode-widget', !expanded);
    $('#widget').classList.toggle('is-hidden', expanded);
    $('#app').classList.toggle('is-hidden', !expanded);
    const layout = $('.layout');
    if (layout) layout.dataset.program = VIEW_MODULE[APP.activeView] === 'hd2' ? 'hd2' : '';
    applyModuleTheme(VIEW_MODULE[APP.activeView] || APP.widgetModule);
    if (expanded && APP.map) {
      setTimeout(() => APP.map.setVisible(APP.activeView === 'map'), 80);
    }
    renderWidget();
  }

  async function expandApp() {
    try {
      await callApi('expand');
    } catch (err) { /* backend may already be resizing */ }
    applyMode('expanded');
  }

  async function collapseApp() {
    try {
      await callApi('collapse');
    } catch (err) { /* noop */ }
    applyMode('widget');
  }

  function startDrag(event) {
    if (event) event.preventDefault();
    if (!apiReady()) return;
    callApi('start_drag').catch(() => {});
  }

  /* ── clocks ─────────────────────────────────────────────────────────── */
  function initClocks() {
    APP.miniClock = window.Nixie.create($('#mini-nixie'), 4, { flicker: true });
    APP.grandClock = window.Nixie.create($('#grand-nixie'), 6, { flicker: true });
    APP.widgetClock = window.Nixie.create($('#widget-nixie'), 6, { flicker: false });
    $('#clock-zone').textContent = timezoneLabel();
    $('#grand-zone').textContent = timezoneLabel();
  }

  function tickClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    if (APP.miniClock) APP.miniClock.update(`${hh}${mm}`);
    if (APP.grandClock) APP.grandClock.update(`${hh}${mm}${ss}`);
    if (APP.widgetClock) APP.widgetClock.update(`${hh}${mm}${ss}`);
    $('#top-clock').textContent = `${hh}:${mm}`;
    $('#clock-date').textContent = dateLabel(now);
    $('#clock-weekday').textContent = WEEKDAYS[now.getDay()];
    $('#grand-date').textContent = dateLabel(now);
    $('#grand-week').textContent = WEEKDAYS[now.getDay()];
    const wDate = $('#w-date');
    if (wDate) {
      wDate.textContent = dateLabel(now);
      $('#w-week').textContent = WEEKDAYS[now.getDay()];
    }
    const uptime = Math.floor((Date.now() - (window.__HD2_BOOT_TS || Date.now())) / 1000);
    $('#grand-uptime').textContent = duration(uptime);
  }

  function renderClockMeta() {
    $('#version-label').textContent = `V${APP.version}`;
    $('#grand-war').textContent = (APP.state && APP.state.war && APP.state.war.id) || '801';
    $('#clock-zone').textContent = timezoneLabel();
    $('#grand-zone').textContent = timezoneLabel();
  }

  /* ── events ─────────────────────────────────────────────────────────── */
  function bindEvents() {
    $$('.mod').forEach((card) => card.addEventListener('click', () => showView(card.dataset.target || MODULE_VIEWS[card.dataset.mod] || 'command')));
    $$('.subnav-tab').forEach((tab) => tab.addEventListener('click', () => showView(tab.dataset.view)));
    $$('[data-go-view]').forEach((btn) => btn.addEventListener('click', () => showView(btn.dataset.goView)));
    $('#refresh-btn').addEventListener('click', refreshData);
    const evRefresh = $('#ev-refresh');
    if (evRefresh) evRefresh.addEventListener('click', refreshEvents);
    const evView = $('#view-events');
    if (evView) {
      evView.addEventListener('click', (event) => {
        const add = event.target.closest('[data-ev-add]');
        if (add) { APP.evPickerGame = add.dataset.evAdd; renderEventPicker(); return; }
        const region = event.target.closest('[data-ev-toggle-region]');
        if (region) { evToggleRegion(region.dataset.evToggleRegion); return; }
        const pick = event.target.closest('[data-ev-pick]');
        if (pick) { evToggleWatch(pick.dataset.evGame, pick.dataset.evPick); return; }
        const unpin = event.target.closest('[data-ev-unpin]');
        if (unpin) { event.stopPropagation(); evToggleWatch(unpin.dataset.evGame, unpin.dataset.evUnpin); return; }
        const target = event.target.closest('[data-ev-target]');
        if (target) { evSetPrimary(target.dataset.evGame, target.dataset.evTarget); return; }
        if (event.target.closest('[data-ev-close]')) { APP.evPickerGame = ''; renderEventPicker(); }
      });
      evView.addEventListener('change', (event) => {
        const input = event.target.closest('#ev-roster-file');
        if (input && input.files && input.files[0]) evImportRoster(input.files[0]);
      });
    }
    $('#shortcut-btn').addEventListener('click', createShortcut);
    $('#map-zoom-in').addEventListener('click', () => APP.map && APP.map.zoomBy(1.25));
    $('#map-zoom-out').addEventListener('click', () => APP.map && APP.map.zoomBy(0.8));
    $('#map-fit').addEventListener('click', () => APP.map && APP.map.fit());
    $('#autostart-switch').addEventListener('click', () => toggleAutostart());
    $('#alerts-switch').addEventListener('click', () => toggleSetting('alerts_enabled', !APP.settings.alerts_enabled, '事件告警'));
    $('#focus-switch').addEventListener('click', () => toggleSetting('alert_focus', !APP.settings.alert_focus, '告警置顶'));
    $('#collapse-btn').addEventListener('click', collapseApp);
    $('#hide-btn').addEventListener('click', () => callApi('hide_to_tray').catch(() => {}));
    $('#settings-btn').addEventListener('click', openSettings);
    $('#widget-refresh').addEventListener('click', (event) => { event.stopPropagation(); refreshData(); });
    $('#widget-settings').addEventListener('click', (event) => { event.stopPropagation(); openSettings(); });
    $('#widget-expand').addEventListener('click', (event) => { event.stopPropagation(); expandApp(); });
    $('#widget-hide').addEventListener('click', (event) => { event.stopPropagation(); callApi('hide_to_tray').catch(() => {}); });
    $('#widget-refresh').addEventListener('dblclick', (event) => event.stopPropagation());
    $$('.wmod').forEach((tab) => tab.addEventListener('click', (event) => {
      event.stopPropagation();
      setWidgetModule(tab.dataset.wmod, true);
    }));
    $$('.wsub-tab').forEach((tab) => tab.addEventListener('click', (event) => {
      event.stopPropagation();
      setWidgetPane(tab.dataset.wsub, true);
    }));
    bindSettings();
    $('#widget-grip').addEventListener('pointerdown', (event) => {
      event.stopPropagation();
      APP._suppressClickUntil = Date.now() + 1200;
    });
    window.addEventListener('pointerup', () => { APP._suppressClickUntil = Date.now() + 350; });
    $('#widget').addEventListener('click', (event) => {
      if (Date.now() < (APP._suppressClickUntil || 0)) return;
      if (event.target.closest('button') || event.target.closest('#widget-grip')) return;
      expandApp();
    });
    document.addEventListener('keydown', (event) => {
      if (event.target && /INPUT|TEXTAREA/.test(event.target.tagName)) return;
      const keys = { '1': 'command', '2': 'map', '3': 'intel', '4': 'clock', '5': 'events', '6': 'notes' };
      if (keys[event.key]) showView(keys[event.key]);
      if (event.key.toLowerCase() === 'r') refreshData();
      if (event.key === 'Escape') {
        if ($('#settings-modal').classList.contains('is-open')) closeSettings();
        else closeAlert();
      }
    });
  }

  function bindSettings() {
    $('#settings-close').addEventListener('click', closeSettings);
    $('#settings-done').addEventListener('click', closeSettings);
    $('#settings-scrim').addEventListener('click', closeSettings);
    $$('#setting-zorder .seg').forEach((btn) => {
      btn.addEventListener('click', () => setZorder(btn.dataset.zorder));
    });
    const range = $('#opacity-range');
    let timer = 0;
    range.addEventListener('input', () => {
      const value = clamp(Number(range.value) || 100, 35, 100);
      APP.settings.window_opacity = value;
      $('#opacity-value').textContent = `${value}%`;
      clearTimeout(timer);
      timer = setTimeout(() => {
        callApi('set_setting', 'window_opacity', value).catch(() => toast('透明度设置失败。', 'error'));
      }, 60);
    });
  }

  function openSettings() {
    applySettings();
    $('#settings-modal').classList.add('is-open');
    $('#settings-modal').setAttribute('aria-hidden', 'false');
    setTimeout(() => $('#settings-close').focus(), 30);
  }

  function closeSettings() {
    $('#settings-modal').classList.remove('is-open');
    $('#settings-modal').setAttribute('aria-hidden', 'true');
  }

  function showView(name) {
    APP.activeView = name;
    const module = VIEW_MODULE[name] || 'hd2';
    $$('.mod').forEach((card) => card.classList.toggle('is-active', card.dataset.mod === module));
    $$('.subnav-tab').forEach((tab) => tab.classList.toggle('is-active', tab.dataset.view === name));
    const subnav = $('#hd2-subnav');
    if (subnav) subnav.hidden = module !== 'hd2';
    // Everything below the parent chrome belongs to the active program, so the
    // whole workspace (rail + views) switches palette with it.
    const layout = $('.layout');
    if (layout) layout.dataset.program = module === 'hd2' ? 'hd2' : '';
    applyModuleTheme(module);
    $$('[data-view-panel]').forEach((panel) => panel.classList.toggle('is-active', panel.dataset.viewPanel === name));
    if (name === 'events') renderEventBoard();
    if (name === 'map' && APP.map) {
      setTimeout(() => APP.map.setVisible(true), 50);
    } else if (APP.map) {
      APP.map.setVisible(false);
    }
  }

  /* ── data flow ──────────────────────────────────────────────────────── */
  window.HD2 = {
    receive(payload) {
      if (!APP.booted) { APP.pendingPayloads.push(payload); return; }
      if (!payload) return;
      if (payload.type === 'state' && payload.state) {
        const changed = !APP.state || payload.state.fetched_at !== APP.state.fetched_at;
        APP.state = payload.state;
        if (payload.history) APP.history = payload.history;
        renderAll();
        if (changed && payload.error) toast('数据链中断，显示最近缓存。', 'error');
      } else if (payload.type === 'events') {
        APP.events = payload.data || null;
        renderEventBoard();
        renderModuleNav();
      } else if (payload.type === 'alerts') {
        if (payload.history) APP.history = payload.history;
        renderIntel();
        enqueueAlerts(payload.alerts || []);
      }
    },
    setMode(mode) {
      applyMode(mode);
    },
    trayAction(action) {
      if (action === 'expand') expandApp();
      else if (action === 'collapse') collapseApp();
      else if (action === 'refresh') refreshData();
      else if (action === 'quit') callApi('quit').catch(() => {});
      else if (typeof action === 'string' && action.indexOf('zorder:') === 0) setZorder(action.slice(7));
    },
    expand() { expandApp(); },
    collapse() { collapseApp(); },
    refresh() { refreshData(); },
    quit() { callApi('quit').catch(() => {}); }
  };

  async function pollState() {
    if (!apiReady()) return;
    try {
      const payload = await callApi('get_state');
      if (!payload) return;
      if (payload.state && (!APP.state || payload.state.fetched_at !== APP.state.fetched_at)) {
        APP.state = payload.state;
        renderAll();
      }
      if (payload.history) APP.history = payload.history;
      if (payload.error !== undefined) APP.lastError = payload.error;
    } catch (err) { /* bridge can be transiently busy */ }
  }

  async function refreshData() {
    if (!apiReady() || APP.refreshBusy) return;
    APP.refreshBusy = true;
    const btn = $('#refresh-btn');
    btn.disabled = true;
    btn.textContent = '↻ 同步中…';
    try {
      await callApi('refresh');
      toast('正在请求最高指挥部数据……');
      setTimeout(async () => {
        await pollState();
        APP.refreshBusy = false;
        btn.disabled = false;
        btn.innerHTML = '<span>↻</span> 刷新数据';
      }, 2600);
    } catch (err) {
      APP.refreshBusy = false;
      btn.disabled = false;
      btn.innerHTML = '<span>↻</span> 刷新数据';
      toast('刷新请求失败。', 'error');
    }
  }

  /* ── render ─────────────────────────────────────────────────────────── */
  function renderAll() {
    if (!APP.state) return;
    renderShell();
    renderRail();
    renderMajorOrder();
    renderEvents();
    renderDispatches();
    renderIntel();
    renderTicker();
    renderClockMeta();
    renderWidget();
    if (APP.map) APP.map.setData(APP.state);
    if (APP.selectedPlanet) {
      const fresh = (APP.state.planets || []).find((p) => p.index === APP.selectedPlanet.index);
      if (fresh) { APP.selectedPlanet = fresh; renderDossier(fresh); }
    } else {
      renderDossierOverview();
    }
    updateCountdowns();
  }

  function renderShell() {
    const state = APP.state;
    const source = state.source || {};
    const status = source.status || 'OFFLINE';
    const dot = $('#uplink-dot');
    dot.className = 'dot ' + (status === 'LIVE' ? 'is-live' : (status === 'CACHED' || status === 'ARCHIVE') ? 'is-warn' : 'is-off');
    $('#source-name').textContent = (source.name || 'OFFLINE').replace(/\s*\/\/\s*CACHE$/, '');
    $('#last-sync').textContent = localTime(state.fetched_at);
    const endpoint = source.endpoint || '';
    $('#uplink').title = [
      `数据源: ${source.name || 'UNKNOWN'}`,
      endpoint ? `主端点: ${endpoint}` : '',
      source.secondary ? `辅助源: ${source.secondary}` : '',
      source.official_endpoint ? `官方端点: ${source.official_endpoint}` : '',
      source.latency_ms ? `延迟: ${source.latency_ms} ms` : '',
      source.error ? `错误: ${source.error}` : ''
    ].filter(Boolean).join('\n');
    const error = source.error || APP.lastError;
    $('#error-label').textContent = error ? 'UPLINK ERROR' : '';
    $('#error-label').title = error || '';
  }

  function renderRail() {
    const war = APP.state.war || {};
    const stats = APP.state.stats || {};
    $('#stat-players').textContent = compact(war.players || 0);
    $('#stat-planets').textContent = `${war.human_planets || 0}/${war.total_planets || 0}`;
    $('#stat-events').textContent = String(war.active_events || 0).padStart(2, '0');
    $('#stat-kills').textContent = compact(stats.kills || war.kills || 0);
    $('#stat-missions').textContent = compact(stats.missions_won || war.missions_won || 0);
    const integrity = war.total_planets ? (war.human_planets / war.total_planets) * 100 : 0;
    $('#stat-integrity').textContent = `${integrity.toFixed(1)}%`;
    $('#stat-integrity-bar').style.width = `${integrity.toFixed(1)}%`;
    $('#stat-war').textContent = war.id || APP.state.source.war_id || '801';
    $('#stat-accuracy').textContent = `${stats.accuracy || war.accuracy || 0}%`;
    $('#stat-impact').textContent = Number(stats.impact || war.impact || 0).toFixed(3);
    $('#poll-label').textContent = `AUTO REFRESH ${APP.settings.poll_seconds || 60}S`;
    $('#version-label').textContent = `V${APP.version}`;
  }

  function renderWatchStatus() {
    if (!APP.state) return;
    const source = APP.state.source || {};
    const war = APP.state.war || {};
    const status = source.status || 'OFFLINE';
    const dot = $('#w-dot');
    if (dot) dot.className = 'dot ' + (status === 'LIVE' ? 'is-live' : (status === 'CACHED' || status === 'ARCHIVE') ? 'is-warn' : 'is-off');
    const sourceEl = $('#w-source');
    if (sourceEl) sourceEl.textContent = status;
    const players = $('#w-players');
    if (players) players.textContent = compact(war.players || 0);
  }

  const WIDGET_MODULES = ['hd2', 'notes', 'events'];
  const WIDGET_PANES = ['mo', 'clock'];

  // The widget mirrors the desktop shell: HD2 is one module beside notes and
  // events, and its own 战况/时钟 pages live in a nested sub-rail.
  function setWidgetModule(name, persist) {
    const mod = WIDGET_MODULES.indexOf(name) >= 0 ? name : 'hd2';
    APP.widgetModule = mod;
    $$('.wmod').forEach((el) => el.classList.toggle('is-active', el.dataset.wmod === mod));
    const sub = $('#wsub');
    if (sub) sub.hidden = mod !== 'hd2';
    // The shell is 司令终端 (blue/white); HD2 carries its own legacy palette.
    const stage = $('.widget-stage');
    if (stage) stage.dataset.program = mod === 'hd2' ? 'hd2' : '';
    applyModuleTheme(mod);
    setWidgetPane(mod === 'hd2' ? APP.widgetPane : mod, false);
    if (persist) {
      try { localStorage.setItem('hd2.widgetModule', mod); } catch (err) { /* storage may be unavailable */ }
    }
  }

  function setWidgetPane(name, persist) {
    const pane = WIDGET_PANES.indexOf(name) >= 0 ? name : 'mo';
    APP.widgetPane = pane;
    const active = APP.widgetModule === 'hd2' ? pane : APP.widgetModule;
    $$('.wsub-tab').forEach((el) => el.classList.toggle('is-active', el.dataset.wsub === pane));
    $$('.widget-pane').forEach((el) => el.classList.toggle('is-active', el.dataset.wpane === active));
    if (persist) {
      try { localStorage.setItem('hd2.widgetPane', pane); } catch (err) { /* storage may be unavailable */ }
    }
  }

  // Notes/events ship in a later build; the shell only reflects the feature flags
  // the backend reports, so turning a flag on is a data change, not a UI change.
  function applyModules() {
    ['notes', 'events'].forEach((key) => {
      const enabled = !!APP.features[key];
      $$(`[data-wmod="${key}"]`).forEach((el) => el.classList.toggle('is-offline', !enabled));
      $$(`[data-stub-title="${key}"]`).forEach((el) => { el.textContent = enabled ? '模块待接线' : '模块未启用'; });
      $$(`[data-stub-sub="${key}"]`).forEach((el) => { el.textContent = enabled ? '地基就绪 // 业务待接入' : '等待接线'; });
      $$(`[data-module-state="${key}"]`).forEach((el) => { el.textContent = enabled ? 'READY' : 'OFFLINE'; });
    });
  }

  /* ── parent shell modules ─────────────────────────────────────────────
     The shell owns three peer modules: the HD2 tactical terminal, the events
     countdown and notes. HD2 is a module now, not the parent: its four pages
     sit behind its own subnav, so it never outranks the other two slots. */
  const KIND_LABELS = { war: '战况', esports: '赛事', season: '赛季' };
  const MODULE_VIEWS = { hd2: 'command', events: 'events', notes: 'notes' };
  const VIEW_MODULE = { command: 'hd2', map: 'hd2', intel: 'hd2', clock: 'hd2', events: 'events', notes: 'notes' };

  function moduleAccent(module) {
    const accent = String((module && module.accent) || '');
    return /^#[0-9a-f]{3,8}$/i.test(accent) ? accent : '#4cc2ff';
  }

  function moduleKinds(module) {
    const kinds = (module && module.kinds) || [];
    const labels = kinds.map((kind) => KIND_LABELS[kind] || String(kind).toUpperCase()).filter(Boolean);
    return labels.length ? labels.join(' / ') : 'MODULE';
  }

  function moduleState(module) {
    if (module && module.available && module.enabled) return { key: 'online', label: 'ONLINE', dot: 'is-live' };
    if (module && module.available) return { key: 'idle', label: 'STANDBY', dot: 'is-warn' };
    return { key: 'standby', label: 'STANDBY', dot: 'is-off' };
  }

  // Header module cards: HD2 reports its own readiness from the registry, the
  // two shell modules report from their feature flags, so the header never
  // promises a page that cannot render yet.
  function renderModuleNav() {
    const hd2 = (APP.modules || []).find((module) => module.id === 'hd2');
    const live = !!(hd2 && hd2.available && hd2.enabled);
    const evGames = (APP.events && APP.events.games) || [];
    const evItems = evGames.reduce((sum, game) => sum + (game.items || []).length, 0);
    const evFresh = evGames.some((game) => game.status === 'fresh' || game.status === 'cache');
    const events = !APP.features.events
      ? { label: 'STANDBY', dot: 'is-off' }
      : evItems
        ? (evFresh ? { label: 'ONLINE', dot: 'is-live' } : { label: '离线赛历', dot: 'is-warn' })
        : { label: 'READY', dot: 'is-warn' };
    const states = {
      hd2: live ? { label: 'ONLINE', dot: 'is-live' } : { label: 'STANDBY', dot: 'is-off' },
      events,
      notes: APP.features.notes ? { label: 'READY', dot: 'is-warn' } : { label: 'STANDBY', dot: 'is-off' }
    };
    $$('.mod').forEach((card) => {
      const state = states[card.dataset.mod] || states.hd2;
      const host = card.querySelector('[data-mod-state]');
      if (host) {
        host.innerHTML = `<i class="dot ${state.dot}"></i>${state.label}`;
        host.classList.toggle('is-online', state.label === 'ONLINE');
      }
    });
    renderModuleSources();
  }

  // The placeholder views are not empty shells: they list the registered game
  // modules that will feed them, so the roadmap is visible from the UI itself.
  function renderModuleSources() {
    const targets = [
      ['#notes-sources', (module) => ((module.kinds || []).indexOf('season') >= 0)],
      ['#events-sources', (module) => ((module.kinds || []).indexOf('esports') >= 0)]
    ];
    targets.forEach(([selector, predicate]) => {
      const host = $(selector);
      if (!host) return;
      const rows = (APP.modules || []).filter(predicate).map((module) => {
        const state = moduleState(module);
        return `<div class="source-row is-${state.key}" style="--accent:${moduleAccent(module)}">
          <span class="source-name">${esc(module.cn)} <b>${esc(module.name)}</b></span>
          <span class="source-meta">${esc(moduleKinds(module))}</span>
          <span class="source-state"><i class="dot ${state.dot}"></i>${state.label}</span>
        </div>`;
      });
      host.innerHTML = rows.length
        ? rows.join('')
        : '<div class="source-empty mono">NO SOURCE MODULE // 无来源模块</div>';
    });
  }

  /* ── events module ──────────────────────────────────────────────────── */
  const EVENT_STATUS = {
    fresh: '在线', cache: '缓存', stale: '缓存', backoff: '限流等待', offline: '离线', builtin: '离线赛历', idle: '待同步'
  };

  function evDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '--';
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${mm}.${dd}`;
  }

  function evShort(value) {
    const delta = Math.floor((new Date(value).getTime() - Date.now()) / 1000);
    if (!Number.isFinite(delta)) return '—';
    if (delta <= 0) return 'LIVE';
    const days = Math.floor(delta / 86400);
    const hours = Math.floor((delta % 86400) / 3600);
    if (days > 0) return `${days}D ${hours}H`;
    const minutes = Math.floor((delta % 3600) / 60);
    return `${hours}H ${minutes}M`;
  }

  function evRemaining(value) {
    const delta = Math.floor((new Date(value).getTime() - Date.now()) / 1000);
    if (!Number.isFinite(delta)) return '--:--:--';
    if (delta <= 0) return 'LIVE';
    return duration(delta);
  }

  function evItem(item, accent) {
    const live = item.status === 'live';
    const state = item.status === 'ended' ? '已结束' : live ? '进行中' : '倒计时';
    return `<div class="ev-item" style="--ev-accent:${esc(accent || '#4cc2ff')}">
      <div class="ev-title${live ? ' is-live' : ''}">${esc(item.title)}</div>
      <div class="ev-count${live ? ' is-live' : ''}" ${live || item.status === 'ended' ? '' : `data-ev-start="${esc(item.start_utc)}"`}>${live ? 'LIVE' : item.status === 'ended' ? '已结束' : evRemaining(item.start_utc)}</div>
      <div class="ev-sub">${esc(state)} · ${evDate(item.start_utc)} → ${evDate(item.end_utc)}${item.city ? ' · ' + esc(item.city) : ''}${item.country ? ', ' + esc(item.country) : ''}</div>
      <div class="ev-sub">${esc(item.source || '')}${item.url ? ` · <a href="${esc(item.url)}" target="_blank" rel="noopener">赛程页</a>` : ''}</div>
    </div>`;
  }

  function readCollapsed() {
    try {
      const raw = JSON.parse(localStorage.getItem('ev.collapsed') || '[]');
      return Array.isArray(raw) ? raw.map(String) : [];
    } catch (err) { return []; }
  }

  function evToggleRegion(region) {
    const index = APP.evCollapsed.indexOf(region);
    if (index >= 0) APP.evCollapsed.splice(index, 1);
    else APP.evCollapsed.push(region);
    try { localStorage.setItem('ev.collapsed', JSON.stringify(APP.evCollapsed)); } catch (err) { /* noop */ }
    const group = document.querySelector(`.ev-pick-group[data-ev-region="${region.replace(/"/g, '\\"')}"]`);
    if (group) group.classList.toggle('is-collapsed', index < 0);
  }

  function evTag(game, target, primary) {
    const short = target.starts_in === null ? '—' : evShort(target.start_utc);
    return `<span class="ev-tag${primary ? ' is-primary' : ''}">
      <button class="ev-tag-main" data-ev-target="${esc(target.id)}" data-ev-game="${esc(game.id)}" title="设为主倒计时">
        <i class="ev-tag-kind">${target.kind === 'team' ? '队' : '赛'}</i>
        <span class="ev-tag-label">${esc(target.label)}</span>
        <span class="ev-tag-count" data-ev-start="${esc(target.start_utc)}" data-ev-short="1">${esc(short)}</span>
      </button>
      <button class="ev-tag-x" data-ev-unpin="${esc(target.id)}" data-ev-game="${esc(game.id)}" title="取消关注">×</button>
    </span>`;
  }

  function evCard(game) {
    const items = game.items || [];
    const accent = game.accent || '#4cc2ff';
    const chip = EVENT_STATUS[game.status] || game.status || '—';
    const targets = game.targets || [];
    const watch = game.watch || [];
    const primaryId = APP.evPrimary[game.id];
    const primary = targets.find((target) => target.id === primaryId)
      || targets.find((target) => target.kind === 'event')
      || targets[0]
      || null;
    let hero;
    if (primary) {
      const live = (primary.starts_in !== null && primary.starts_in <= 0);
      hero = `<div class="ev-primary">
        <div class="ev-primary-row">
          <span class="ev-primary-label">${primary.kind === 'team' ? 'TEAM NEXT MATCH' : 'NEXT EVENT'}</span>
          <span class="ev-primary-kind">${primary.kind === 'team' ? '队伍' : '赛事'}</span>
        </div>
        <div class="ev-primary-title">${esc(primary.label)}</div>
        <div class="ev-count ev-primary-count${live ? ' is-live' : ''}" ${live ? '' : `data-ev-start="${esc(primary.start_utc)}"`}>${live ? 'LIVE' : evRemaining(primary.start_utc)}</div>
        <div class="ev-primary-sub">${primary.kind === 'event'
          ? `${evDate(primary.start_utc)} → ${evDate(primary.end_utc)}${primary.city ? ' · ' + esc(primary.city) : ''}`
          : `${evDate(primary.start_utc)} · ${esc(primary.sub || '')}`}</div>
      </div>`;
    } else {
      hero = `<div class="ev-primary is-empty"><b>赛历待公布</b><span>${esc(game.error ? '数据源暂不可达，稍后刷新重试。' : '尚未发布新的赛程。')}</span></div>`;
    }
    const tags = watch.map((target) => evTag(game, target, primary && target.id === primary.id)).join('');
    const follow = watch.length
      ? `<button class="ev-watch-add is-quiet" data-ev-add="${esc(game.id)}">+ 继续关注</button>`
      : `<button class="ev-watch-add" data-ev-add="${esc(game.id)}">+ 关注队伍 / 赛事</button>`;
    return `<section class="ev-card" style="--ev-accent:${esc(accent)}" data-ev-card="${esc(game.id)}">
      <header class="ev-card-head">
        <div class="ev-game">${esc(game.cn || game.name)}<b>${esc(game.name)}</b></div>
        <div class="ev-chip ${game.status === 'offline' ? '' : 'is-online'}">${esc(chip)}</div>
      </header>
      ${hero}
      <div class="ev-watch">
        <span class="ev-watch-label">关注</span>
        <div class="ev-watch-tags">${tags}</div>
        ${follow}
      </div>
    </section>`;
  }

  function evPickerTargets(game) {
    const targets = game.targets || [];
    const events = targets.filter((target) => target.kind === 'event');
    const teams = targets.filter((target) => target.kind === 'team');
    const row = (target) => {
      const pinned = (game.watch || []).some((item) => item.id === target.id);
      return `<button class="ev-pick${pinned ? ' is-on' : ''}" data-ev-pick="${esc(target.id)}" data-ev-game="${esc(game.id)}">
        <i class="ev-tag-kind">${target.kind === 'team' ? '队' : '赛'}</i>
        <span class="ev-pick-label">${esc(target.label)}</span>
        <span class="ev-pick-sub">${esc(target.kind === 'team' ? (target.sub || '') : evDate(target.start_utc))}</span>
        <span class="ev-pick-mark">${pinned ? '已关注' : '+'}</span>
      </button>`;
    };
    const groups = [];
    if (events.length) groups.push(`<div class="ev-pick-group"><b>赛事</b>${events.map(row).join('')}</div>`);
    if (teams.length) {
      const byRegion = new Map();
      teams.forEach((team) => {
        const region = team.region || '其他';
        if (!byRegion.has(region)) byRegion.set(region, []);
        byRegion.get(region).push(team);
      });
      byRegion.forEach((rows, region) => {
        const collapsed = APP.evCollapsed.includes(region);
        groups.push(`<div class="ev-pick-group${collapsed ? ' is-collapsed' : ''}" data-ev-region="${esc(region)}">
          <button class="ev-pick-region" data-ev-toggle-region="${esc(region)}" title="展开 / 收起 ${esc(region)}">
            <span>${esc(region)}</span><b>${rows.length}</b><i>▾</i>
          </button>
          <div class="ev-pick-rows">${rows.map(row).join('')}</div>
        </div>`);
      });
    }
    if (!groups.length) groups.push(`<div class="ev-pick-empty">还没有可关注的队伍或赛事：队伍名单会自动从 ${game.id === 'r6' ? 'r6esports.com 全球排名' : 'lolesports.com'} 同步，随「刷新赛程」更新。</div>`);
    return groups.join('');
  }

  function renderEventPicker() {
    const box = $('#ev-picker');
    if (!box) return;
    const gameId = APP.evPickerGame;
    const game = ((APP.events && APP.events.games) || []).find((item) => item.id === gameId);
    if (!gameId || !game) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = `<div class="ev-scrim" data-ev-close="1"></div>
      <div class="ev-pick-dialog">
        <div class="ev-pick-head">
          <div><b>${esc(game.cn || game.name)}</b><span>选择要挂到卡片上的倒计时</span></div>
          <button class="ev-pick-close" data-ev-close="1">×</button>
        </div>
        <div class="ev-pick-body">${evPickerTargets(game)}</div>
        <div class="ev-pick-foot">
          <span>队伍名单自动同步自 ${game.id === 'r6' ? 'r6esports.com 全球排名' : 'lolesports.com'}，随「刷新赛程」更新；如自动源长期不可用，可导入 Liquipedia Portal:Teams 存档作备用。</span>
          <label class="ev-pick-import">导入名单页面<input type="file" id="ev-roster-file" accept=".html,.htm"></label>
        </div>
      </div>`;
  }

  async function evImportRoster(file) {
    if (!file || !apiReady()) { toast('桥接未就绪，稍后再试。', 'error'); return; }
    try {
      const html = await file.text();
      const payload = await callApi('import_roster', APP.evPickerGame, html);
      if (payload && payload.games) { APP.events = payload; renderEventBoard(); }
      toast('队伍名单已导入并按赛区分组。', 'ok');
    } catch (err) {
      toast('导入失败：请确认文件是 Liquipedia 的 Portal:Teams 页面存档。', 'error');
    }
  }

  function evSetPrimary(gameId, targetId) {
    APP.evPrimary[gameId] = targetId;
    try { localStorage.setItem('ev.primary', JSON.stringify(APP.evPrimary)); } catch (err) { /* private mode */ }
    renderEventBoard();
  }

  async function evToggleWatch(gameId, targetId) {
    if (!apiReady()) { toast('桥接未就绪，稍后再试。', 'error'); return; }
    try {
      const payload = await callApi('toggle_event_watch', gameId, targetId);
      if (payload) { APP.events = payload; renderEventBoard(); }
    } catch (err) {
      toast('关注保存失败，请查看日志。', 'error');
    }
  }

  function renderEventBoard() {
    const grid = $('#ev-grid');
    const data = APP.events;
    const games = (data && Array.isArray(data.games)) ? data.games : [];
    const enabled = !!APP.features.events;
    const state = $('[data-module-state="events"]');
    if (state) {
      const statuses = games.map((game) => game.status);
      const live = statuses.some((status) => status === 'fresh' || status === 'cache');
      const builtin = statuses.length > 0 && statuses.every((status) => status === 'builtin' || status === 'offline' || status === 'idle');
      state.textContent = !enabled ? 'OFFLINE' : live ? 'ONLINE' : builtin ? '离线赛历' : games.length ? 'DEGRADED' : 'READY';
    }
    if (grid) {
      grid.innerHTML = enabled
        ? (games.length ? games.map(evCard).join('') : '<div class="ev-empty"><b>还没有注册赛事来源</b>在 games.json 中为游戏启用 events 模块。</div>')
        : '<div class="ev-empty"><b>赛事模块未启用</b>features.events 当前为关闭。</div>';
    }
    const updated = $('#ev-updated');
    if (updated) {
      const stamp = games.map((game) => game.updated_utc).filter(Boolean).sort().pop();
      const items = games.reduce((sum, game) => sum + (game.items || []).length, 0);
      const fresh = games.some((game) => game.status === 'fresh' || game.status === 'cache');
      updated.textContent = (stamp && fresh)
        ? `LAST SYNC ${stamp.replace('T', ' ').replace('Z', ' UTC')} · ${games.length} SOURCE(S) · ${items} EVENT(S)`
        : (items ? `内置离线赛历 · ${games.length} 个来源 · ${items} 项赛事 · 等待在线同步` : 'NO SYNC YET');
    }
    renderEventPicker();
    renderEventWidget();
  }

  function firstEvent() {
    const games = (APP.events && APP.events.games) || [];
    let best = null;
    games.forEach((game) => {
      (game.items || []).forEach((item) => {
        if (!best || new Date(item.start_utc) < new Date(best.item.start_utc)) best = { game, item };
      });
    });
    return best;
  }

  function renderEventWidget() {
    const title = $('#wev-title');
    if (!title) return;
    const best = firstEvent();
    const stateEl = $('#wev-state');
    const tag = $('#wev-tag');
    const count = $('#wev-count');
    const sub = $('#wev-sub');
    if (!best) {
      title.textContent = '赛历待公布';
      if (tag) tag.textContent = 'EVENTS // 赛事';
      if (stateEl) stateEl.textContent = APP.features.events ? 'READY' : 'OFF';
      if (count) { count.textContent = '--:--:--'; count.classList.remove('is-live'); }
      if (sub) sub.textContent = '等待数据源发布新赛程';
      return;
    }
    const live = best.item.status === 'live';
    if (tag) tag.textContent = `${best.game.cn || best.game.name} // 赛事`;
    if (stateEl) stateEl.textContent = live ? 'LIVE' : 'NEXT';
    title.textContent = best.item.title;
    if (count) {
      count.textContent = live ? 'LIVE NOW' : evRemaining(best.item.start_utc);
      count.classList.toggle('is-live', live);
    }
    if (sub) sub.textContent = `${evDate(best.item.start_utc)} → ${evDate(best.item.end_utc)}${best.item.city ? ' · ' + best.item.city : ''}`;
  }

  function tickEvents() {
    $$('[data-ev-start]').forEach((el) => {
      const value = el.dataset.evShort ? evShort(el.dataset.evStart) : evRemaining(el.dataset.evStart);
      el.textContent = value;
      if (value === 'LIVE') el.classList.add('is-live');
    });
    if (APP.widgetModule === 'events') renderEventWidget();
  }

  async function refreshEvents() {
    if (!apiReady() || APP.refreshBusy) return;
    APP.refreshBusy = true;
    const btn = $('#ev-refresh');
    if (btn) { btn.disabled = true; btn.textContent = '↻ 同步中…'; }
    try {
      await callApi('refresh_events');
      toast('正在同步赛事赛历……');
      setTimeout(async () => {
        try {
          const payload = await callApi('events');
          if (payload) { APP.events = payload; renderEventBoard(); }
        } catch (err) { /* the push payload will land shortly */ }
        APP.refreshBusy = false;
        if (btn) { btn.disabled = false; btn.textContent = '↻ 刷新赛程'; }
      }, 4000);
    } catch (err) {
      APP.refreshBusy = false;
      if (btn) { btn.disabled = false; btn.textContent = '↻ 刷新赛程'; }
      toast('刷新失败，请查看日志。', 'error');
    }
  }

  function renderWidget() {
    if (!APP.state) return;
    renderWatchStatus();
    const mo = APP.state.major_order;
    const title = $('#w-mo-title');
    if (!mo) {
      title.textContent = '等待最高指挥部指令';
      $('#w-mo-time').textContent = '--:--:--';
      $('#w-mo-bar').style.width = '0%';
      $('#w-mo-objective').textContent = 'NO ACTIVE ORDER';
      $('#w-mo-progress').textContent = '0%';
    } else {
      title.textContent = mo.title || 'MAJOR ORDER';
      $('#w-mo-time').textContent = duration(remaining(mo.expires_at, mo.remaining_seconds));
      $('#w-mo-bar').style.width = `${clamp(mo.progress || 0, 0, 100)}%`;
      const pending = (mo.objectives || []).find((o) => !o.done);
      $('#w-mo-objective').textContent = pending ? pending.label : 'ALL OBJECTIVES COMPLETE';
      $('#w-mo-progress').textContent = `${Math.round(mo.progress || 0)}%`;
    }
    const eventCountEl = $('#w-events');
    if (eventCountEl) {
      const events = APP.state.events || [];
      const first = events[0];
      eventCountEl.textContent = first
        ? `${String(events.length).padStart(2, '0')} ACTIVE EVENTS // ${first.planet_name || ''} ${Number(first.progress || 0).toFixed(0)}%`
        : '00 ACTIVE EVENTS // FRONT QUIET';
    }
  }

  function showWidgetAlert(alert) {
    if (!alert) return;
    APP.widgetAlert = alert;
    const title = $('#w-alert-title');
    if (title) title.textContent = alert.title || 'PRIORITY ALERT';
    document.body.classList.add('has-widget-alert');
    clearTimeout(APP._widgetAlertTimer);
    APP._widgetAlertTimer = setTimeout(clearWidgetAlert, 14000);
  }

  function clearWidgetAlert() {
    APP.widgetAlert = null;
    document.body.classList.remove('has-widget-alert');
  }

  function renderMajorOrder() {
    const mo = APP.state.major_order;
    const card = $('#mo-card');
    if (!mo) {
      $('#mo-title').textContent = '等待最高指挥部指令';
      $('#mo-id').textContent = 'MO-000000';
      $('#mo-reward').textContent = '--';
      $('#mo-deadline').textContent = '--:--:--';
      $('#mo-status').textContent = 'UPLINK PENDING';
      $('#mo-status').className = 'mo-status is-offline';
      $('#mo-brief').textContent = '正在建立与超级地球最高指挥部的数据链。请稍候。';
      $('#mo-objectives').innerHTML = '<div class="empty-state">NO ACTIVE MAJOR ORDER</div>';
      $('#mo-progress').textContent = '0%';
      $('#mo-ring').style.setProperty('--p', 0);
      $('#mo-countdown').textContent = '--:--:--';
      card.classList.remove('is-critical');
      return;
    }
    const exp = mo.expires_at;
    const seconds = remaining(exp, mo.remaining_seconds);
    const title = mo.title || 'MAJOR ORDER';
    $('#mo-title').textContent = title;
    $('#mo-id').textContent = `MO-${String(mo.id || 0).slice(-10)}`;
    $('#mo-reward').textContent = `${mo.reward && mo.reward.amount ? mo.reward.amount : 0} ${(mo.reward && mo.reward.type) || 'MEDALS'}`;
    $('#mo-deadline').textContent = exp ? localTime(exp, true) : '--';
    $('#mo-status').textContent = seconds > 0 ? 'ORDER ACTIVE' : 'ORDER EXPIRED';
    $('#mo-status').className = 'mo-status ' + (seconds > 0 ? 'is-live' : 'is-offline');
    $('#mo-brief').textContent = mo.briefing || '最高指挥部未提供额外简报。执行你的命令。';
    $('#mo-progress').textContent = `${Math.round(mo.progress || 0)}%`;
    $('#mo-ring').style.setProperty('--p', clamp(mo.progress || 0, 0, 100).toFixed(1));
    const objectives = mo.objectives || [];
    $('#mo-objectives').innerHTML = objectives.length ? objectives.map((o) => `
      <div class="objective ${o.done ? 'is-done' : ''}">
        <div class="objective-top"><span>${esc(o.type_en || 'OBJECTIVE')}</span><span>${o.done ? 'COMPLETE' : 'PENDING'}</span></div>
        <div class="objective-name" title="${esc(o.label)}">${esc(o.label || '战术目标')}</div>
        <div class="objective-sub">${o.planet_name ? esc(o.planet_name) : 'GALACTIC OBJECTIVE'} // ${o.current}/${o.goal}</div>
      </div>
    `).join('') : '<div class="empty-state">NO OBJECTIVE DATA</div>';
    card.classList.toggle('is-critical', seconds > 0 && seconds < 12 * 3600);
    $('#mo-countdown').dataset.expires = exp || '';
    $('#mo-countdown').dataset.fallback = mo.remaining_seconds || 0;
    $('#mo-countdown').textContent = duration(seconds);
  }

  function renderEvents() {
    const events = (APP.state.events || []).slice().sort((a, b) => remaining(a.expires_at, a.remaining_seconds) - remaining(b.expires_at, b.remaining_seconds));
    $('#event-count').textContent = events.length;
    const list = $('#event-list');
    if (!events.length) {
      list.innerHTML = '<div class="empty-state">NO ACTIVE PLANETARY EVENTS // 银河战线暂时平静</div>';
      return;
    }
    list.innerHTML = events.map((e) => {
      const planet = (APP.state.planets || []).find((p) => p.index === e.planet_index) || {};
      const color = (e.faction && e.faction.key === 'humans') ? COLORS.humans : COLORS[(e.faction && e.faction.key) || 'unknown'];
      const name = e.planet_name || planet.name || `PLANET ${e.planet_index}`;
      const zh = e.planet_name_zh || planet.name_zh || '';
      return `
        <article class="event-card" data-planet="${e.planet_index}" style="--ev-color:${color}">
          <div class="event-top">
            <div>
              <div class="event-name">${esc(name)}<small>${esc(zh || planet.sector || '')} // ${esc((e.faction && e.faction.en) || 'HOSTILE')}</small></div>
            </div>
            <div class="event-tag ${e.is_defense ? 'defense' : 'liberation'}">${e.is_defense ? 'DEFENSE' : 'LIBERATION'}</div>
          </div>
          <div class="event-progress">
            <div class="meter"><i style="width:${clamp(e.progress || 0, 0, 100)}%"></i></div>
            <b>${Number(e.progress || 0).toFixed(0)}%</b>
          </div>
          <div class="event-stats">
            <span>HELLDIVERS <b>${num.format(e.players || planet.players || 0)}</b></span>
            <span>EVENT HP <b>${compact(e.health || 0)} / ${compact(e.max_health || 0)}</b></span>
            <span class="event-timer" data-expires="${esc(e.expires_at || '')}">${esc(e.remaining || '--')}</span>
          </div>
        </article>`;
    }).join('');
    $$('.event-card', list).forEach((card) => card.addEventListener('click', () => {
      const index = Number(card.dataset.planet);
      showView('map');
      setTimeout(() => {
        if (APP.map) {
          APP.map.select(index, false);
          const planet = (APP.state.planets || []).find((p) => p.index === index);
          if (planet) { APP.selectedPlanet = planet; renderDossier(planet); }
          APP.map.fit();
        }
      }, 80);
    }));
  }

  function renderDispatches() {
    const news = (APP.state.news || []).slice(0, 5);
    const list = $('#dispatch-list');
    if (!news.length) {
      list.innerHTML = '<div class="empty-state">NO TRANSMISSIONS RECEIVED</div>';
      return;
    }
    list.innerHTML = news.map((n, index) => `
      <article class="dispatch">
        <div class="dispatch-meta"><span>TRANSMISSION ${String(n.id || 0).padStart(4, '0')}</span><span>${esc(localTime(n.published_at, true))}</span></div>
        <div class="dispatch-text">${esc(n.message || '')}</div>
      </article>`).join('');
  }

  function renderTicker() {
    const mo = APP.state.major_order || {};
    const ge = (APP.state.global_events || []).find((g) => g.flag === 1) || (APP.state.global_events || [])[0] || {};
    const parts = [];
    if (mo.title) parts.push(`MAJOR ORDER // ${mo.title}`);
    if (ge.title && ge.title !== mo.title) parts.push(`GALACTIC EVENT // ${ge.title}`);
    if (APP.state.war && APP.state.war.players) parts.push(`${num.format(APP.state.war.players)} HELLDIVERS DEPLOYED`);
    if (APP.state.events && APP.state.events.length) parts.push(`${APP.state.events.length} ACTIVE PLANETARY EVENTS`);
    parts.push('MINISTRY OF DEFENSE ADVISES: TRUST THE UPLINK. REPORT ALL ANOMALIES.');
    $('#ticker-track').textContent = parts.join('   ///   ');
    $('#ticker-code').textContent = `SE-NET / ${String(APP.state.war && APP.state.war.id || 801).slice(-3)}`;
  }

  function renderIntel() {
    const news = APP.state ? (APP.state.news || []) : [];
    $('#news-count').textContent = `${news.length} RECORDS`;
    $('#news-list').innerHTML = news.map((n) => `
      <article class="news-item">
        <div class="news-meta"><b>TRANSMISSION ${String(n.id || 0).padStart(4, '0')}</b><span>${esc(localTime(n.published_at, true))}</span></div>
        <div class="news-text">${esc(n.message || '')}</div>
      </article>
    `).join('') || '<div class="empty-state">ARCHIVE EMPTY</div>';

    const history = (APP.history || []).slice(0, 30);
    $('#alert-count').textContent = history.length;
    $('#alert-log').innerHTML = history.map((a) => `
      <div class="alert-log-item sev-${esc(a.severity || 'medium')}">
        <div class="al-top"><span>${esc(a.kind || 'ALERT')}</span><span>${esc(localTime(a.timestamp, true))}</span></div>
        <div class="al-title">${esc(a.title || '')}</div>
        <div class="al-body">${esc(a.body || '')}</div>
      </div>
    `).join('') || '<div class="empty-state">NO ALERTS LOGGED</div>';

    const globals = (APP.state && APP.state.global_events) || [];
    $('#global-list').innerHTML = globals.map((g) => `
      <article class="global-item">
        <div class="gi-title">${esc(g.title || 'GALACTIC EVENT')}</div>
        <div class="gi-body">${esc(g.message || '')}</div>
        <div class="gi-meta"><span>${g.flag === 1 ? 'GRAND OFFENSIVE' : 'GALACTIC DEVELOPMENT'}</span><span>${esc(g.remaining || '--')}</span></div>
      </article>
    `).join('') || '<div class="empty-state">NO GLOBAL DEVELOPMENTS</div>';
  }

  function renderDossierOverview() {
    const box = $('#planet-dossier');
    const state = APP.state || {};
    const planets = state.planets || [];
    const war = state.war || {};
    const counts = { humans: 0, terminids: 0, automaton: 0, illuminate: 0, unknown: 0 };
    const players = { humans: 0, terminids: 0, automaton: 0, illuminate: 0, unknown: 0 };
    planets.forEach((p) => {
      const key = (p.owner && p.owner.key) || 'unknown';
      counts[key] = (counts[key] || 0) + 1;
      players[key] = (players[key] || 0) + Number(p.players || 0);
    });
    const dss = state.dss || {};
    const events = (state.events || []).slice(0, 3);
    const total = planets.length || 1;
    const factionRows = [
      ['humans', '超级地球', counts.humans, players.humans],
      ['terminids', '终结族', counts.terminids, players.terminids],
      ['automaton', '机器人', counts.automaton, players.automaton],
      ['illuminate', '光能者', counts.illuminate, players.illuminate]
    ].map(([key, label, count, online]) => `
      <div class="overview-faction">
        <div class="of-line"><span><i class="owner-dot" style="background:${COLORS[key]};color:${COLORS[key]}"></i>${label}</span><b>${count} <small>PLANETS</small></b></div>
        <div class="dossier-bar"><i style="width:${(count / total * 100).toFixed(1)}%;background:${COLORS[key]}"></i></div>
        <div class="of-sub">${num.format(online)} HELLDIVERS</div>
      </div>`).join('');
    const threatRows = events.length ? events.map((e) => `
      <div class="overview-threat">
        <span class="ot-name">${esc(e.planet_name || '')}</span>
        <span class="ot-pct" style="color:${e.is_defense ? '#ff6a3d' : '#ffe81a'}">${Number(e.progress || 0).toFixed(0)}%</span>
        <span class="ot-tag">${e.is_defense ? 'DEFENSE' : 'LIBERATION'}</span>
      </div>`).join('') : '<div class="overview-hint">NO ACTIVE PLANETARY EVENTS</div>';
    box.innerHTML = `
      <div class="dossier-head">
        <div class="dossier-kicker"><span>GRAND MAP // 银河总览</span><b>SE-NET</b></div>
        <div class="dossier-name">银河战争态势</div>
        <div class="dossier-zh">GALACTIC WAR OVERVIEW</div>
      </div>
      <div class="dossier-body">
        <div class="overview-numbers">
          <div><b>${war.human_planets || 0}<small>/${war.total_planets || total}</small></b><span>PLANETS HELD</span></div>
          <div><b class="warn">${war.active_events || 0}</b><span>ACTIVE EVENTS</span></div>
          <div><b>${compact(war.players || 0)}</b><span>DEPLOYED</span></div>
        </div>
        <div class="dossier-section">
          <div class="dossier-section-title">FACTION CONTROL</div>
          ${factionRows}
        </div>
        <div class="dossier-section">
          <div class="dossier-section-title">THREAT BOARD // 活跃战线</div>
          ${threatRows}
        </div>
        ${dss.planet_name ? `<div class="dossier-section"><div class="dossier-section-title">DEMOCRACY SPACE STATION</div><div class="overview-dss">ORBITING <b>${esc(dss.planet_name)}</b></div></div>` : ''}
        <div class="overview-hint">点击任意星球查看战术档案 / SELECT A PLANET FOR DOSSIER</div>
      </div>`;
  }

  function renderDossier(planet) {
    const box = $('#planet-dossier');
    if (!planet) {
      renderDossierOverview();
      return;
    }
    const color = ownerColor(planet);
    const owner = planet.owner || {};
    const event = planet.event;
    const links = (planet.waypoints || []).slice(0, 7).map((i) => {
      const p = (APP.state.planets || []).find((x) => x.index === i);
      return p ? `<button class="dossier-link" data-select="${p.index}">${esc(p.name)}</button>` : '';
    }).join('');
    box.innerHTML = `
      <button class="dossier-close" id="dossier-close" title="关闭">×</button>
      <div class="dossier-head">
        <div class="dossier-kicker"><span>SECTOR ${esc(planet.sector || 'UNKNOWN')}</span><b>#${String(planet.index).padStart(3, '0')}</b></div>
        <div class="dossier-name">${esc(planet.name)}</div>
        <div class="dossier-zh">${esc(planet.name_zh || '')} ${planet.has_dss ? ' // DSS ORBIT' : ''}</div>
      </div>
      <div class="dossier-body">
        <div class="dossier-owner"><i class="owner-dot" style="background:${color};color:${color}"></i>${esc(owner.zh || '未知')} <span class="dim">// ${esc(owner.en || 'UNKNOWN')}</span></div>
        <div class="dossier-row"><span>BIOME</span><b>${esc(planet.biome || 'UNKNOWN')}</b></div>
        <div class="dossier-row"><span>HELLDIVERS</span><b>${num.format(planet.players || 0)}</b></div>
        <div class="dossier-row"><span>${event ? (event.is_defense ? 'DEFENSE' : 'LIBERATION') : 'CONTROL'}</span><b>${Number(planet.liberation || 0).toFixed(1)}%</b></div>
        <div class="dossier-row"><span>PLANET HP</span><b>${compact(planet.health || 0)} / ${compact(planet.max_health || 0)}</b></div>
        <div class="dossier-row"><span>REGEN / SEC</span><b>${Number(planet.regen || 0).toFixed(2)}</b></div>
        ${event ? `
          <div class="dossier-event">
            <div class="de-title">${event.is_defense ? 'PLANETARY DEFENSE' : 'LIBERATION ASSAULT'}</div>
            <div class="de-sub">${esc((event.faction && event.faction.zh) || '')} // ${esc(event.remaining || '--')} REMAINING<br>EVENT HP ${compact(event.health || 0)} / ${compact(event.max_health || 0)}</div>
            <div class="dossier-bar" style="margin-top:7px"><i style="width:${clamp(event.progress || 0, 0, 100)}%"></i></div>
          </div>` : ''}
        ${planet.environmentals && planet.environmentals.length ? `<div class="dossier-section"><div class="dossier-section-title">ENVIRONMENTAL HAZARDS</div><div class="dossier-links">${planet.environmentals.map((h) => `<span class="dossier-link">${esc(h)}</span>`).join('')}</div></div>` : ''}
        ${links ? `<div class="dossier-section"><div class="dossier-section-title">SUPPLY LINES</div><div class="dossier-links">${links}</div></div>` : ''}
      </div>`;
    $('#dossier-close').addEventListener('click', () => {
      APP.selectedPlanet = null;
      if (APP.map) APP.map.selected = null;
      renderDossierOverview();
    });
    $$('.dossier-link[data-select]', box).forEach((btn) => btn.addEventListener('click', () => {
      const p = (APP.state.planets || []).find((x) => x.index === Number(btn.dataset.select));
      if (p) { APP.selectedPlanet = p; APP.map.select(p.index, false); renderDossier(p); }
    }));
  }

  /* ── settings ───────────────────────────────────────────────────────── */
  function applySettings() {
    const alerts = !!APP.settings.alerts_enabled;
    const focus = !!APP.settings.alert_focus;
    setSwitch($('#alerts-switch'), alerts);
    setSwitch($('#focus-switch'), focus);
    setSwitch($('#autostart-switch'), APP.autostart);
    applyZorder(APP.settings.window_zorder);
    const opacity = clamp(Number(APP.settings.window_opacity) || 100, 35, 100);
    const range = $('#opacity-range');
    if (range) range.value = String(opacity);
    $('#opacity-value').textContent = `${opacity}%`;
    $('#poll-label').textContent = `AUTO REFRESH ${APP.settings.poll_seconds || 60}S`;
    document.body.classList.toggle('reduce-motion', !!APP.settings.reduced_motion);
  }

  const ZORDER_LABELS = { bottom: '置底', normal: '通常', top: '置顶' };

  function applyZorder(value) {
    const zorder = value === 'bottom' || value === 'normal' ? value : 'top';
    $$('#setting-zorder .seg').forEach((btn) => {
      const on = btn.dataset.zorder === zorder;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-checked', String(on));
    });
  }

  async function setZorder(value) {
    const zorder = ZORDER_LABELS[value] ? value : 'top';
    const previous = APP.settings.window_zorder;
    if (zorder === previous) return;
    APP.settings.window_zorder = zorder;
    APP.settings.always_on_top = zorder === 'top';
    applySettings();
    try {
      const result = await callApi('set_setting', 'window_zorder', zorder);
      if (!result || !result.ok) throw new Error((result && result.error) || 'failed');
      toast(`窗口层级：${ZORDER_LABELS[zorder]}。`);
    } catch (err) {
      APP.settings.window_zorder = previous;
      APP.settings.always_on_top = previous === 'top';
      applySettings();
      toast('窗口层级设置失败。', 'error');
    }
  }

  function setSwitch(el, on) {
    el.classList.toggle('is-on', !!on);
    el.setAttribute('aria-checked', String(!!on));
    const span = el.querySelector('span');
    if (span) span.textContent = on ? 'ON' : 'OFF';
  }

  async function toggleAutostart() {
    const el = $('#autostart-switch');
    el.disabled = true;
    try {
      const result = await callApi('set_autostart', !APP.autostart);
      if (result && result.ok) {
        APP.autostart = !!result.enabled;
        setSwitch(el, APP.autostart);
        toast(APP.autostart ? '已加入开机启动项。' : '已移除开机启动项。');
      } else {
        toast((result && result.error) || '开机自启设置失败。', 'error');
      }
    } catch (err) {
      toast('无法修改开机自启设置。', 'error');
    } finally {
      el.disabled = false;
    }
  }

  async function toggleSetting(key, value, label) {
    const previous = APP.settings[key];
    APP.settings[key] = value;
    applySettings();
    try {
      const result = await callApi('set_setting', key, value);
      if (!result || !result.ok) throw new Error((result && result.error) || 'failed');
      toast(`${label}已${value ? '开启' : '关闭'}。`);
    } catch (err) {
      APP.settings[key] = previous;
      applySettings();
      toast(`${label}设置失败。`, 'error');
    }
  }

  async function createShortcut() {
    try {
      const result = await callApi('create_desktop_shortcut');
      toast(result && result.ok ? '桌面快捷方式已创建。' : '快捷方式创建失败。', result && result.ok ? '' : 'error');
    } catch (err) {
      toast('快捷方式创建失败。', 'error');
    }
  }

  /* ── alerts ─────────────────────────────────────────────────────────── */
  function enqueueAlerts(alerts) {
    alerts.forEach((alert) => {
      if (!alert || APP.seenAlertIds.has(alert.id)) return;
      APP.seenAlertIds.add(alert.id);
      APP.alertQueue.push(alert);
    });
    if (!APP.alertOpen) showNextAlert();
  }

  function showNextAlert() {
    const alert = APP.alertQueue.shift();
    if (!alert) { APP.alertOpen = false; return; }
    APP.alertOpen = true;
    const severity = alert.severity || 'high';
    const el = document.createElement('div');
    el.className = `alert-banner ${severity === 'high' ? 'is-high' : severity === 'medium' ? 'is-medium' : ''}`;
    el.innerHTML = `
      <div class="alert-hazard"></div>
      <div class="alert-inner">
        <div class="alert-top"><span class="alert-kicker">PRIORITY TRANSMISSION // 优先通讯</span><span class="alert-time">${esc(localTime(alert.timestamp))}</span></div>
        <div class="alert-title">${esc(alert.title || 'PRIORITY ALERT')}</div>
        <div class="alert-body">${esc(alert.body || '')}</div>
        <div class="alert-actions"><button class="alert-ack">ACKNOWLEDGE // 确认</button><span class="alert-code">AUTH 7-ALPHA / ${esc(alert.kind || 'ALERT')}</span></div>
      </div>
      <div class="alert-timer"></div>`;
    $('#alert-layer').appendChild(el);
    showWidgetAlert(alert);
    document.body.classList.add('is-alerting');
    setTimeout(() => document.body.classList.remove('is-alerting'), 1000);
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      clearWidgetAlert();
      el.style.opacity = '0';
      el.style.transform = 'translateX(24px)';
      setTimeout(() => {
        el.remove();
        APP.alertOpen = false;
        showNextAlert();
      }, 230);
    };
    el.querySelector('.alert-ack').addEventListener('click', () => {
      if (apiReady()) callApi('acknowledge', alert.id).catch(() => {});
      close();
    });
    const timer = setTimeout(close, severity === 'critical' ? 22000 : 16000);
  }

  function closeAlert() {
    const el = $('#alert-layer .alert-banner');
    if (el) {
      const btn = el.querySelector('.alert-ack');
      if (btn) btn.click();
    }
  }

  /* ── countdowns ─────────────────────────────────────────────────────── */
  function tickCountdowns() {
    const mo = APP.state && APP.state.major_order;
    if (mo) {
      const seconds = remaining(mo.expires_at, mo.remaining_seconds);
      const cd = $('#mo-countdown');
      if (cd) cd.textContent = duration(seconds);
      const wcd = $('#w-mo-time');
      if (wcd) wcd.textContent = duration(seconds);
    }
    $$('[data-expires]').forEach((el) => {
      const expires = el.dataset.expires;
      if (!expires) return;
      const seconds = remaining(expires, 0);
      el.textContent = duration(seconds);
    });
    tickEvents();
  }

  function updateCountdowns() { tickCountdowns(); }

  window.addEventListener('pywebviewready', boot);
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(() => { if (!APP.booted && apiReady()) boot(); }, 50);
  }
  window.addEventListener('DOMContentLoaded', () => {
    window.__HD2_BOOT_TS = Date.now();
    setTimeout(() => { if (!APP.booted) boot(); }, 200);
  });
})();
