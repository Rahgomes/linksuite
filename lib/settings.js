// lib/settings.js - Settings schema v2, defaults and migration from 1.x storage keys.
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.LinkSuite = root.LinkSuite || {};
    root.LinkSuite.settings = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SCHEMA = 2;
  var KEY = 'ls_settings';

  function defaults() {
    return {
      schemaVersion: SCHEMA,
      lang: 'auto', // 'auto' follows the browser; or 'en', 'pt-BR'
      theme: 'system', // 'system' | 'light' | 'dark'
      ai: { provider: '', providers: {} }, // providers[id] = { key, model, baseUrl }
      careerGoal: '',
      keywords: [],
      lastJob: '',
      lastJobTitle: '', // "title · company" when the job came from a LinkedIn job page
      jobKeywords: [], // keywords added from a job's missing terms, shown as the job plan
      jobPending: false, // open the Job tab and compare on the next profile
      endorse: { dailyCap: 40, delayMin: 2000, delayMax: 5000, confirmBulk: true },
      hidden: { languageTip: false }, // tips the user chose to collapse
    };
  }

  function merge(base, extra) {
    var out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    Object.keys(extra || {}).forEach(function (k) {
      var v = extra[k];
      out[k] =
        v &&
        typeof v === 'object' &&
        !Array.isArray(v) &&
        base[k] &&
        typeof base[k] === 'object' &&
        !Array.isArray(base[k])
          ? merge(base[k], v)
          : v;
    });
    return out;
  }

  /**
   * Pure migration: takes everything in storage, returns { settings, remove } to apply.
   * 1.x keys: groq_api_key, linksuite_lang, settings.endorseDelay, ai_cache.
   */
  function migrate(stored) {
    stored = stored || {};
    var current = stored[KEY];
    if (current && current.schemaVersion >= SCHEMA)
      return { settings: merge(defaults(), current), remove: [], changed: false };
    var s = merge(defaults(), current || {});
    if (stored.groq_api_key) {
      s.ai.providers.groq = merge(s.ai.providers.groq || {}, { key: stored.groq_api_key });
      if (!s.ai.provider) s.ai.provider = 'groq';
    }
    if (stored.linksuite_lang === 'en' || stored.linksuite_lang === 'pt-BR') s.lang = stored.linksuite_lang;
    var old = stored.settings && stored.settings.endorseDelay;
    if (old && old.min >= 300 && old.max >= old.min) {
      s.endorse.delayMin = old.min;
      s.endorse.delayMax = old.max;
    }
    s.schemaVersion = SCHEMA;
    return { settings: s, remove: ['groq_api_key', 'linksuite_lang', 'settings', 'ai_cache'], changed: true };
  }

  function area() {
    return chrome.storage.local;
  }

  /** Load settings, migrating on the fly. Safe to call from popup, options or service worker. */
  function load() {
    return area()
      .get(null)
      .then(function (all) {
        var r = migrate(all);
        if (!r.changed) return r.settings;
        var save = {};
        save[KEY] = r.settings;
        return area()
          .set(save)
          .then(function () {
            return area().remove(r.remove);
          })
          .then(function () {
            return r.settings;
          });
      });
  }

  /** Deep-merge a patch into stored settings. */
  function update(patch) {
    return load().then(function (s) {
      var next = merge(s, patch);
      var save = {};
      save[KEY] = next;
      return area()
        .set(save)
        .then(function () {
          return next;
        });
    });
  }

  /** UI language actually in use. */
  function resolveLang(s, navigatorLang) {
    if (s && (s.lang === 'en' || s.lang === 'pt-BR')) return s.lang;
    return /^pt/i.test(navigatorLang || '') ? 'pt-BR' : 'en';
  }

  function today() {
    var d = new Date();
    return (
      d.getFullYear() +
      '-' +
      String(d.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(d.getDate()).padStart(2, '0')
    );
  }

  /** Endorsements done today (local date), used for the daily cap. */
  function endorsedToday() {
    return area()
      .get('ls_endorse_days')
      .then(function (r) {
        return (r.ls_endorse_days || {})[today()] || 0;
      });
  }

  function addEndorsed(n) {
    return area()
      .get('ls_endorse_days')
      .then(function (r) {
        var days = r.ls_endorse_days || {};
        var k = today();
        days[k] = (days[k] || 0) + n;
        Object.keys(days)
          .sort()
          .slice(0, -30)
          .forEach(function (old) {
            delete days[old];
          }); // keep 30 days
        return area()
          .set({ ls_endorse_days: days })
          .then(function () {
            return days[k];
          });
      });
  }

  return {
    SCHEMA: SCHEMA,
    KEY: KEY,
    defaults: defaults,
    merge: merge,
    migrate: migrate,
    load: load,
    update: update,
    resolveLang: resolveLang,
    endorsedToday: endorsedToday,
    addEndorsed: addEndorsed,
  };
});
