// storage/storage-manager.js - Wrapper around chrome.storage.local
var StorageManager = {
  get: function (keys) {
    return chrome.storage.local.get(keys);
  },

  set: function (data) {
    return chrome.storage.local.set(data);
  },

  getSkillsData: function () {
    return this.get(['currentProfile', 'currentSkills', 'lastUpdated', 'pageUrl', 'isOwnProfile', 'canEndorse']).then(function (data) {
      return {
        profileName: data.currentProfile || null,
        skills: data.currentSkills || [],
        lastUpdated: data.lastUpdated || null,
        pageUrl: data.pageUrl || null,
        isOwnProfile: data.isOwnProfile || false,
        canEndorse: data.canEndorse !== undefined ? data.canEndorse : true,
      };
    });
  },

  getHistory: function () {
    return this.get('endorsementHistory').then(function (data) {
      return data.endorsementHistory || [];
    });
  },

  getLanguage: function () {
    return this.get('linksuite_lang').then(function (data) {
      return data.linksuite_lang || 'en';
    });
  },

  setLanguage: function (lang) {
    return this.set({ linksuite_lang: lang });
  },

  clearCurrent: function () {
    return chrome.storage.local.remove(['currentProfile', 'currentSkills', 'lastUpdated', 'pageUrl']);
  },

  // AI API key management
  getApiKey: function () {
    return this.get('groq_api_key').then(function (data) {
      return data.groq_api_key || null;
    });
  },

  setApiKey: function (key) {
    return this.set({ groq_api_key: key });
  },

  // AI results cache (1h TTL, max 20 profiles)
  getAICache: function (profileUrl) {
    return this.get('ai_cache').then(function (data) {
      var cache = data.ai_cache || {};
      var entry = cache[profileUrl];
      if (entry && (Date.now() - entry.timestamp) < 3600000) {
        return entry.data;
      }
      return null;
    });
  },

  setAICache: function (profileUrl, aiData) {
    return this.get('ai_cache').then(function (existing) {
      var cache = existing.ai_cache || {};
      cache[profileUrl] = { data: aiData, timestamp: Date.now() };
      var keys = Object.keys(cache);
      if (keys.length > 20) {
        delete cache[keys[0]];
      }
      return chrome.storage.local.set({ ai_cache: cache });
    });
  },
};
