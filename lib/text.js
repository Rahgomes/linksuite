// lib/text.js - Text normalization and term matching shared by popup, content scripts and tests.
// Classic script (UMD): exposes LinkSuite.text in browsers and module.exports in Node.
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LinkSuite = root.LinkSuite || {}; root.LinkSuite.text = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Characters that belong to a technical token: "c++", "c#", ".net", "node.js", "ci/cd", "a/b".
  var TOKEN_CHARS = 'a-z0-9+#';

  /** Lowercase, strip accents, unify quotes and dashes, collapse spaces. */
  function normalize(value) {
    return String(value == null ? '' : value)
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[‘’´`]/g, "'")
      .replace(/[‐-―]/g, '-')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Build a regex that finds `term` as a whole token.
   * "react" must not match "reactive"; "c" must not match "c++"; "node.js" may end a sentence ("node.js.").
   */
  function termRegex(term) {
    var t = normalize(term);
    if (!t) return null;
    var body = t.split(' ').map(escapeRegExp).join('[\\s\\-_/]+');
    // Left edge: not glued to a token, and not the tail of a dotted token ("js" in "next.js").
    return new RegExp('(?<![' + TOKEN_CHARS + ']|[a-z0-9]\\.)(' + body + ')(?![' + TOKEN_CHARS + ']|\\.[a-z0-9])', 'g');
  }

  /** Count occurrences of any of the given variants in an already normalized text. Overlaps are not double counted. */
  function countVariants(normText, variants) {
    var spans = [];
    variants.forEach(function (v) {
      var re = termRegex(v);
      if (!re) return;
      var m;
      while ((m = re.exec(normText)) !== null) {
        spans.push([m.index, m.index + m[1].length]);
        if (re.lastIndex === m.index) re.lastIndex++;
      }
    });
    spans.sort(function (a, b) { return a[0] - b[0] || b[1] - a[1]; });
    var count = 0, end = -1;
    spans.forEach(function (s) {
      if (s[0] >= end) { count++; end = s[1]; }
    });
    return count;
  }

  var STOPWORDS = (
    // English
    'a about above after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its itself just let me more most my no nor not now of off on once only or other our ours out over own same she should so some such than that the their them then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours ' +
    'able ability across based best etc experience experienced including join knowledge looking must new plus preferred required requirements responsibilities role skills strong team teams using work working years year well within will help make ' +
    // Portuguese
    'a ao aos as com como da das de do dos e ela ele eles em entre era essa esse esta este eu foi for ha isso ja la mais mas me mesmo muito na nas nao no nos nossa nosso o os ou para pela pelas pelo pelos por qual quando que se sem ser seu sua suas seus so sobre tambem te tem todo todos tu um uma umas uns voce voces vaga vagas requisitos desejavel diferencial diferenciais experiencia conhecimento conhecimentos atuacao atuar empresa time area areas anos ano sera seras buscamos procuramos voce '
  ).split(' ').reduce(function (acc, w) { if (w) acc[w] = true; return acc; }, {});

  /** Split normalized text into tokens, keeping technical tokens intact. */
  function tokenize(normText) {
    var re = /[a-z0-9][a-z0-9+#]*(?:[.\-/][a-z0-9+#]+)*/g;
    return normText.match(re) || [];
  }

  /** Character length that LinkedIn counts (code points). */
  function length(value) {
    return Array.from(String(value || '')).length;
  }

  return {
    normalize: normalize,
    termRegex: termRegex,
    countVariants: countVariants,
    tokenize: tokenize,
    isStopword: function (w) { return !!STOPWORDS[w]; },
    length: length,
  };
});
