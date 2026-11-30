// ai/providers.js - One interface for every model provider the user may bring (ES module).
// OpenAI-compatible providers share one adapter; Anthropic has its own.

export var PROVIDERS = {
  groq: {
    label: 'Groq',
    style: 'openai',
    baseUrl: 'https://api.groq.com/openai/v1',
    keyUrl: 'https://console.groq.com/keys',
    keyPrefix: 'gsk_',
    freeTier: true,
    prefer: [/gpt-oss-120b/, /qwen/, /llama-.*70b/, /gpt-oss/],
    exclude: /whisper|guard|tts|orpheus|allam|prompt/i,
  },
  openrouter: {
    label: 'OpenRouter',
    style: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    keyUrl: 'https://openrouter.ai/keys',
    keyPrefix: 'sk-or-',
    freeTier: true,
    prefer: [/^openai\/gpt-oss-120b/, /^google\/gemini-[\d.]+-flash$/, /^anthropic\/claude-haiku/, /:free$/],
    exclude: /image|audio|embed|tts|vision-only|:(?!free\b)[a-z]+$/i,
    headers: { 'HTTP-Referer': 'https://github.com/Rahgomes/linksuite', 'X-Title': 'LinkSuite' },
  },
  openai: {
    label: 'OpenAI',
    style: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    keyUrl: 'https://platform.openai.com/api-keys',
    keyPrefix: 'sk-',
    prefer: [/^gpt-\d+(\.\d+)?-mini$/, /^gpt-\d+(\.\d+)?$/],
    exclude:
      /audio|realtime|tts|transcri|image|embedding|search|moderation|whisper|dall|davinci|babbage|instruct|codex|-pro|nano|\d{4}-\d{2}-\d{2}|chat-latest|computer|deep-research|sora/i,
    noTemperature: true,
  },
  gemini: {
    label: 'Google Gemini',
    style: 'openai',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    keyUrl: 'https://aistudio.google.com/apikey',
    keyPrefix: 'AIza',
    freeTier: true,
    include: /^gemini-/,
    prefer: [/^gemini-[\d.]+-flash$/, /^gemini-flash-latest$/, /^gemini-[\d.]+-pro$/],
    exclude:
      /image|tts|embedding|omni|nano|banana|aqa|imagen|veo|customtools|live|preview|lite|learnlm|gemma|transcribe|audio|decision/i,
  },
  anthropic: {
    label: 'Anthropic Claude',
    style: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    keyUrl: 'https://console.anthropic.com/settings/keys',
    keyPrefix: 'sk-ant-',
    prefer: [/haiku/, /sonnet/],
    exclude: /claude-(instant|2|3-)/i,
  },
  deepseek: {
    label: 'DeepSeek',
    style: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    keyUrl: 'https://platform.deepseek.com/api_keys',
    keyPrefix: 'sk-',
    prefer: [/deepseek-chat/],
    exclude: /coder/i,
  },
  mistral: {
    label: 'Mistral',
    style: 'openai',
    baseUrl: 'https://api.mistral.ai/v1',
    keyUrl: 'https://console.mistral.ai/api-keys',
    keyPrefix: '',
    prefer: [/^mistral-small-latest$/, /^mistral-medium-latest$/, /^mistral-large-latest$/],
    exclude: /embed|moderation|ocr|codestral|pixtral|voxtral/i,
  },
  custom: {
    label: 'Custom (OpenAI-compatible)',
    style: 'openai',
    baseUrl: '',
    keyOptional: true,
    keyUrl: '',
    keyPrefix: '',
    prefer: [],
    exclude: /embed|whisper|tts/i,
  },
};

var TIMEOUT_MS = 60000;

export class AIError extends Error {
  // code: 'no_key' | 'auth' | 'quota' | 'rate_limit' | 'model' | 'network' | 'bad_response' | 'permission'
  constructor(code, message, status) {
    super(message || code);
    this.code = code;
    this.status = status || 0;
  }
}

function baseUrlOf(id, cfg) {
  var url = id === 'custom' ? cfg.baseUrl || '' : PROVIDERS[id].baseUrl;
  return url.replace(/\/+$/, '');
}

function headersFor(id, cfg) {
  var p = PROVIDERS[id];
  var h = { 'Content-Type': 'application/json' };
  if (p.style === 'anthropic') {
    h['x-api-key'] = cfg.key;
    h['anthropic-version'] = '2023-06-01';
    h['anthropic-dangerous-direct-browser-access'] = 'true';
  } else if (cfg.key) {
    h['Authorization'] = 'Bearer ' + cfg.key;
  }
  return Object.assign(h, p.headers || {});
}

async function request(url, init) {
  var res, body;
  // One quiet retry for overloaded providers (502/503/504).
  for (var i = 0; i < 2; i++) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () {
      ctrl.abort();
    }, TIMEOUT_MS);
    try {
      res = await fetch(url, Object.assign({}, init, { signal: ctrl.signal }));
      body = await res.text();
    } catch (e) {
      throw e && e.name === 'AbortError'
        ? new AIError(
            'network',
            'The provider took more than ' +
              TIMEOUT_MS / 1000 +
              ' s to answer. Try again or pick a faster model.',
          )
        : new AIError(
            'network',
            'Could not reach ' + new URL(url).host + '. Check your connection or the endpoint URL.',
          );
    } finally {
      clearTimeout(timer);
    }
    if (i === 0 && res.status >= 502 && res.status <= 504) {
      await new Promise(function (r) {
        setTimeout(r, 1500);
      });
      continue;
    }
    break;
  }
  if (!res.ok) throw classify(res.status, body);
  try {
    return JSON.parse(body);
  } catch (e) {
    throw new AIError('bad_response', 'The provider returned something that is not JSON.');
  }
}

function classify(status, body) {
  var msg = '';
  try {
    var j = JSON.parse(body);
    msg = (j.error && (j.error.message || j.error)) || j.message || '';
  } catch (e) {
    msg = body.slice(0, 200);
  }
  msg = String(msg);
  if (status === 401 || status === 403) return new AIError('auth', msg || 'The key was rejected.', status);
  // Per-minute limits mention billing too ("upgrade your tier"): classify them first.
  if (status === 429 && /rate limit|per minute|per day|\bTPM\b|\bRPM\b|try again in/i.test(msg)) {
    var e429 = new AIError('rate_limit', msg, status);
    var wait = msg.match(/try again in\s+(?:(\d+)m)?\s*([\d.]+)\s*s/i);
    if (wait) e429.retryAfter = (Number(wait[1] || 0) * 60 + Number(wait[2])) * 1000;
    return e429;
  }
  if (/insufficient_quota|credits|billing|quota exceeded|payment/i.test(msg))
    return new AIError('quota', msg, status);
  if (status === 429)
    return new AIError('rate_limit', msg || 'Rate limit reached. Wait a minute and try again.', status);
  if (
    /model|decommission|not.?found|does not exist|unsupported/i.test(msg) &&
    (status === 400 || status === 404)
  ) {
    return new AIError('model', msg, status);
  }
  if (status >= 500)
    return new AIError(
      'network',
      msg || 'The provider is overloaded (HTTP ' + status + '). Try again in a moment or pick another model.',
      status,
    );
  return new AIError('bad_response', msg || 'HTTP ' + status, status);
}

/** Natural sort, newest-looking ids first ("gpt-5.4-mini" before "gpt-5-mini"). */
function newestFirst(a, b) {
  return b.localeCompare(a, 'en', { numeric: true, sensitivity: 'base' });
}

/** Available chat models for a provider, filtered and sorted. */
export async function listModels(id, cfg) {
  var p = PROVIDERS[id];
  if (!p) throw new AIError('bad_response', 'Unknown provider ' + id);
  if (!cfg.key && !p.keyOptional) throw new AIError('no_key', 'Add your API key first.');
  var url = baseUrlOf(id, cfg) + '/models' + (p.style === 'anthropic' ? '?limit=100' : '');
  var json = await request(url, { headers: headersFor(id, cfg) });
  var ids = (json.data || json.models || [])
    .map(function (m) {
      return String(m.id || m.name || '').replace(/^models\//, '');
    })
    .filter(function (m) {
      return m && !(p.exclude && p.exclude.test(m)) && (!p.include || p.include.test(m));
    });
  ids = Array.from(new Set(ids)).sort(newestFirst);
  if (id === 'openrouter') {
    // Free models first, they are what most people try first.
    ids.sort(function (a, b) {
      return (/:free$/.test(b) ? 1 : 0) - (/:free$/.test(a) ? 1 : 0);
    });
  }
  return ids;
}

/** Best default from a list, following the provider's preference rules. */
export function pickModel(id, ids, avoid) {
  var p = PROVIDERS[id];
  var pool = ids
    .filter(function (m) {
      return !avoid || avoid.indexOf(m) === -1;
    })
    .sort(newestFirst);
  for (var i = 0; i < (p.prefer || []).length; i++) {
    var hit = pool.find(function (m) {
      return p.prefer[i].test(m);
    });
    if (hit) return hit;
  }
  return pool[0] || '';
}

/** Strip reasoning tags and code fences, then parse the outermost JSON object. */
export function parseJSON(raw) {
  var s = String(raw || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim();
  var fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1];
  var start = s.indexOf('{'),
    end = s.lastIndexOf('}');
  if (start === -1 || end <= start)
    throw new AIError('bad_response', 'The model did not return JSON. Try another model.');
  try {
    return JSON.parse(s.slice(start, end + 1));
  } catch (e) {
    throw new AIError('bad_response', 'The model returned broken JSON. Try again or pick another model.');
  }
}

async function chatOpenAI(id, cfg, model, prompt) {
  var p = PROVIDERS[id];
  var body = {
    model: model,
    messages: [
      { role: 'system', content: prompt.system },
      { role: 'user', content: prompt.user },
    ],
  };
  if (!p.noTemperature) body.temperature = prompt.temperature == null ? 0.4 : prompt.temperature;
  if (prompt.json) body.response_format = { type: 'json_object' };
  var url = baseUrlOf(id, cfg) + '/chat/completions';
  for (var attempt = 0; attempt < 3; attempt++) {
    try {
      var json = await request(url, {
        method: 'POST',
        headers: headersFor(id, cfg),
        body: JSON.stringify(body),
      });
      var choice = json.choices && json.choices[0];
      var content = choice && choice.message && (choice.message.content || '');
      if (Array.isArray(content))
        content = content
          .map(function (c) {
            return c.text || '';
          })
          .join('');
      if (!content) throw new AIError('bad_response', 'The model returned an empty answer.');
      return content;
    } catch (e) {
      // Some models refuse optional parameters: drop the one named in the error and retry.
      var m = String(e.message || '');
      if (e.code !== 'auth' && /response_format|json_object|json mode/i.test(m) && body.response_format) {
        delete body.response_format;
        continue;
      }
      if (e.code !== 'auth' && /temperature/i.test(m) && 'temperature' in body) {
        delete body.temperature;
        continue;
      }
      throw e;
    }
  }
  throw new AIError('bad_response', 'The provider kept rejecting the request.');
}

async function chatAnthropic(id, cfg, model, prompt) {
  var json = await request(baseUrlOf(id, cfg) + '/messages', {
    method: 'POST',
    headers: headersFor(id, cfg),
    body: JSON.stringify({
      model: model,
      max_tokens: prompt.maxTokens || 4096,
      system:
        prompt.system +
        (prompt.json ? '\n\nAnswer with one JSON object only, no text before or after it.' : ''),
      messages: [{ role: 'user', content: prompt.user }],
    }),
  });
  var text = (json.content || [])
    .filter(function (c) {
      return c.type === 'text';
    })
    .map(function (c) {
      return c.text;
    })
    .join('');
  if (!text) throw new AIError('bad_response', 'The model returned an empty answer.');
  return text;
}

/**
 * Run a prompt. If the configured model was retired, pick the next best one and report it back
 * through `onModelChange` so the caller can save it.
 * @param {string} id provider id
 * @param {{key:string, model:string, baseUrl?:string}} cfg
 * @param {{system:string, user:string, json?:boolean, temperature?:number}} prompt
 */
export async function chat(id, cfg, prompt, onModelChange) {
  var p = PROVIDERS[id];
  if (!p) throw new AIError('no_key', 'Choose an AI provider in Settings.');
  if (!cfg || (!cfg.key && !p.keyOptional)) throw new AIError('no_key', 'Add your API key in Settings.');
  if (id === 'custom' && !cfg.baseUrl) throw new AIError('no_key', 'Add the endpoint URL in Settings.');
  var model = cfg.model;
  var tried = [];
  if (!model) {
    model = pickModel(id, await listModels(id, cfg));
    if (model && onModelChange) onModelChange(model);
  }
  var retriedBadJson = false,
    waited = false;
  for (var i = 0; i < 4; i++) {
    try {
      var run = p.style === 'anthropic' ? chatAnthropic : chatOpenAI;
      var text = await run(id, cfg, model, prompt);
      return prompt.json ? parseJSON(text) : text;
    } catch (e) {
      // Models sometimes break JSON once: one silent retry.
      if (e.code === 'bad_response' && !retriedBadJson) {
        retriedBadJson = true;
        continue;
      }
      // The provider said how long to wait, and it is short: wait once instead of failing.
      if (e.code === 'rate_limit' && e.retryAfter && e.retryAfter <= 20000 && !waited) {
        waited = true;
        await new Promise(function (res) {
          setTimeout(res, e.retryAfter + 500);
        });
        continue;
      }
      // Retired model, or a model the provider says is overloaded right now: try the next best one.
      var overloaded = e.code === 'network' && e.status >= 502 && e.status <= 504;
      if (e.code !== 'model' && !overloaded) throw e;
      tried.push(model);
      var next = pickModel(id, await listModels(id, cfg), tried);
      if (!next) throw e;
      model = next;
      if (onModelChange) onModelChange(model);
    }
  }
  throw new AIError('model', 'No working model found for ' + p.label + '.');
}

/** Host pattern a provider needs, for chrome.permissions checks. */
export function originFor(id, cfg) {
  var url = baseUrlOf(id, cfg || {});
  try {
    var u = new URL(url);
    return u.protocol + '//' + u.host + '/*';
  } catch (e) {
    return '';
  }
}
