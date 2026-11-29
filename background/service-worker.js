// background/service-worker.js - LinkSuite service worker (Manifest V3)
// IMPORTANT: All event listeners must be registered synchronously at the top level

import { AI_SYSTEM_PROMPT } from '../ai/prompt.js';
import { parseProfileHTML } from '../ai/profile-parser.js';

var GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
// Groq retires models without notice: try each in order and skip the ones that no longer exist.
var GROQ_MODELS = ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'];

// Badge and tab management
chrome.tabs.onUpdated.addListener(function (tabId, changeInfo, tab) {
  if (changeInfo.url || changeInfo.status === 'complete') {
    updateBadge(tabId, tab.url);
  }
});

chrome.tabs.onActivated.addListener(function (activeInfo) {
  chrome.tabs.get(activeInfo.tabId).then(function (tab) {
    updateBadge(activeInfo.tabId, tab.url);
  }).catch(function () {
    // Tab might not exist
  });
});

// Message handling - must return true for async responses
chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  switch (message.type) {
    case 'linksuite:endorsement-complete':
      handleEndorsementComplete(message, sender);
      return false;

    case 'linksuite:selector-failure':
      console.warn('[LinkSuite SW] Selector failure reported:', message.data);
      return false;

    case 'linksuite:ai-analyze':
      handleAIAnalyze(message.data, sendResponse);
      return true; // async response

    case 'linksuite:ai-check-key':
      chrome.storage.local.get('groq_api_key', function (data) {
        sendResponse({ hasKey: !!data.groq_api_key });
      });
      return true;

    case 'linksuite:ai-save-key':
      chrome.storage.local.set({ groq_api_key: message.data.key }, function () {
        sendResponse({ success: true });
      });
      return true;
  }
});

// Extension install/update
chrome.runtime.onInstalled.addListener(function (details) {
  if (details.reason === 'install') {
    chrome.storage.local.set({
      settings: {
        endorseDelay: { min: 800, max: 2500 },
        autoScroll: true,
      },
      endorsementHistory: [],
    });
    console.log('[LinkSuite] Extension installed, defaults set');
  }
});

/**
 * Update the action badge based on current tab URL.
 */
function updateBadge(tabId, url) {
  if (!url) return;

  var isSkills = /linkedin\.com\/in\/[^/]+\/details\/skills/.test(url);

  if (isSkills) {
    chrome.action.setBadgeText({ text: 'ON', tabId: tabId });
    chrome.action.setBadgeBackgroundColor({ color: '#0A66C2', tabId: tabId });
  } else {
    chrome.action.setBadgeText({ text: '', tabId: tabId });
  }
}

/**
 * Handle endorsement complete - log to history.
 */
function handleEndorsementComplete(message, sender) {
  chrome.storage.local.get('endorsementHistory', function (storage) {
    var history = storage.endorsementHistory || [];
    history.push({
      timestamp: Date.now(),
      url: sender.tab ? sender.tab.url : '',
      results: message.data,
    });
    if (history.length > 100) {
      history = history.slice(history.length - 100);
    }
    chrome.storage.local.set({ endorsementHistory: history });
  });
}

/**
 * Handle AI analysis request from popup.
 * 1. Check cache
 * 2. Fetch LinkedIn profile page for extra context
 * 3. Call Groq API
 * 4. Cache and return results
 */
async function handleAIAnalyze(data, sendResponse) {
  try {
    var pageUrl = data.pageUrl || '';
    var skills = data.skills || [];
    var profileName = data.profileName || '';
    var lang = data.lang === 'pt-BR' ? 'pt-BR' : 'en';

    // Extract username from URL
    var usernameMatch = pageUrl.match(/linkedin\.com\/in\/([^/]+)/);
    var username = usernameMatch ? usernameMatch[1] : '';
    var profileUrl = username ? 'https://www.linkedin.com/in/' + username + '/' : '';

    // Check cache first
    var cacheKey = profileUrl ? profileUrl + '|' + lang : '';
    var cacheResult = await checkAICache(cacheKey);
    if (cacheResult) {
      console.log('[LinkSuite SW] AI cache hit for', cacheKey);
      sendResponse({ success: true, data: cacheResult });
      return;
    }

    // Get API key
    var keyData = await chrome.storage.local.get('groq_api_key');
    var apiKey = keyData.groq_api_key;
    if (!apiKey) {
      sendResponse({ success: false, error: 'no_key' });
      return;
    }

    // Fetch profile page for extra context (headline, about, experience)
    var profileData = {
      nome: profileName,
      headline: '',
      localizacao: '',
      sobre: '',
      cargo_atual: '',
      cargos_anteriores: [],
      skills_atual: skills.map(function (s) { return s.name || s; }),
      idioma_resposta: lang,
    };

    if (profileUrl) {
      try {
        var profileHTML = await fetch(profileUrl, { credentials: 'include' });
        if (profileHTML.ok) {
          var html = await profileHTML.text();
          var parsed = parseProfileHTML(html);
          profileData.headline = parsed.headline || '';
          profileData.sobre = parsed.about || '';
          profileData.localizacao = parsed.location || '';
          if (parsed.experience && parsed.experience.length > 0) {
            profileData.cargo_atual = parsed.experience[0] || '';
            profileData.cargos_anteriores = parsed.experience.slice(1);
          }
        }
      } catch (fetchError) {
        console.warn('[LinkSuite SW] Profile fetch failed (using skills only):', fetchError.message);
        // Continue without profile data - skills alone still work
      }
    }

    console.log('[LinkSuite SW] Calling Groq API for', profileName);

    // Call Groq API (falls back to the next model if one was retired)
    var groqResponse = null;
    for (var m = 0; m < GROQ_MODELS.length; m++) {
      groqResponse = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ' + apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: GROQ_MODELS[m],
          messages: [
            { role: 'system', content: AI_SYSTEM_PROMPT },
            { role: 'user', content: JSON.stringify(profileData, null, 2) },
          ],
          temperature: 0.4,
          response_format: { type: 'json_object' },
        }),
      });
      if (groqResponse.status !== 404 && groqResponse.status !== 400) break;
      var probe = await groqResponse.clone().text();
      if (probe.indexOf('model_not_found') === -1 && probe.indexOf('decommissioned') === -1) break;
      console.warn('[LinkSuite SW] Model unavailable, trying next:', GROQ_MODELS[m]);
    }

    if (!groqResponse.ok) {
      var errorBody = await groqResponse.text();
      console.error('[LinkSuite SW] Groq API error:', groqResponse.status, errorBody);

      if (groqResponse.status === 401) {
        sendResponse({ success: false, error: 'invalid_key' });
      } else if (groqResponse.status === 429) {
        sendResponse({ success: false, error: 'rate_limit' });
      } else {
        sendResponse({ success: false, error: 'api_error', details: groqResponse.status });
      }
      return;
    }

    var groqData = await groqResponse.json();
    var aiContent = groqData.choices[0].message.content;
    var aiResult = JSON.parse(aiContent);

    // Cache the result
    await saveAICache(cacheKey, aiResult);

    console.log('[LinkSuite SW] AI analysis complete for', profileName);
    sendResponse({ success: true, data: aiResult });

  } catch (error) {
    console.error('[LinkSuite SW] AI analysis failed:', error);
    sendResponse({ success: false, error: 'parse_error', details: error.message });
  }
}

/**
 * Check AI cache for a profile URL.
 */
async function checkAICache(profileUrl) {
  if (!profileUrl) return null;
  var data = await chrome.storage.local.get('ai_cache');
  var cache = data.ai_cache || {};
  var entry = cache[profileUrl];
  if (entry && (Date.now() - entry.timestamp) < 3600000) {
    return entry.data;
  }
  return null;
}

/**
 * Save AI result to cache.
 */
async function saveAICache(profileUrl, aiData) {
  if (!profileUrl) return;
  var existing = await chrome.storage.local.get('ai_cache');
  var cache = existing.ai_cache || {};
  cache[profileUrl] = { data: aiData, timestamp: Date.now() };
  var keys = Object.keys(cache);
  if (keys.length > 20) {
    delete cache[keys[0]];
  }
  await chrome.storage.local.set({ ai_cache: cache });
}

console.log('[LinkSuite] Service worker loaded');
