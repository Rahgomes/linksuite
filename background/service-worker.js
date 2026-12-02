// background/service-worker.js - LinkSuite background (MV3 service worker on Chromium, event page on Firefox).
// Listeners are registered synchronously at the top level.

import '../lib/settings.js';
import { PROVIDERS, listModels, pickModel, chat, originFor } from '../ai/providers.js';
import { analysisPrompt, rewritePrompt } from '../ai/prompt.js';

var Settings = self.LinkSuite.settings;
var CACHE_KEY = 'ls_ai_cache';
var CACHE_TTL = 6 * 60 * 60 * 1000;
var CACHE_MAX = 20;

// ---------- Badge: "ON" on a Skills page, a dot on any other profile ----------
chrome.tabs.onUpdated.addListener(function (tabId, changeInfo, tab) {
  if (changeInfo.url || changeInfo.status === 'complete') updateBadge(tabId, tab.url);
});
chrome.tabs.onActivated.addListener(function (info) {
  chrome.tabs.get(info.tabId).then(function (tab) { updateBadge(info.tabId, tab.url); }).catch(function () {});
});

function updateBadge(tabId, url) {
  if (!url) return;
  var skills = /linkedin\.com\/in\/[^/]+\/details\/skills/.test(url);
  var profile = /linkedin\.com\/in\/[^/?#]+/.test(url);
  chrome.action.setBadgeText({ text: skills ? 'ON' : profile ? '•' : '', tabId: tabId });
  chrome.action.setBadgeBackgroundColor({ color: '#0A66C2', tabId: tabId });
}

// ---------- Install and update: defaults and migration from 1.x ----------
chrome.runtime.onInstalled.addListener(function (details) {
  Settings.load().catch(function (e) { console.warn('[LinkSuite] settings migration failed', e); });
  // 1.x kept the last skills page on disk; 2.0 keeps it only in the tab.
  chrome.storage.local.remove(['currentSkills', 'currentProfile', 'isOwnProfile', 'canEndorse', 'lastUpdated', 'pageUrl']);
  if (details.reason === 'install') {
    chrome.storage.local.set({ endorsementHistory: [] });
  }
});

// ---------- Messages ----------
chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  var handler = HANDLERS[message && message.type];
  if (!handler) return false;
  // Only our own pages (popup, side panel, options, report) may use AI and settings handlers;
  // content scripts on LinkedIn may only report endorsement events.
  var fromExtensionPage = sender && sender.id === chrome.runtime.id && String(sender.url || '').indexOf(chrome.runtime.getURL('')) === 0;
  var fromContent = sender && sender.id === chrome.runtime.id && sender.tab && CONTENT_MESSAGES[message.type];
  if (!fromExtensionPage && !fromContent) return false;
  Promise.resolve()
    .then(function () { return handler(message.data || {}, sender); })
    .then(function (result) { sendResponse(Object.assign({ ok: true }, result)); })
    .catch(function (e) {
      sendResponse({ ok: false, code: e.code || 'error', message: e.message || String(e) });
    });
  return true; // async
});

var CONTENT_MESSAGES = { 'linksuite:endorsement-complete': 1, 'ls:endorsed-one': 1, 'ls:endorse-quota': 1, 'linksuite:selector-failure': 1 };

var HANDLERS = {
  'linksuite:endorsement-complete': function (data, sender) {
    return recordEndorsements(data, sender).then(function () { return {}; });
  },
  'ls:endorsed-one': function () {
    // Counted one by one, as each endorsement happens, so two tabs share the same daily limit.
    return Promise.all([Settings.addEndorsed(1), Settings.load()]).then(function (r) {
      return { today: r[0], cap: r[1].endorse.dailyCap };
    });
  },
  'ls:endorse-quota': async function () {
    var s = await Settings.load();
    var done = await Settings.endorsedToday();
    return { today: done, cap: s.endorse.dailyCap, remaining: Math.max(0, s.endorse.dailyCap - done), delayMin: s.endorse.delayMin, delayMax: s.endorse.delayMax, confirmBulk: s.endorse.confirmBulk };
  },
  'linksuite:selector-failure': function (data) {
    console.warn('[LinkSuite] Selector failure:', data);
    return {};
  },
  'ls:ai-providers': function () {
    var list = Object.keys(PROVIDERS).map(function (id) {
      var p = PROVIDERS[id];
      return { id: id, origin: id === 'custom' ? '' : originFor(id, {}), label: p.label, keyUrl: p.keyUrl, keyPrefix: p.keyPrefix, freeTier: !!p.freeTier, keyOptional: !!p.keyOptional, custom: id === 'custom' };
    });
    return { providers: list };
  },
  'ls:ai-models': async function (data) {
    var ids = await listModels(data.provider, data.cfg || {});
    return { models: ids, suggested: pickModel(data.provider, ids) };
  },
  'ls:ai-test': async function (data) {
    var t0 = Date.now();
    var cfg = Object.assign({}, data.cfg);
    var reply = await chat(data.provider, cfg, { system: 'Reply with the JSON {"ok":true}.', user: 'ping', json: true, temperature: 0 },
      function (m) { cfg.model = m; });
    return { model: cfg.model, ms: Date.now() - t0, reply: reply };
  },
  'ls:ai-origin': function (data) {
    return { origin: originFor(data.provider, data.cfg) };
  },
  'ls:ai-analyze': function (data) {
    return runAI('analyze', data);
  },
  'ls:ai-rewrite': function (data) {
    return runAI('rewrite', data);
  },
  'ls:ai-clear-cache': function () {
    return chrome.storage.local.remove(CACHE_KEY).then(function () { return {}; });
  },
};

// ---------- AI ----------
function hash(s) {
  var h = 0;
  for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

async function runAI(kind, data) {
  var s = await Settings.load();
  var id = s.ai.provider;
  if (!id || !PROVIDERS[id]) { var err = new Error('Choose an AI provider in Settings.'); err.code = 'no_key'; throw err; }
  var cfg = Object.assign({}, s.ai.providers[id] || {});
  var profile = data.profile;
  if (!profile) { var e2 = new Error('Profile not loaded.'); e2.code = 'no_profile'; throw e2; }
  var lang = data.lang === 'pt-BR' ? 'pt-BR' : 'en';
  var goal = (data.goal != null ? data.goal : s.careerGoal) || '';
  // Any change in what the model would read (profile, goal, job, missing terms) is a new answer.
  var fingerprint = JSON.stringify([goal, data.job || '', data.missing || [], profile]);
  var key = [kind, profile.slug, lang, id, cfg.model || '', hash(fingerprint)].join('|');

  if (!data.force) {
    var cached = await readCache(key);
    if (cached) return { result: cached.result, model: cached.model, provider: id, providerLabel: PROVIDERS[id].label, cached: true, at: cached.at };
  }
  // cacheOnly: the popup restores the last answer on open without spending a request.
  if (data.cacheOnly) return { result: null, provider: id, providerLabel: PROVIDERS[id].label };

  var origin = originFor(id, cfg);
  if (origin && !(await chrome.permissions.contains({ origins: [origin] }))) {
    var e3 = new Error('Allow access to the AI provider first.'); e3.code = 'permission'; throw e3;
  }
  var prompt = kind === 'analyze'
    ? analysisPrompt(profile, { lang: lang, goal: goal })
    : rewritePrompt(profile, { lang: lang, goal: goal, job: data.job, missing: data.missing });
  var result = await chat(id, cfg, prompt, function (model) {
    cfg.model = model;
    var patch = { ai: { providers: {} } };
    patch.ai.providers[id] = { model: model };
    Settings.update(patch); // remember the model that works
  });
  var entry = { result: sanitize(kind, result), model: cfg.model, at: Date.now() };
  await writeCache(key, entry);
  return { result: entry.result, model: entry.model, provider: id, providerLabel: PROVIDERS[id].label, cached: false, at: entry.at };
}

/** Keep only the expected shape, as plain strings. The popup renders with textContent, this is a second fence. */
function sanitize(kind, r) {
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max || 600) : ''; }
  function strs(v, n, max) { return Array.isArray(v) ? v.map(function (x) { return str(x, max); }).filter(Boolean).slice(0, n) : []; }
  if (kind === 'rewrite') {
    r = r && typeof r === 'object' ? r : {};
    return { headlines: strs(r.headlines, 3, 260), about: str(r.about, 2600), keywords_used: strs(r.keywords_used, 20, 60), notes: strs(r.notes, 3, 300) };
  }
  r = r && typeof r === 'object' ? r : {};
  var sum = r.summary && typeof r.summary === 'object' ? r.summary : {};
  var priorities = { high: 1, medium: 1, low: 1 };
  return {
    summary: { area: str(sum.area, 120), seniority: str(sum.seniority, 80), focus: str(sum.focus, 300) },
    strengths: strs(r.strengths, 6, 300),
    gaps: strs(r.gaps, 6, 300),
    skills: (Array.isArray(r.skills) ? r.skills : []).filter(function (k) { return k && typeof k === 'object'; }).slice(0, 20).map(function (k) {
      var p = String(k.priority || '').toLowerCase();
      return { name: str(k.name, 80), type: str(k.type, 20).toLowerCase() || 'other', priority: priorities[p] ? p : 'medium', reason: str(k.reason, 300) };
    }).filter(function (k) { return k.name; }),
    observations: strs(r.observations, 4, 300),
  };
}

/** Drop expired answers from disk, not only from reads: the policy promises 6 hours. */
function prune(all) {
  var now = Date.now();
  Object.keys(all).forEach(function (k) { if (!all[k] || now - all[k].at >= CACHE_TTL) delete all[k]; });
  return all;
}

async function readCache(key) {
  var stored = (await chrome.storage.local.get(CACHE_KEY))[CACHE_KEY] || {};
  var count = Object.keys(stored).length;
  var all = prune(stored);
  if (Object.keys(all).length !== count) {
    var save = {}; save[CACHE_KEY] = all;
    await chrome.storage.local.set(save);
  }
  return all[key] || null;
}

async function writeCache(key, entry) {
  var all = prune((await chrome.storage.local.get(CACHE_KEY))[CACHE_KEY] || {});
  all[key] = entry;
  var keys = Object.keys(all).sort(function (a, b) { return all[a].at - all[b].at; });
  while (keys.length > CACHE_MAX) delete all[keys.shift()];
  var save = {}; save[CACHE_KEY] = all;
  await chrome.storage.local.set(save);
}

// ---------- Endorsement history and daily counter ----------
async function recordEndorsements(results, sender) {
  var r = await chrome.storage.local.get('endorsementHistory');
  var history = r.endorsementHistory || [];
  history.push({ timestamp: Date.now(), url: sender && sender.tab ? sender.tab.url : '', results: results });
  if (history.length > 100) history = history.slice(-100);
  await chrome.storage.local.set({ endorsementHistory: history });
  // The daily counter was already updated per endorsement (ls:endorsed-one).
}
