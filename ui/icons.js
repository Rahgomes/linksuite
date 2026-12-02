// ui/icons.js - Static stroke icons on a 24 px grid; see ICONS-LICENSE.md.
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.LinkSuite = root.LinkSuite || {};
    root.LinkSuite.icon = api.icon;
    root.LinkSuite.iconNode = api.node;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var paths = {
    settings:
      '<path d="m9 3-1 3-3 1-2 5 2 5 3 1 1 3h6l1-3 3-1 2-5-2-5-3-1-1-3Z"/><circle cx="12" cy="12" r="3"/>',
    refresh: '<path d="M20 7v5h-5M4 17v-5h5M5 8a8 8 0 0 1 13-3l2 3M4 16l2 3a8 8 0 0 0 13-3"/>',
    external: '<path d="M15 3h6v6m0-6L10 14M9 3H3v18h18v-6"/>',
    gauge: '<path d="M4 19a10 10 0 1 1 16 0ZM12 13l4-5"/>',
    key: '<circle cx="8" cy="8" r="5"/><path d="m12 12 9 9m-4-4 3-3m-6 0 3-3"/>',
    briefcase:
      '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M3 12a20 20 0 0 0 18 0M12 11v4"/>',
    sparkles: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5ZM20 2v4m-2-2h4"/>',
    users:
      '<circle cx="9" cy="8" r="4"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M17 4a4 4 0 0 1 0 8m2 3a5 5 0 0 1 3 6"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    'circle-check': '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    'circle-alert': '<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3h.01"/>',
    'circle-x': '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/>',
    'circle-help': '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2c-2 1-2 1-2 3m0 3h.01"/>',
    'chevron-right': '<path d="m9 6 6 6-6 6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5"/>',
    printer: '<path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6Z"/>',
    x: '<path d="m6 6 12 12m0-12L6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off': '<path d="m3 3 18 18M9 5c6-2 11 4 13 7l-3 4M6 6l-4 6s5 9 14 6M10 10l4 4"/>',
    highlighter: '<path d="m9 14 8-11 5 5-11 8ZM9 14l-3 3 3 3 3-4M2 22h9"/>',
    globe:
      '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z"/>',
    lightbulb:
      '<path d="M9 18h6m-5 3h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 4v3"/>',
    shield: '<path d="m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
    moon: '<path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z"/>',
    monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4M8 21h8"/>',
    trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
    play: '<path d="m6 3 15 9-15 9Z"/>',
    square: '<rect x="5" y="5" width="14" height="14" rx="1"/>',
    'arrow-down': '<path d="M12 3v18m-7-7 7 7 7-7"/>',
    panel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M15 3v18M18 8h-1m1 4h-1"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    logo: '<rect width="24" height="24" rx="6" fill="currentColor" stroke="none"/><g stroke="var(--primary-ink)" stroke-width="2.2"><rect x="5" y="4" width="6" height="14" rx="3"/><rect x="5" y="15" width="14" height="6" rx="3"/></g><path d="m17 4 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" fill="var(--primary-ink)" stroke="none"/>',
  };
  function icon(name, size) {
    size = Number(size) || 20;
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      Math.max(12, Math.min(128, size)) +
      '" height="' +
      Math.max(12, Math.min(128, size)) +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (paths[name] || paths.info) +
      '</svg>'
    );
  }
  /** Parse the static catalog SVG as XML (no HTML sink) and adopt it into the page. */
  function node(name, size) {
    var parsed = new DOMParser().parseFromString(icon(name, size), 'image/svg+xml');
    return document.importNode(parsed.documentElement, true);
  }
  return { icon: icon, node: node };
});
