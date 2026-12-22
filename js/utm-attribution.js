/**
 * Academy UTM / inbound attribution.
 * Works in the browser and in Node tests.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AcademyAttribution = api;
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  var SESSION_KEY = 'academy-attr-session-v1';
  var LOCAL_KEY = 'academy-attr-local-v1';
  var VISIT_FLAG = 'academy-attr-visit-logged-v1';
  var MAX_LEN = 200;
  var DEFAULT_TTL_DAYS = 14;

  function trimStr(value) {
    return String(value == null ? '' : value).replace(/^\s+|\s+$/g, '');
  }

  function sanitize(value) {
    var text = trimStr(value).replace(/[\u0000-\u001F\u007F]/g, '');
    if (text.length > MAX_LEN) text = text.slice(0, MAX_LEN);
    return text;
  }

  function emptyTouch() {
    return {
      utm_source: '',
      utm_medium: '',
      utm_campaign: '',
      utm_content: '',
      utm_term: '',
      landing_page: '',
      referrer: '',
      captured_at: ''
    };
  }

  function hasUtm(touch) {
    if (!touch) return false;
    for (var i = 0; i < UTM_KEYS.length; i++) {
      if (sanitize(touch[UTM_KEYS[i]])) return true;
    }
    return false;
  }

  function copyTouch(src) {
    var out = emptyTouch();
    if (!src) return out;
    out.utm_source = sanitize(src.utm_source);
    out.utm_medium = sanitize(src.utm_medium);
    out.utm_campaign = sanitize(src.utm_campaign);
    out.utm_content = sanitize(src.utm_content);
    out.utm_term = sanitize(src.utm_term);
    out.landing_page = sanitize(src.landing_page);
    out.referrer = sanitize(src.referrer);
    out.captured_at = sanitize(src.captured_at);
    return out;
  }

  function parseQuery(query) {
    var out = {};
    var raw = String(query || '').replace(/^\?/, '');
    if (!raw) return out;
    var parts = raw.split('&');
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (!part) continue;
      var eq = part.indexOf('=');
      var key = eq >= 0 ? part.slice(0, eq) : part;
      var val = eq >= 0 ? part.slice(eq + 1) : '';
      try { key = decodeURIComponent(key.replace(/\+/g, ' ')); } catch (err) {}
      try { val = decodeURIComponent(val.replace(/\+/g, ' ')); } catch (err2) {}
      key = trimStr(key).toLowerCase();
      if (!key) continue;
      out[key] = sanitize(val);
    }
    return out;
  }

  function splitHash(hash) {
    var raw = String(hash || '').replace(/^#/, '');
    if (!raw) return { route: '', query: '' };

    var qIndex = raw.indexOf('?');
    if (qIndex >= 0) {
      return { route: raw.slice(0, qIndex), query: raw.slice(qIndex + 1) };
    }

    var amp = raw.indexOf('&');
    if (amp >= 0 && /(?:^|[?&])utm_/i.test(raw)) {
      var head = raw.slice(0, amp);
      if (head.indexOf('=') >= 0) return { route: '', query: raw };
      return { route: head, query: raw.slice(amp + 1) };
    }

    if (/^utm_/i.test(raw) && raw.indexOf('=') >= 0) {
      return { route: '', query: raw };
    }

    return { route: raw, query: '' };
  }

  function parseHref(href) {
    var text = String(href || '');
    var hash = '';
    var search = '';
    var path = text;
    var hashIndex = text.indexOf('#');
    if (hashIndex >= 0) {
      hash = text.slice(hashIndex);
      path = text.slice(0, hashIndex);
    }
    var qIndex = path.indexOf('?');
    if (qIndex >= 0) {
      search = path.slice(qIndex + 1);
      path = path.slice(0, qIndex);
    }
    var hashParts = splitHash(hash);
    var params = parseQuery(search);
    var hashParams = parseQuery(hashParts.query);
    Object.keys(hashParams).forEach(function (key) {
      if (!params[key]) params[key] = hashParams[key];
    });
    return {
      path: path,
      search: search,
      hash: hash,
      route: hashParts.route,
      params: params
    };
  }

  function utmFromParams(params) {
    var touch = emptyTouch();
    if (!params) return touch;
    for (var i = 0; i < UTM_KEYS.length; i++) {
      touch[UTM_KEYS[i]] = sanitize(params[UTM_KEYS[i]]);
    }
    return touch;
  }

  function utmSummary(touch) {
    var t = touch || emptyTouch();
    var parts = [];
    if (t.utm_source) parts.push(t.utm_source);
    if (t.utm_medium) parts.push(t.utm_medium);
    if (t.utm_campaign) parts.push(t.utm_campaign);
    if (t.utm_content) parts.push(t.utm_content);
    if (t.utm_term) parts.push(t.utm_term);
    return parts.join(' / ');
  }

  function memoryStore() {
    var data = {};
    return {
      getItem: function (key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
      setItem: function (key, value) { data[key] = String(value); },
      removeItem: function (key) { delete data[key]; }
    };
  }

  function safeStore(store) {
    if (!store) return memoryStore();
    return {
      getItem: function (key) {
        try { return store.getItem(key); } catch (err) { return null; }
      },
      setItem: function (key, value) {
        try { store.setItem(key, value); } catch (err) {}
      },
      removeItem: function (key) {
        try { store.removeItem(key); } catch (err) {}
      }
    };
  }

  function readJson(store, key) {
    var raw = store.getItem(key);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (err) { return null; }
  }

  function writeJson(store, key, value) {
    store.setItem(key, JSON.stringify(value));
  }

  function nowIso(now) {
    var d = now instanceof Date ? now : new Date();
    return d.toISOString();
  }

  function ttlMs(days) {
    var n = Number(days);
    if (!isFinite(n) || n <= 0) n = DEFAULT_TTL_DAYS;
    return n * 24 * 60 * 60 * 1000;
  }

  function isExpired(record, now, days) {
    if (!record || !record.saved_at) return true;
    var saved = Date.parse(record.saved_at);
    if (!isFinite(saved)) return true;
    var t = now instanceof Date ? now.getTime() : Date.now();
    return t - saved > ttlMs(days);
  }

  function landingFromHref(href) {
    return sanitize(String(href || '').slice(0, MAX_LEN));
  }

  function createState() {
    return {
      first: emptyTouch(),
      last: emptyTouch()
    };
  }

  function mergeIncoming(state, incoming, meta) {
    var next = {
      first: copyTouch(state && state.first),
      last: copyTouch(state && state.last)
    };
    var stamp = meta && meta.captured_at ? meta.captured_at : nowIso();
    var landing = meta && meta.landing_page ? landingFromHref(meta.landing_page) : '';
    var referrer = meta && meta.referrer ? sanitize(meta.referrer) : '';
    var incomingHasUtm = hasUtm(incoming);

    if (!next.first.landing_page && landing) next.first.landing_page = landing;
    if (!next.first.referrer && referrer) next.first.referrer = referrer;
    if (!next.first.captured_at) next.first.captured_at = stamp;

    if (incomingHasUtm) {
      if (!hasUtm(next.first)) {
        next.first = copyTouch(incoming);
        next.first.landing_page = landing || next.first.landing_page;
        next.first.referrer = referrer || next.first.referrer;
        next.first.captured_at = stamp;
      }
      next.last = copyTouch(incoming);
      next.last.landing_page = landing || next.last.landing_page;
      next.last.referrer = referrer || next.first.referrer;
      next.last.captured_at = stamp;
    } else {
      if (!next.last.landing_page && landing) next.last.landing_page = landing;
      if (!next.last.referrer && referrer) next.last.referrer = referrer;
      if (!next.last.captured_at) next.last.captured_at = stamp;
    }
    return next;
  }

  function persist(sessionStore, localStore, state, now, days) {
    writeJson(sessionStore, SESSION_KEY, state);
    writeJson(localStore, LOCAL_KEY, {
      saved_at: nowIso(now),
      first: state.first,
      last: state.last,
      ttl_days: days || DEFAULT_TTL_DAYS
    });
  }

  function restore(sessionStore, localStore, now, days) {
    var session = readJson(sessionStore, SESSION_KEY);
    if (session && (session.first || session.last)) {
      return {
        first: copyTouch(session.first),
        last: copyTouch(session.last)
      };
    }
    var local = readJson(localStore, LOCAL_KEY);
    if (local && !isExpired(local, now, days || local.ttl_days)) {
      return {
        first: copyTouch(local.first),
        last: copyTouch(local.last)
      };
    }
    return createState();
  }

  function currentSearchFromState(state, existingSearch) {
    var params = parseQuery(existingSearch);
    var last = (state && state.last) || emptyTouch();
    var first = (state && state.first) || emptyTouch();
    var source = hasUtm(last) ? last : first;
    UTM_KEYS.forEach(function (key) {
      if (!params[key] && source[key]) params[key] = source[key];
    });
    var parts = [];
    Object.keys(params).forEach(function (key) {
      if (!params[key] && params[key] !== 0) return;
      parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(params[key]));
    });
    return parts.length ? '?' + parts.join('&') : '';
  }

  function decorateUrl(href, state, baseHref) {
    var raw = String(href || '');
    if (!raw || raw.indexOf('mailto:') === 0 || raw.indexOf('tel:') === 0 || raw.indexOf('javascript:') === 0) {
      return raw;
    }
    var base = baseHref || 'https://breezefeel.github.io/academy/';
    var url;
    try {
      url = new URL(raw, base);
    } catch (err) {
      return raw;
    }
    var baseUrl;
    try {
      baseUrl = new URL(base);
    } catch (err2) {
      return raw;
    }
    var sameOrigin = url.origin === baseUrl.origin;
    var academyPath = /\/academy(\/|$)/.test(url.pathname) || url.hostname === 'breezefeel.github.io' && url.pathname.indexOf('/academy') === 0;
    if (!sameOrigin && !academyPath) return raw;

    var parsed = parseHref(url.href);
    var search = currentSearchFromState(state, parsed.search ? '?' + parsed.search : url.search);
    var hash = parsed.route ? '#' + parsed.route : (url.hash && url.hash.indexOf('utm_') < 0 ? url.hash : '');
    return url.origin + url.pathname + search + hash;
  }

  function payloadFromState(state) {
    var last = copyTouch(state && state.last);
    var first = copyTouch(state && state.first);
    var active = hasUtm(last) ? last : first;
    return {
      utm_source: active.utm_source,
      utm_medium: active.utm_medium,
      utm_campaign: active.utm_campaign,
      utm_content: active.utm_content,
      utm_term: active.utm_term,
      utm_summary: utmSummary(active),
      landing_page: first.landing_page || last.landing_page || active.landing_page,
      referrer: first.referrer || last.referrer || active.referrer,
      first_utm_source: first.utm_source,
      first_utm_medium: first.utm_medium,
      first_utm_campaign: first.utm_campaign,
      first_utm_content: first.utm_content,
      first_utm_term: first.utm_term,
      last_utm_source: last.utm_source,
      last_utm_medium: last.utm_medium,
      last_utm_campaign: last.utm_campaign,
      last_utm_content: last.utm_content,
      last_utm_term: last.utm_term
    };
  }

  function applyToPayload(payload, state) {
    var target = payload || {};
    var fields = payloadFromState(state);
    Object.keys(fields).forEach(function (key) {
      if (fields[key]) target[key] = fields[key];
    });
    return target;
  }

  function routeFromLocation(loc) {
    var parsed = parseHref((loc && loc.href) || '');
    return parsed.route || '';
  }

  function historyUrl(loc, hash) {
    var locationLike = loc || {};
    var parsed = parseHref(locationLike.href || '');
    var nextHash = String(hash || '');
    if (nextHash && nextHash.charAt(0) !== '#') nextHash = '#' + nextHash;
    var search = locationLike.search || (parsed.search ? '?' + parsed.search : '');
    var path = locationLike.pathname || '/';
    return path + search + nextHash;
  }

  function capture(options) {
    var opts = options || {};
    var loc = opts.location || (typeof location !== 'undefined' ? location : { href: '', search: '', hash: '', pathname: '/' });
    var sessionStore = safeStore(opts.sessionStorage || (typeof sessionStorage !== 'undefined' ? sessionStorage : null));
    var localStore = safeStore(opts.localStorage || (typeof localStorage !== 'undefined' ? localStorage : null));
    var days = opts.localTtlDays || DEFAULT_TTL_DAYS;
    var now = opts.now || new Date();
    var parsed = parseHref(loc.href);
    var incoming = utmFromParams(parsed.params);
    var state = restore(sessionStore, localStore, now, days);
    state = mergeIncoming(state, incoming, {
      landing_page: loc.href,
      referrer: opts.referrer != null ? opts.referrer : (typeof document !== 'undefined' ? document.referrer : ''),
      captured_at: nowIso(now)
    });
    persist(sessionStore, localStore, state, now, days);
    return state;
  }

  function trackingConfig() {
    var cfg = (typeof window !== 'undefined' && window.ACADEMY_TRACKING) || {};
    return {
      ga4MeasurementId: sanitize(cfg.ga4MeasurementId),
      visitEndpoint: sanitize(cfg.visitEndpoint),
      visitAction: sanitize(cfg.visitAction) || 'logAcademyVisit',
      localTtlDays: cfg.localTtlDays || DEFAULT_TTL_DAYS
    };
  }

  function isGa4Id(id) {
    return /^G-[A-Z0-9]+$/i.test(String(id || ''));
  }

  function loadGa4(measurementId) {
    if (typeof document === 'undefined' || !isGa4Id(measurementId)) return false;
    if (window.__academyGa4Loaded) return true;
    window.__academyGa4Loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', measurementId, { send_page_view: false });
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(measurementId);
    document.head.appendChild(script);
    return true;
  }

  function sendGa4PageView(state) {
    if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
    var fields = payloadFromState(state);
    window.gtag('event', 'page_view', {
      page_location: typeof location !== 'undefined' ? location.href : '',
      page_referrer: fields.referrer || '',
      campaign_source: fields.utm_source || undefined,
      campaign_medium: fields.utm_medium || undefined,
      campaign_name: fields.utm_campaign || undefined,
      campaign_content: fields.utm_content || undefined,
      campaign_term: fields.utm_term || undefined
    });
  }

  function postVisit(endpoint, action, state) {
    if (!endpoint || typeof fetch !== 'function') return;
    var fields = payloadFromState(state);
    var body = {
      action: action || 'logAcademyVisit',
      utm_source: fields.utm_source,
      utm_medium: fields.utm_medium,
      utm_campaign: fields.utm_campaign,
      utm_content: fields.utm_content,
      utm_term: fields.utm_term,
      utm_summary: fields.utm_summary,
      landing_page: fields.landing_page,
      referrer: fields.referrer,
      page: typeof location !== 'undefined' ? location.href : '',
      hash: typeof location !== 'undefined' ? (parseHref(location.href).route || '') : '',
      submittedAt: new Date().toISOString()
    };
    try {
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(body),
        keepalive: true
      }).catch(function () {});
    } catch (err) {}
  }

  function decorateDocumentLinks(state) {
    if (typeof document === 'undefined') return;
    var base = typeof location !== 'undefined' ? location.href : '';
    document.querySelectorAll('a[href]').forEach(function (anchor) {
      var href = anchor.getAttribute('href');
      if (!href) return;
      var next = decorateUrl(href, state, base);
      if (next && next !== href) anchor.setAttribute('href', next);
    });
  }

  function normalizeLocation(state) {
    if (typeof history === 'undefined' || typeof location === 'undefined') return;
    var parsed = parseHref(location.href);
    var search = currentSearchFromState(state, location.search);
    var hash = parsed.route ? '#' + parsed.route : '';
    var next = location.pathname + search + hash;
    var current = location.pathname + location.search + location.hash;
    if (next !== current) {
      try { history.replaceState(history.state, '', next); } catch (err) {}
    }
  }

  var runtimeState = createState();

  function getState() {
    return runtimeState;
  }

  function initBrowser() {
    if (typeof window === 'undefined' || typeof location === 'undefined') return runtimeState;
    if (window.__academyAttrReady) return runtimeState;
    window.__academyAttrReady = true;
    var cfg = trackingConfig();
    if (!runtimeState || (!hasUtm(runtimeState.last) && !runtimeState.first.landing_page)) {
      runtimeState = capture({ localTtlDays: cfg.localTtlDays });
      normalizeLocation(runtimeState);
    }
    decorateDocumentLinks(runtimeState);

    if (isGa4Id(cfg.ga4MeasurementId) && loadGa4(cfg.ga4MeasurementId)) {
      sendGa4PageView(runtimeState);
    }

    var sessionStore = safeStore(typeof sessionStorage !== 'undefined' ? sessionStorage : null);
    if (cfg.visitEndpoint && !sessionStore.getItem(VISIT_FLAG)) {
      sessionStore.setItem(VISIT_FLAG, '1');
      postVisit(cfg.visitEndpoint, cfg.visitAction, runtimeState);
    }

    document.addEventListener('click', function (e) {
      var anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!anchor) return;
      var href = anchor.getAttribute('href');
      var next = decorateUrl(href, runtimeState, location.href);
      if (next && next !== href) anchor.setAttribute('href', next);
    }, true);

    return runtimeState;
  }

  if (typeof window !== 'undefined' && typeof document !== 'undefined' && typeof location !== 'undefined') {
    var bootCfg = trackingConfig();
    runtimeState = capture({ localTtlDays: bootCfg.localTtlDays });
    normalizeLocation(runtimeState);
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initBrowser);
    } else {
      initBrowser();
    }
  }

  return {
    UTM_KEYS: UTM_KEYS,
    SESSION_KEY: SESSION_KEY,
    LOCAL_KEY: LOCAL_KEY,
    parseQuery: parseQuery,
    splitHash: splitHash,
    parseHref: parseHref,
    utmFromParams: utmFromParams,
    utmSummary: utmSummary,
    hasUtm: hasUtm,
    sanitize: sanitize,
    capture: capture,
    restore: restore,
    persist: persist,
    mergeIncoming: mergeIncoming,
    payloadFromState: payloadFromState,
    applyToPayload: applyToPayload,
    decorateUrl: decorateUrl,
    currentSearchFromState: currentSearchFromState,
    historyUrl: historyUrl,
    routeFromLocation: routeFromLocation,
    isGa4Id: isGa4Id,
    getState: getState,
    initBrowser: initBrowser,
    memoryStore: memoryStore
  };
});
