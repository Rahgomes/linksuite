import test from 'node:test';
import assert from 'node:assert/strict';
import { chat, pickModel, parseJSON, listModels, AIError } from '../ai/providers.js';

function mockFetch(routes) {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url, init, body: init.body ? JSON.parse(init.body) : null });
    const r = routes(url, init, calls.length);
    return new Response(typeof r.body === 'string' ? r.body : JSON.stringify(r.body), { status: r.status || 200 });
  };
  return calls;
}

test('parseJSON: fences, reasoning tags, surrounding text', () => {
  assert.deepEqual(parseJSON('<think>hmm {no}</think>```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseJSON('Sure! {"a":{"b":2}} hope it helps'), { a: { b: 2 } });
  assert.throws(() => parseJSON('no json here'), AIError);
});

test('pickModel: preference order and newest first', () => {
  assert.equal(pickModel('openai', ['gpt-5-mini', 'gpt-5.4-mini', 'gpt-5.4']), 'gpt-5.4-mini');
  assert.equal(pickModel('groq', ['qwen/qwen3', 'openai/gpt-oss-120b']), 'openai/gpt-oss-120b');
  assert.equal(pickModel('anthropic', ['claude-sonnet-5-5', 'claude-haiku-5-5']), 'claude-haiku-5-5');
});

test('listModels: filters and sorts (OpenAI-style)', async () => {
  mockFetch(() => ({ body: { data: [{ id: 'gpt-5-mini' }, { id: 'gpt-5.4-mini' }, { id: 'whisper-1' }, { id: 'gpt-5.4-mini-2026-03-17' }] } }));
  assert.deepEqual(await listModels('openai', { key: 'k' }), ['gpt-5.4-mini', 'gpt-5-mini']);
});

test('chat: Anthropic adapter sends the right headers and reads text blocks', async () => {
  const calls = mockFetch(() => ({ body: { content: [{ type: 'text', text: '{"ok":true}' }] } }));
  const r = await chat('anthropic', { key: 'sk-ant-x', model: 'claude-haiku-5-5' }, { system: 's', user: 'u', json: true });
  assert.deepEqual(r, { ok: true });
  const h = calls[0].init.headers;
  assert.equal(h['x-api-key'], 'sk-ant-x');
  assert.equal(h['anthropic-dangerous-direct-browser-access'], 'true');
  assert.ok(calls[0].url.endsWith('/v1/messages'));
  assert.equal(calls[0].body.model, 'claude-haiku-5-5');
});

test('chat: retired model falls back and reports the new one', async () => {
  let changed = '';
  mockFetch((url, init) => {
    if (url.endsWith('/models')) return { body: { data: [{ id: 'old-model' }, { id: 'openai/gpt-oss-120b' }] } };
    const body = JSON.parse(init.body);
    if (body.model === 'old-model') return { status: 404, body: { error: { message: 'The model `old-model` does not exist', code: 'model_not_found' } } };
    return { body: { choices: [{ message: { content: '{"fine":1}' } }] } };
  });
  const r = await chat('groq', { key: 'g', model: 'old-model' }, { system: 's', user: 'u', json: true }, (m) => { changed = m; });
  assert.deepEqual(r, { fine: 1 });
  assert.equal(changed, 'openai/gpt-oss-120b');
});

test('chat: drops unsupported params and retries', async () => {
  const calls = mockFetch((url, init) => {
    const body = JSON.parse(init.body);
    if (body.response_format) return { status: 400, body: { error: { message: "'response_format' of type 'json_object' is not supported" } } };
    return { body: { choices: [{ message: { content: 'ok {"a":1}' } }] } };
  });
  assert.deepEqual(await chat('custom', { baseUrl: 'http://localhost:11434/v1', model: 'llama3' }, { system: 's', user: 'u', json: true }), { a: 1 });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].init.headers.Authorization, undefined, 'custom endpoint without key sends no auth header');
});

test('chat: errors are classified', async () => {
  mockFetch(() => ({ status: 401, body: { error: { message: 'Invalid API Key' } } }));
  await assert.rejects(chat('groq', { key: 'bad', model: 'm' }, { system: 's', user: 'u' }), { code: 'auth' });
  mockFetch(() => ({ status: 429, body: { error: { message: 'You have no credits remaining' } } }));
  await assert.rejects(chat('openai', { key: 'k', model: 'm' }, { system: 's', user: 'u' }), { code: 'quota' });
  await assert.rejects(chat('openai', { key: '', model: 'm' }, { system: 's', user: 'u' }), { code: 'no_key' });
});

test('chat: per-minute limit is rate_limit, not quota, and short waits are retried', async () => {
  let n = 0;
  mockFetch(() => (++n === 1
    ? { status: 429, body: { error: { message: 'Rate limit reached on tokens per minute (TPM). Please try again in 0.01s. Upgrade to Dev Tier at billing' } } }
    : { body: { choices: [{ message: { content: '{"ok":1}' } }] } }));
  assert.deepEqual(await chat('groq', { key: 'k', model: 'm' }, { system: 's', user: 'u', json: true }), { ok: 1 });
  mockFetch(() => ({ status: 429, body: { error: { message: 'Rate limit reached for tokens per day (TPD). Please try again in 7m12s.' } } }));
  await assert.rejects(chat('groq', { key: 'k', model: 'm' }, { system: 's', user: 'u' }), { code: 'rate_limit' });
});

test('chat: broken JSON gets one silent retry', async () => {
  let n = 0;
  mockFetch(() => ({ body: { choices: [{ message: { content: ++n === 1 ? '{"a":' : '{"a":2}' } }] } }));
  assert.deepEqual(await chat('groq', { key: 'k', model: 'm' }, { system: 's', user: 'u', json: true }), { a: 2 });
});
