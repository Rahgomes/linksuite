// Run: node --test tests/   (no dependencies, no build)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const text = require('../lib/text.js');
const terms = require('../lib/terms.js');
const P = require('../lib/profile.js');
const { scoreProfile } = require('../lib/score.js');
const KW = require('../lib/keywords.js');
const JM = require('../lib/jobmatch.js');
const S = require('../lib/settings.js');
const api = JSON.parse(readFileSync(new URL('./fixtures/profile-api.json', import.meta.url)));
const ana = () => P.fromApi(api, 'ana-souza');

test('text: technical tokens and word boundaries', () => {
  const c = (s, v) => text.countVariants(text.normalize(s), v);
  assert.equal(c('Next.js and node.js.', ['js']), 0);
  assert.equal(c('I write JS.', ['js']), 1);
  assert.equal(c('C++ and C#', ['c']), 0);
  assert.equal(c('C++ and C#', ['c++']), 1);
  assert.equal(c('.NET Core', ['.net']), 1);
  assert.equal(c('reactive react', ['react']), 1);
  assert.equal(c('CI/CD pipelines', ['ci/cd']), 1);
  assert.equal(c('react-native app', ['react native']), 1);
  assert.equal(c('Gestão de Pessoas', ['gestao de pessoas']), 1);
  assert.equal(c('React.js, ReactJS and React', ['React', 'React.js', 'ReactJS']), 3);
});

test('terms: aliases resolve both ways', () => {
  assert.deepEqual(terms.variantsFor('reactjs'), ['React', 'React.js', 'ReactJS']);
  assert.deepEqual(terms.variantsFor('Unknown Thing'), ['Unknown Thing']);
});

test('profile: API payload normalizes', () => {
  const p = ana();
  assert.equal(p.source, 'api');
  assert.equal(p.name, 'Ana Souza');
  assert.equal(p.location, 'São Paulo, Brazil');
  assert.equal(p.industry, 'Software Development');
  assert.equal(p.positions[0].company, 'Fintech Y', 'current role first');
  assert.equal(p.positions[0].dates.end, null);
  assert.equal(p.skills.at(-1), 'Expo', 'skill names trimmed');
  assert.equal(p.skillsTotal, 31);
  assert.equal(p.hasPhoto, true);
  assert.equal(p.hasBanner, false);
  assert.equal(p.customUrl, true);
  assert.equal(P.fromApi({ included: [] }), null);
});

test('profile: slugs and skill merge', () => {
  assert.equal(P.slugFromUrl('https://www.linkedin.com/in/ana-souza/details/skills/'), 'ana-souza');
  assert.equal(P.isCustomSlug('ana-souza-4b2a91123'), false);
  const p = P.mergeSkills(ana(), ['react', 'Kubernetes']);
  assert.ok(p.skills.includes('Kubernetes'));
  assert.equal(p.skills.filter((s) => s.toLowerCase() === 'react').length, 1);
});

test('score: complete profile scores high, gaps come first', () => {
  const r = scoreProfile(ana());
  assert.ok(r.score >= 70 && r.score < 100, 'score ' + r.score);
  assert.equal(r.partial, false);
  assert.ok(['missing', 'improve'].includes(r.checks[0].status));
  assert.equal(r.checks.find((c) => c.id === 'banner').status, 'missing');
  assert.equal(r.checks.find((c) => c.id === 'photo').status, 'done');
});

test('score: page fallback skips what it cannot see', () => {
  const r = scoreProfile(P.fromPage({ slug: 'x', name: 'X', headline: 'Designer', about: '' }));
  assert.equal(r.partial, true);
  assert.equal(r.checks.find((c) => c.id === 'education').status, 'unknown');
});

test('keywords: counts per section and coverage', () => {
  const r = KW.analyze(ana(), KW.parseInput('React, node.js; Kubernetes, react'));
  assert.equal(r.rows.length, 3, 'duplicates removed');
  const react = r.rows[0];
  assert.ok(react.counts.headline >= 1 && react.counts.about >= 1 && react.counts.experience >= 1 && react.counts.skills >= 1);
  assert.equal(react.coverage, 1);
  assert.equal(r.rows[2].total, 0);
  assert.deepEqual(r.rows[2].missingIn, ['headline', 'about', 'experience', 'skills']);
});

test('jobmatch: English post', () => {
  const post = 'Requirements\n- React, TypeScript and Next.js\n- GraphQL\n- Experience with Go\nNice to have\n- Kubernetes\nWe go fast. Lets go.';
  const r = JM.match(ana(), post);
  const names = (l) => l.map((t) => t.name);
  assert.ok(names(r.matched).includes('React'));
  assert.ok(names(r.missing).includes('GraphQL'));
  assert.ok(names(r.missing).includes('Go'), 'capitalized Go is the language');
  assert.equal(r.missing.find((t) => t.name === 'Go').freq, 1, 'lowercase go is a verb');
  assert.ok(r.missing.find((t) => t.name === 'GraphQL').required);
  assert.ok(r.missing.find((t) => t.name === 'Kubernetes').bonus);
  assert.ok(!names(r.matched).includes('JavaScript'), 'js inside next.js is not JavaScript');
  assert.ok(r.score > 0 && r.score < 100);
});

test('jobmatch: Portuguese post', () => {
  const post = 'Requisitos\n- Experiência com React e Node.js\n- Inglês avançado\n- Liderança de times\nDiferenciais\n- AWS e Docker';
  const r = JM.match(ana(), post);
  const m = r.matched.map((t) => t.name), x = r.missing.map((t) => t.name);
  assert.ok(m.includes('React') && m.includes('Node.js') && m.includes('Docker') && m.includes('English'));
  assert.ok(x.includes('AWS') && x.includes('Leadership'));
});

test('settings: migrates 1.x storage', () => {
  const r = S.migrate({ groq_api_key: 'gsk_1', linksuite_lang: 'pt-BR', settings: { endorseDelay: { min: 900, max: 2000 } } });
  assert.equal(r.changed, true);
  assert.equal(r.settings.ai.provider, 'groq');
  assert.equal(r.settings.ai.providers.groq.key, 'gsk_1');
  assert.equal(r.settings.lang, 'pt-BR');
  assert.equal(r.settings.endorse.delayMin, 900);
  assert.ok(r.remove.includes('groq_api_key'));
  assert.equal(S.migrate({ ls_settings: r.settings }).changed, false);
  assert.equal(S.resolveLang({ lang: 'auto' }, 'pt-PT'), 'pt-BR');
});

test('score: 100 and Champion only when every check is done', () => {
  const full = ana();
  Object.assign(full, { hasPhoto: true, hasBanner: true, about: 'x '.repeat(800), skillsTotal: 20, location: 'SP', industry: 'IT', customUrl: true });
  full.positions = full.positions.map((x) => ({ ...x, description: 'Built and shipped '.repeat(12) }));
  for (const k of ['education', 'certifications', 'languages', 'projects']) if (!full[k].length) full[k] = [{ name: k }];
  const r = scoreProfile(full);
  assert.deepEqual(r.checks.filter((c) => c.status !== 'done').map((c) => c.id), []);
  assert.equal(r.score, 100);
  assert.equal(r.grade, 'champion');
  full.industry = '';
  const almost = scoreProfile(full);
  assert.ok(almost.score <= 99, 'score ' + almost.score);
  assert.equal(almost.grade, 'allstar');
});

test('keywords: local tips and the roles that mention a keyword', () => {
  const r = KW.analyze(ana(), ['React', 'Kubernetes']);
  const react = r.rows[0];
  assert.ok(react.roles.length >= 1 && react.roles[0].count >= 1);
  assert.equal(r.rows[1].tips[0].code, 'absent');
  const only = KW.tips({ headline: 0, about: 0, experience: 0, skills: 1 }, 1, [], 3);
  assert.equal(only[0].code, 'onlySkills');
  const strong = KW.tips({ headline: 1, about: 2, experience: 3, skills: 1 }, 7, [{}, {}], 3);
  assert.deepEqual(strong.map((t) => t.code), ['strong']);
});

test('profile language: text in English on a Portuguese profile is flagged', () => {
  const en = 'I led the team that built our design system with React and the payments flow for years.';
  const p = { headline: 'Front-end Engineer', about: en + ' ' + en, positions: [], locales: ['pt'] };
  assert.equal(P.contentLanguage(p), 'en');
  assert.equal(P.languageInsight(p).code, 'mismatch');
  assert.equal(P.languageInsight({ ...p, locales: ['pt', 'en'] }).code, 'multi');
  assert.equal(P.languageInsight({ ...p, locales: ['en'] }).code, 'single');
  assert.equal(P.languageInsight({ ...p, about: 'short', locales: ['pt'] }), null);
});
