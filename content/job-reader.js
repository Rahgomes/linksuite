// content/job-reader.js - Reads the job post open on LinkedIn Jobs, only when the popup asks.
// Loaded on every linkedin.com page because LinkedIn moves to /jobs without reloading.
(function () {
  'use strict';
  if (window.__linksuiteJobReader) return;
  window.__linksuiteJobReader = true;

  var DESCRIPTION = [
    '#job-details',
    '.jobs-description__content',
    '.jobs-description-content__text',
    '.jobs-box__html-content',
    'article.jobs-description__container',
  ];
  var TITLE = [
    '.job-details-jobs-unified-top-card__job-title',
    '.jobs-unified-top-card__job-title',
    '.top-card-layout__title',
  ];
  var COMPANY = [
    '.job-details-jobs-unified-top-card__company-name',
    '.jobs-unified-top-card__company-name',
    '.topcard__org-name-link',
  ];
  var HEADING = /^(about the job|job description|sobre a vaga|descri[cç][aã]o da vaga)$/i;

  /** The id of the job on screen: /jobs/view/<id>/ or ?currentJobId=<id> in search and collections. */
  function jobId() {
    var m = location.pathname.match(/\/jobs\/view\/(\d+)/);
    if (m) return m[1];
    var q = new URLSearchParams(location.search).get('currentJobId');
    return q && /^\d+$/.test(q) ? q : '';
  }

  function textOf(node) {
    return node
      ? String(node.innerText || node.textContent || '')
          .replace(/\n{3,}/g, '\n\n')
          .trim()
      : '';
  }

  function first(list) {
    for (var i = 0; i < list.length; i++) {
      var node = document.querySelector(list[i]);
      if (node && textOf(node)) return node;
    }
    return null;
  }

  /**
   * When LinkedIn renames its classes: find the "About the job" text, wherever it is (h2, span,
   * div...), and climb to the block that holds the description.
   */
  function byHeading() {
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      if (!HEADING.test(node.nodeValue.trim())) continue;
      var box = node.parentElement;
      while (box && textOf(box).length < 200 && box !== document.body) box = box.parentElement;
      if (box && box !== document.body) return box;
    }
    return null;
  }

  function read() {
    var id = jobId();
    if (!id && !/^\/jobs\//.test(location.pathname)) return { found: false };
    var body = first(DESCRIPTION) || byHeading();
    var text = textOf(body)
      .replace(HEADING, '')
      .replace(/^(about the job|sobre a vaga)\s*/i, '')
      .trim();
    var title =
      textOf(first(TITLE)) || (document.title.split('|')[0] || '').replace(/^\(\d+\)\s*/, '').trim();
    var company = textOf(first(COMPANY)).split('\n')[0];
    return {
      found: text.length > 80,
      id: id,
      title: title.slice(0, 160),
      company: company.slice(0, 120),
      text: text.slice(0, 20000),
    };
  }

  var last = { id: '', text: '' };

  /**
   * In the job list LinkedIn swaps the description a moment after the URL changes. Wait (up to 6 s)
   * until a description is on screen and, when the job changed, until the text changed too.
   */
  function readWhenReady() {
    return new Promise(function (resolve) {
      var started = Date.now();
      (function attempt() {
        var r;
        try {
          r = read();
        } catch (e) {
          r = { found: false };
        }
        var stale = r.found && r.id && last.id && r.id !== last.id && r.text === last.text;
        if ((r.found && !stale) || Date.now() - started > 6000) {
          if (r.found && !stale) last = { id: r.id, text: r.text };
          resolve(stale ? { found: false } : r);
          return;
        }
        setTimeout(attempt, 300);
      })();
    });
  }

  chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
    if (!message || message.type !== 'ls:get-job') return false;
    if (sender.id !== chrome.runtime.id) return false;
    readWhenReady().then(sendResponse);
    return true; // answered asynchronously
  });
})();
