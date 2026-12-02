// lib/score.js - Deterministic profile score (0 to 100) with a checklist of fixes. No AI.
(function (root, factory) {
  var text = typeof module === 'object' && module.exports ? require('./text.js') : root.LinkSuite.text;
  var api = factory(text);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LinkSuite = root.LinkSuite || {}; root.LinkSuite.score = api; }
})(typeof self !== 'undefined' ? self : this, function (text) {
  'use strict';

  // status: 'done' (full points), 'improve' (partial), 'missing' (zero). `value` is shown next to the item.
  function ratio(n, full) { return Math.max(0, Math.min(1, n / full)); }

  var CHECKS = [
    { id: 'photo', weight: 8, eval: function (p) { return { part: p.hasPhoto ? 1 : 0 }; } },
    { id: 'banner', weight: 4, eval: function (p) { return { part: p.hasBanner ? 1 : 0 }; } },
    { id: 'headline', weight: 12, eval: function (p) {
      var len = text.length(p.headline);
      var parts = String(p.headline || '').split(/[|•·,\/]| - /).filter(function (s) { return s.trim(); }).length;
      var part = len === 0 ? 0 : len < 40 ? 0.4 : parts < 2 ? 0.7 : 1;
      return { part: part, value: len + '/220' };
    } },
    { id: 'about', weight: 14, eval: function (p) {
      var len = text.length(p.about);
      return { part: len === 0 ? 0 : len < 600 ? 0.4 : len < 1500 ? 0.8 : 1, value: len + '/2600' };
    } },
    { id: 'current', weight: 8, eval: function (p) {
      return { part: p.positions.some(function (x) { return !x.dates.end && x.dates.start; }) ? 1 : 0 };
    } },
    { id: 'descriptions', weight: 12, eval: function (p) {
      if (!p.positions.length) return { part: 0, value: '0/0' };
      var done = p.positions.filter(function (x) { return text.length(x.description) >= 150; }).length;
      return { part: done / p.positions.length, value: done + '/' + p.positions.length };
    } },
    { id: 'experience', weight: 6, eval: function (p) { return { part: ratio(p.positions.length, 2), value: String(p.positions.length) }; } },
    { id: 'skills', weight: 12, eval: function (p) {
      var n = p.skillsTotal || p.skills.length;
      return { part: n === 0 ? 0 : n < 5 ? 0.4 : n < 15 ? 0.8 : 1, value: n + '/100' };
    } },
    { id: 'education', weight: 6, eval: function (p) { return { part: p.education.length ? 1 : 0, value: String(p.education.length) }; } },
    { id: 'certifications', weight: 4, eval: function (p) { return { part: p.certifications.length ? 1 : 0, value: String(p.certifications.length) }; } },
    { id: 'languages', weight: 4, eval: function (p) { return { part: p.languages.length ? 1 : 0, value: String(p.languages.length) }; } },
    { id: 'projects', weight: 4, eval: function (p) {
      var n = p.projects.length + p.volunteering.length + p.publications.length + (p.patents || []).length;
      return { part: n ? 1 : 0, value: String(n) };
    } },
    { id: 'customUrl', weight: 3, eval: function (p) { return { part: p.customUrl ? 1 : 0, value: p.slug ? '/in/' + p.slug : '' }; } },
    { id: 'location', weight: 3, eval: function (p) { return { part: p.location ? 1 : 0 }; } },
    { id: 'industry', weight: 2, eval: function (p) { return { part: p.industry ? 1 : 0 }; } },
  ];

  // Items the page fallback cannot see: they are skipped instead of counted as missing.
  var NEEDS_API = { banner: 1, current: 1, descriptions: 1, experience: 1, education: 1, certifications: 1, languages: 1, projects: 1, industry: 1 };

  function grade(score) {
    return score >= 100 ? 'champion' : score >= 90 ? 'allstar' : score >= 75 ? 'strong' : score >= 55 ? 'good' : 'weak';
  }

  /** @returns {{score:number, grade:string, partial:boolean, checks:Array<{id,weight,points,status,value}>}} */
  function scoreProfile(p) {
    var partial = p.source !== 'api';
    var got = 0, max = 0;
    var checks = [];
    CHECKS.forEach(function (c) {
      if (partial && NEEDS_API[c.id]) {
        checks.push({ id: c.id, weight: c.weight, points: 0, status: 'unknown', value: '' });
        return;
      }
      var r = c.eval(p);
      var points = Math.round(c.weight * r.part * 10) / 10;
      got += points; max += c.weight;
      checks.push({ id: c.id, weight: c.weight, points: points, status: r.part >= 1 ? 'done' : r.part > 0 ? 'improve' : 'missing', value: r.value || '' });
    });
    var score = max ? Math.round((got / max) * 100) : 0;
    // 100 means every check is done and visible; rounding alone never reaches it.
    var complete = !partial && checks.every(function (c) { return c.status === 'done'; });
    if (!complete && score >= 100) score = 99;
    // Biggest gains first, finished items last.
    checks.sort(function (a, b) {
      var order = { missing: 0, improve: 1, unknown: 2, done: 3 };
      return order[a.status] - order[b.status] || (b.weight - b.points) - (a.weight - a.points);
    });
    return { score: score, grade: grade(score), partial: partial, checks: checks };
  }

  return { scoreProfile: scoreProfile, CHECK_IDS: CHECKS.map(function (c) { return c.id; }) };
});
