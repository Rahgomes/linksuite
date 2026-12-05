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

  /** When LinkedIn renames its classes: find the "About the job" heading and take its block. */
  function byHeading() {
    var heads = document.querySelectorAll('h1, h2, h3');
    for (var i = 0; i < heads.length; i++) {
      if (!HEADING.test(textOf(heads[i]))) continue;
      var box = heads[i].parentElement;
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

  chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
    if (!message || message.type !== 'ls:get-job') return false;
    if (sender.id !== chrome.runtime.id) return false;
    try {
      sendResponse(read());
    } catch (e) {
      sendResponse({ found: false });
    }
    return false;
  });
})();
