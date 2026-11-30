// content/highlighter.js - Highlights keywords on the profile with the CSS Custom Highlight API.
// Ranges only: LinkedIn's DOM is never modified, so its own scripts keep working.
var LINKSUITE = window.LINKSUITE || {};

LINKSUITE.Highlighter = (function () {
  var NAME = 'linksuite-keyword';
  var text = window.LinkSuite.text;
  var terms = window.LinkSuite.terms;
  var active = null; // { variants: [[...]], observer }
  var timer = null;

  function supported() {
    return typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight === 'function';
  }

  function ensureStyle() {
    if (document.getElementById('linksuite-highlight-style')) return;
    var style = document.createElement('style');
    style.id = 'linksuite-highlight-style';
    style.textContent = '::highlight(' + NAME + '){background-color:rgba(255,196,0,.55);color:inherit;text-decoration:underline 2px rgba(10,102,194,.9);text-underline-offset:3px}' +
      '@media (prefers-color-scheme: dark){::highlight(' + NAME + '){background-color:rgba(255,196,0,.35)}}';
    (document.head || document.documentElement).appendChild(style);
  }

  /** Lowercased, accent-free copy with the same length as the original, so offsets map back. */
  function foldSameLength(s) {
    var folded = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
    return (folded.length === s.length ? folded : s).toLowerCase();
  }

  function paint() {
    if (!active) return 0;
    var root = document.querySelector('main') || document.body;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.data.trim()) return NodeFilter.FILTER_REJECT;
        var p = n.parentElement;
        if (!p || p.closest('script, style, noscript, input, textarea, [contenteditable="true"]')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    var regexes = [];
    active.variants.forEach(function (list) { list.forEach(function (v) { var re = text.termRegex(v); if (re) regexes.push(re); }); });
    var ranges = [];
    var node;
    while ((node = walker.nextNode())) {
      var folded = foldSameLength(node.data);
      regexes.forEach(function (re) {
        re.lastIndex = 0;
        var m;
        while ((m = re.exec(folded)) !== null) {
          var r = new Range();
          r.setStart(node, m.index);
          r.setEnd(node, m.index + m[1].length);
          ranges.push(r);
          if (re.lastIndex === m.index) re.lastIndex++;
        }
      });
    }
    CSS.highlights.set(NAME, new Highlight(...ranges));
    return ranges.length;
  }

  function start(keywords) {
    if (!supported()) return { supported: false, count: 0 };
    stop();
    ensureStyle();
    active = { variants: keywords.map(function (k) { return terms.variantsFor(k); }) };
    var count = paint();
    // LinkedIn loads sections as you scroll: repaint shortly after the page changes.
    active.observer = new MutationObserver(function () {
      clearTimeout(timer);
      timer = setTimeout(paint, 600);
    });
    active.observer.observe(document.querySelector('main') || document.body, { childList: true, subtree: true, characterData: true });
    return { supported: true, count: count };
  }

  function stop() {
    clearTimeout(timer);
    if (active && active.observer) active.observer.disconnect();
    active = null;
    if (supported()) CSS.highlights.delete(NAME);
  }

  return { start: start, stop: stop, supported: supported, isActive: function () { return !!active; } };
})();

window.LINKSUITE = LINKSUITE;
