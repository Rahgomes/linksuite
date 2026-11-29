// lib/constants.js - Shared constants for LinkSuite
var LINKSUITE = window.LINKSUITE || {};

LINKSUITE.CONSTANTS = {
  // URL pattern for skills page detection
  SKILLS_PAGE_REGEX: /linkedin\.com\/in\/[^/]+\/details\/skills\/?/,

  // Multilingual label maps for LinkedIn button/text matching
  LABELS: {
    endorse: ['Endorse', 'Recomendar', 'Recommander', 'Empfehlen', 'Consiglia'],
    endorsed: ['Endorsed', 'Recomendada', 'Recommandé', 'Empfohlen', 'Consigliata'],
    skills: ['Skills', 'Competências', 'Compétences', 'Kenntnisse', 'Competenze'],
  },

  // Timing for endorsement clicks (ms)
  ENDORSE_DELAY_MIN: 800,
  ENDORSE_DELAY_MAX: 2500,

  // Retry configuration for selector failures
  SELECTOR_RETRY_ATTEMPTS: 3,
  SELECTOR_RETRY_DELAY: 1000,

  // Scroll wait time for lazy-loaded skills (ms)
  SCROLL_WAIT: 500,

  // Wait time after SPA navigation for DOM to settle (ms)
  NAV_SETTLE_DELAY: 1500,

  // Language configuration
  LANGUAGES: { EN: 'en', PT_BR: 'pt-BR' },
  DEFAULT_LANGUAGE: 'en',
  LANGUAGE_STORAGE_KEY: 'linksuite_lang',

  // Feature definitions
  FEATURES: {
    SKILLS_RECOMMENDER: 'skills-recommender',
    AI_ADVISOR: 'ai-advisor',
  },

  // AI configuration
  AI: {
    GROQ_API_URL: 'https://api.groq.com/openai/v1/chat/completions',
    GROQ_MODELS: ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'],
    CACHE_TTL: 3600000, // 1 hour
    MAX_CACHED_PROFILES: 20,
  },
};

window.LINKSUITE = LINKSUITE;
