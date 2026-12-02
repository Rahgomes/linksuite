// lib/keywords.js - Keyword counter per profile section. No AI.
(function (root, factory) {
  var isNode = typeof module === 'object' && module.exports;
  var deps = isNode
    ? { text: require('./text.js'), terms: require('./terms.js'), profile: require('./profile.js') }
    : root.LinkSuite;
  var api = factory(deps.text, deps.terms, deps.profile);
  if (isNode) module.exports = api;
  else {
    root.LinkSuite = root.LinkSuite || {};
    root.LinkSuite.keywords = api;
  }
})(typeof self !== 'undefined' ? self : this, function (text, terms, profileLib) {
  'use strict';

  // Sections that matter most to recruiters and search. A keyword in all four is "covered".
  var CORE = ['headline', 'about', 'experience', 'skills'];

  /** Split user input ("react, node.js; SQL") into clean unique keywords. */
  function parseInput(value) {
    var seen = {};
    return String(value || '')
      .split(/[,;\n]+/)
      .map(function (s) {
        return s.trim();
      })
      .filter(function (s) {
        var k = s.toLowerCase();
        if (!s || s.length > 60 || seen[k]) return false;
        seen[k] = true;
        return true;
      });
  }

  /**
   * @param {Object} profile normalized profile
   * @param {string[]} keywords
   * @returns {{rows: Array<{keyword, variants, counts, total, coverage, missingIn}>, sections: string[]}}
   */
  function analyze(profile, keywords) {
    var raw = profileLib.sections(profile);
    var norm = {};
    profileLib.SECTION_KEYS.forEach(function (k) {
      norm[k] = text.normalize(raw[k]);
    });
    var rows = keywords.map(function (kw) {
      var variants = terms.variantsFor(kw);
      var counts = {};
      var total = 0;
      profileLib.SECTION_KEYS.forEach(function (k) {
        counts[k] = text.countVariants(norm[k], variants);
        total += counts[k];
      });
      var inCore = CORE.filter(function (k) {
        return counts[k] > 0;
      });
      // Which roles mention it, so "Experience: 8" can be opened into "where exactly".
      var roles = (profile.positions || [])
        .map(function (x) {
          var n = text.countVariants(
            text.normalize([x.title, x.company, x.description].filter(Boolean).join('\n')),
            variants,
          );
          return { title: x.title || '', company: x.company || '', count: n };
        })
        .filter(function (x) {
          return x.count > 0;
        });
      return {
        keyword: kw,
        variants: variants,
        counts: counts,
        total: total,
        coverage: inCore.length / CORE.length,
        missingIn: CORE.filter(function (k) {
          return counts[k] === 0;
        }),
        roles: roles,
        tips: tips(counts, total, roles, (profile.positions || []).length),
      };
    });
    return { rows: rows, sections: profileLib.SECTION_KEYS.slice(), core: CORE.slice() };
  }

  /**
   * Local, rule-based advice for one keyword. Codes map to i18n keys `tip.<code>`, most useful first.
   * Assumes the user typed the keyword because it matters to them.
   */
  function tips(counts, total, roles, positions) {
    var out = [];
    var onlySkills = counts.skills > 0 && total === counts.skills;
    if (total === 0) out.push({ code: 'absent' });
    else if (onlySkills) out.push({ code: 'onlySkills' });
    if (total > 0 && !counts.headline) out.push({ code: 'notInHeadline' });
    if (total > 0 && !counts.skills) out.push({ code: 'notInSkills' });
    if (total > 0 && !onlySkills && !counts.about) out.push({ code: 'notInAbout' });
    if (total > 0 && total < 3 && !onlySkills) out.push({ code: 'thin', n: total });
    if (roles.length && positions > 1 && roles.length === 1) out.push({ code: 'oneRole' });
    if (!out.length) out.push({ code: 'strong' });
    return out.slice(0, 2);
  }

  return { parseInput: parseInput, analyze: analyze, tips: tips, CORE: CORE };
});
