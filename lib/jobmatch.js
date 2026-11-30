// lib/jobmatch.js - Compares a job post with the profile. Terms come from the curated dictionary
// plus phrases the post repeats. No AI.
(function (root, factory) {
  var isNode = typeof module === 'object' && module.exports;
  var deps = isNode
    ? { text: require('./text.js'), terms: require('./terms.js'), profile: require('./profile.js') }
    : root.LinkSuite;
  var api = factory(deps.text, deps.terms, deps.profile);
  if (isNode) module.exports = api;
  else { root.LinkSuite = root.LinkSuite || {}; root.LinkSuite.jobmatch = api; }
})(typeof self !== 'undefined' ? self : this, function (text, terms, profileLib) {
  'use strict';

  // Words that mark a requirement and words that mark a bonus, in English and Portuguese.
  var REQUIRED = /(required|requirements|must have|must-have|you have|you bring|qualifications|requisitos|obrigatori|necessari|imprescindi|o que esperamos|voce tem)/;
  var BONUS = /(nice to have|bonus|plus|preferred|a plus|desejave|diferencia|seria otimo|sera um diferencial)/;

  /** Accent-free text that keeps the original case, for terms like "Go" or "R" that are only skills when capitalized. */
  function stripAccents(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  function countCaseSensitive(original, variant) {
    var re = new RegExp('(?<![A-Za-z0-9+#]|[A-Za-z0-9]\\.)(' + variant.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![A-Za-z0-9+#]|\\.[A-Za-z0-9])', 'g');
    var m, n = 0;
    while ((m = re.exec(original)) !== null) { n++; if (re.lastIndex === m.index) re.lastIndex++; }
    return n;
  }

  /** Split the post into lines tagged as required, bonus or neutral, following the headings. */
  function tagLines(post) {
    var mode = 'neutral';
    return String(post || '').split(/\n+/).map(function (line) {
      var n = text.normalize(line);
      var isHeading = n.length < 80 && (REQUIRED.test(n) || BONUS.test(n));
      if (isHeading) mode = BONUS.test(n) ? 'bonus' : 'required';
      return { original: stripAccents(line), norm: n, mode: isHeading ? mode : mode };
    });
  }

  /** Dictionary terms found in the post, with weight (frequency, requirement context). */
  function extractTerms(post) {
    var lines = tagLines(post);
    var found = [];
    terms.list.forEach(function (entry) {
      var freq = 0, required = false, bonus = false;
      lines.forEach(function (l) {
        var n = 0;
        entry.variants.forEach(function (v) {
          n += terms.isCaseSensitive(v) ? countCaseSensitive(l.original, v) : 0;
        });
        var loose = entry.variants.filter(function (v) { return !terms.isCaseSensitive(v); });
        if (loose.length) n += text.countVariants(l.norm, loose);
        if (n) {
          freq += n;
          if (l.mode === 'required') required = true;
          if (l.mode === 'bonus') bonus = true;
        }
      });
      if (freq) {
        var weight = 1 + Math.min(freq - 1, 3) * 0.5 + (required ? 1 : 0) - (bonus && !required ? 0.4 : 0);
        found.push({ name: entry.name, category: entry.category, variants: entry.variants, freq: freq, required: required, bonus: bonus && !required, weight: weight, source: 'dictionary' });
      }
    });
    // Drop a term contained in a longer one found from the same words ("React" inside "React Native").
    found = found.filter(function (t) {
      return !found.some(function (o) {
        return o !== t && o.name.length > t.name.length && text.normalize(o.name).indexOf(text.normalize(t.name) + ' ') === 0 && o.freq >= t.freq;
      });
    });
    return found.concat(repeatedPhrases(lines, found)).sort(function (a, b) { return b.weight - a.weight || b.freq - a.freq; });
  }

  /** Two and three word phrases the post repeats (2+ times) that the dictionary does not know. */
  function repeatedPhrases(lines, known) {
    var knownNorm = {};
    known.forEach(function (k) { k.variants.forEach(function (v) { knownNorm[text.normalize(v)] = true; }); });
    var counts = {};
    lines.forEach(function (l) {
      var tokens = text.tokenize(l.norm);
      for (var size = 2; size <= 3; size++) {
        for (var i = 0; i + size <= tokens.length; i++) {
          var gram = tokens.slice(i, i + size);
          if (text.isStopword(gram[0]) || text.isStopword(gram[size - 1])) continue;
          if (gram.some(function (g) { return g.length < 3 || /^\d+$/.test(g); })) continue;
          var key = gram.join(' ');
          if (knownNorm[key]) continue;
          counts[key] = (counts[key] || 0) + 1;
        }
      }
    });
    return Object.keys(counts).filter(function (k) { return counts[k] >= 2; })
      .sort(function (a, b) { return counts[b] - counts[a]; })
      .filter(function (k, i, arr) { return !arr.some(function (o) { return o !== k && o.indexOf(k) !== -1 && counts[o] >= counts[k]; }); })
      .slice(0, 8)
      .map(function (k) { return { name: k, category: 'phrase', variants: [k], freq: counts[k], required: false, bonus: false, weight: 0.6 + counts[k] * 0.2, source: 'phrase' }; });
  }

  /**
   * @returns {{score:number, matched:Array, missing:Array, total:number}}
   * score is weighted: required terms count more than bonus ones.
   */
  function match(profile, post) {
    var found = extractTerms(post);
    var raw = profileLib.sections(profile);
    var norm = {};
    profileLib.SECTION_KEYS.forEach(function (k) { norm[k] = text.normalize(raw[k]); });
    var got = 0, max = 0;
    var matched = [], missing = [];
    found.forEach(function (t) {
      var where = profileLib.SECTION_KEYS.filter(function (k) { return text.countVariants(norm[k], t.variants) > 0; });
      max += t.weight;
      if (where.length) { got += t.weight; matched.push(Object.assign({ where: where }, t)); }
      else missing.push(t);
    });
    return { score: max ? Math.round((got / max) * 100) : 0, matched: matched, missing: missing, total: found.length };
  }

  return { extractTerms: extractTerms, match: match };
});
