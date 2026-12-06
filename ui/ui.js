// ui/ui.js - Small DOM, feedback, theme and rendering helpers shared by the pages.
(function (root, factory) {
  var api = factory(root.LinkSuite || {});
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.LinkSuite = root.LinkSuite || {};
    root.LinkSuite.ui = api;
  }
})(typeof self !== 'undefined' ? self : this, function (LS) {
  'use strict';
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) {
      var value = attrs[key];
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key.slice(0, 2) === 'on') node.addEventListener(key.slice(2), value);
      else if (key === 'value' || key === 'checked' || key === 'disabled' || key === 'hidden')
        node[key] = value;
      else if (value != null) node.setAttribute(key, value);
    });
    (Array.isArray(children) ? children : [children]).forEach(function (child) {
      if (child != null) node.append(child);
    });
    return node;
  }
  /** action: optional { label, onClick } shown as a button inside the toast. */
  function toast(msg, kind, action) {
    var region = document.getElementById('toasts');
    if (!region) {
      region = el('div', { id: 'toasts', class: 'toast-region', 'aria-live': 'polite', role: 'status' });
      document.body.append(region);
    }
    var item = el('div', { class: 'toast ' + (kind || '') }, [el('span', { text: msg })]);
    if (action)
      item.append(
        el('button', {
          type: 'button',
          class: 'toast-action',
          text: action.label,
          onclick: function () {
            item.remove();
            action.onClick();
          },
        }),
      );
    region.append(item);
    setTimeout(
      function () {
        item.remove();
      },
      action ? 6000 : 4000,
    );
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast(LS.i18n.t('copied'));
    } catch (_) {
      toast(LS.i18n.t('error.error'), 'error');
    }
  }
  function formatDate(value, lang) {
    return new Intl.DateTimeFormat(lang || document.documentElement.lang, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value));
  }
  /** "just now", "5 min ago", "3 h ago": coarse on purpose, it is only a freshness hint. */
  function ago(response) {
    var min = Math.max(0, Math.floor((Date.now() - response.at) / 60000));
    var prefix = response.cached ? 'cached' : 'generated';
    if (min < 1) return LS.i18n.t(prefix + 'Now');
    if (min < 60) return LS.i18n.t(prefix, { n: min });
    return LS.i18n.t(prefix + 'Hours', { n: Math.floor(min / 60) });
  }
  function aiMetadata(response) {
    return [response.providerLabel || LS.i18n.t('provider'), response.model, ago(response)].join(' · ');
  }
  var media, themeListener;
  function applyTheme(theme) {
    if (media && themeListener) media.removeEventListener('change', themeListener);
    media = matchMedia('(prefers-color-scheme: dark)');
    themeListener = function () {
      document.documentElement.dataset.theme =
        theme === 'system' ? (media.matches ? 'dark' : 'light') : theme;
    };
    themeListener();
    media.addEventListener('change', themeListener);
  }
  function button(label, icon, action, cls) {
    return el('button', { type: 'button', class: cls || '', onclick: action }, [
      icon ? LS.iconNode(icon, 16) : null,
      label,
    ]);
  }
  function badge(kind) {
    return el(
      'span',
      {
        class: 'badge ' + (kind === 'AI' ? 'ai' : ''),
        title: LS.i18n.t(kind === 'AI' ? 'aiTip' : 'localTip'),
      },
      [LS.iconNode(kind === 'AI' ? 'sparkles' : 'shield', 12), kind],
    );
  }
  function title(key, kinds) {
    return el(
      'div',
      { class: 'feature-title' },
      [el('h2', { text: LS.i18n.t(key) })].concat((kinds || ['LOCAL']).map(badge)),
    );
  }
  function empty(icon, heading, hint, action) {
    return el('div', { class: 'card empty' }, [
      el('div', { class: 'halo' }, LS.iconNode(icon, 32)),
      el('h2', { text: heading }),
      el('p', { text: hint }),
      action,
    ]);
  }
  function skeleton() {
    return el('div', { class: 'stack', role: 'status', 'aria-label': LS.i18n.t('loading') }, [
      el('div', { class: 'skeleton large' }),
      el('div', { class: 'skeleton' }),
      el('div', { class: 'skeleton short' }),
      el('div', { class: 'skeleton' }),
    ]);
  }
  function errorText(error) {
    var key = 'error.' + ((error && error.code) || error || 'error');
    return LS.i18n.en[key] ? LS.i18n.t(key) : LS.i18n.t('error.error');
  }
  async function request(type, data) {
    var response;
    try {
      response = await chrome.runtime.sendMessage({ type: type, data: data || {} });
    } catch (_) {
      throw { code: 'network' };
    }
    if (!response || !response.ok) throw { code: (response && response.code) || 'error' };
    return response;
  }
  function download(text, name, type) {
    var url = URL.createObjectURL(new Blob([text], { type: type }));
    var a = el('a', { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }
  function confirmSheet(message) {
    return new Promise(function (resolve) {
      var dialog = el('dialog', { 'aria-labelledby': 'confirm-message' });
      function finish(value) {
        dialog.close();
        dialog.remove();
        resolve(value);
      }
      dialog.append(
        el('p', { id: 'confirm-message', text: message }),
        el('div', { class: 'actions' }, [
          button(LS.i18n.t('cancel'), null, function () {
            finish(false);
          }),
          button(
            LS.i18n.t('confirm'),
            'check',
            function () {
              finish(true);
            },
            'primary',
          ),
        ]),
      );
      dialog.addEventListener('cancel', function (event) {
        event.preventDefault();
        finish(false);
      });
      document.body.append(dialog);
      dialog.showModal();
    });
  }
  /** Queue patches so two autosaved fields cannot overwrite each other. */
  function saver(onSaved) {
    var pending = {},
      timer,
      queue = Promise.resolve();
    function flush() {
      clearTimeout(timer);
      var patch = pending;
      pending = {};
      if (Object.keys(patch).length)
        queue = queue
          .catch(function () {})
          .then(function () {
            return LS.settings.update(patch);
          })
          .then(function (settings) {
            if (onSaved) onSaved(settings);
            return settings;
          });
      return queue;
    }
    function save(patch) {
      pending = LS.settings.merge(pending, patch);
      clearTimeout(timer);
      timer = setTimeout(function () {
        flush().catch(function (e) {
          toast(errorText(e), 'error');
        });
      }, 350);
    }
    return { save: save, flush: flush };
  }
  function checklist(score, readOnly) {
    return el(
      'div',
      { class: 'card' },
      (score.checks || []).map(function (check) {
        var icons = {
          done: 'circle-check',
          improve: 'circle-alert',
          missing: 'circle-x',
          unknown: 'circle-help',
        };
        // Done items have nothing to expand: a plain row, no chevron.
        var flat = readOnly || check.status === 'done';
        return el(flat ? 'div' : 'details', { class: flat ? 'check-item' : '' }, [
          el(flat ? 'div' : 'summary', { class: 'check-row' }, [
            el(
              'span',
              { class: check.status, role: 'img', 'aria-label': LS.i18n.t('status.' + check.status) },
              LS.iconNode(icons[check.status], 18),
            ),
            el('span', { class: 'grow', text: LS.i18n.t('check.' + check.id) }),
            el('small', { text: check.value }),
          ]),
          check.status !== 'done'
            ? el('p', {
                class: 'muted',
                text: LS.i18n.t(check.status === 'unknown' ? 'unknown' : 'fix.' + check.id),
              })
            : null,
        ]);
      }),
    );
  }
  function keywordMatrix(result) {
    return el(
      'div',
      { class: 'card' },
      result.rows.map(function (row) {
        var dots = el('span', {
          class: 'coverage',
          role: 'img',
          'aria-label': result.core
            .map(function (key) {
              return LS.i18n.t('section.' + key) + ': ' + row.counts[key];
            })
            .join(', '),
        });
        result.core.forEach(function (key) {
          dots.append(
            el('span', {
              class: 'dot' + (row.counts[key] ? ' filled' : ''),
              title: LS.i18n.t('section.' + key) + ': ' + row.counts[key],
            }),
          );
        });
        return el('details', {}, [
          el('summary', {}, [
            el('strong', { class: 'grow', text: row.keyword }),
            el('span', { class: 'pill', text: row.total }),
            dots,
          ]),
          el('div', { class: 'stack' }, [
            el(
              'ul',
              { class: 'kw-tips' },
              (row.tips || []).map(function (tip) {
                return el('li', { class: tip.code === 'strong' ? 'good' : '' }, [
                  LS.iconNode(tip.code === 'strong' ? 'circle-check' : 'lightbulb', 16),
                  el('span', { text: LS.i18n.t('tip.' + tip.code, { n: tip.n }) }),
                ]);
              }),
            ),
            el(
              'div',
              { class: 'section-grid' },
              result.sections.map(function (key) {
                return el('small', {
                  class: row.counts[key] ? '' : 'zero',
                  text: LS.i18n.t('section.' + key) + ': ' + row.counts[key],
                });
              }),
            ),
            row.roles && row.roles.length
              ? el('div', { class: 'kw-roles' }, [
                  el('strong', { text: LS.i18n.t('inRoles') }),
                  el(
                    'ul',
                    {},
                    row.roles.map(function (role) {
                      return el('li', {}, [
                        el('span', {
                          class: 'grow',
                          text: [role.title, role.company].filter(Boolean).join(' · '),
                        }),
                        el('small', { text: '×' + role.count }),
                      ]);
                    }),
                  ),
                ])
              : null,
            row.missingIn.length
              ? el('p', {
                  class: 'muted',
                  text: LS.i18n.t('addTo', {
                    sections: row.missingIn
                      .map(function (key) {
                        return LS.i18n.t('section.' + key);
                      })
                      .join(', '),
                  }),
                })
              : null,
          ]),
        ]);
      }),
    );
  }
  /** "Profile language" advice: LinkedIn's language versions against the language the text is written in. */
  function languageCard(info, opts) {
    if (!info) return null;
    opts = opts || {};
    var lang = LS.i18n.lang || document.documentElement.lang || 'en';
    var names;
    try {
      names = new Intl.DisplayNames([lang], { type: 'language' });
    } catch (_) {
      names = {
        of: function (c) {
          return c;
        },
      };
    }
    function name(code) {
      return code ? names.of(code) || code : '';
    }
    var ok = info.code === 'multi' || info.code === 'single';
    var summary = info.locales.map(name).join(' · ');
    if (info.content && info.content !== 'mixed' && info.locales.indexOf(info.content) === -1)
      summary += ' · ' + LS.i18n.t('textIn', { lang: name(info.content) });
    // Collapsed by the user: one quiet line that can be opened again.
    if (opts.collapsed)
      return el('div', { class: 'card lang-card collapsed' }, [
        el('div', { class: 'row' }, [
          LS.iconNode('globe', 16),
          el('span', { class: 'grow' }, [
            el('strong', { text: LS.i18n.t('profileLanguage') + ': ' }),
            summary,
          ]),
          opts.onToggle ? button(LS.i18n.t('showTip'), null, opts.onToggle, 'link small') : null,
        ]),
      ]);
    return el('div', { class: 'card stack lang-card' + (info.code === 'mismatch' ? ' warn' : '') }, [
      el('div', { class: 'row' }, [
        LS.iconNode('globe', 18),
        el('h3', { class: 'grow', text: LS.i18n.t('profileLanguage') }),
        el('span', { class: 'pill', text: summary }),
      ]),
      el('p', {
        text: LS.i18n.t('lang.' + info.code, {
          primary: name(info.primary),
          content: name(info.content === 'mixed' ? '' : info.content),
          list: info.locales.map(name).join(', '),
        }),
      }),
      ok ? null : el('small', { class: 'muted', text: LS.i18n.t('lang.how') }),
      opts.onToggle
        ? el('div', { class: 'actions' }, [button(LS.i18n.t('ignoreTip'), null, opts.onToggle, 'link small')])
        : null,
    ]);
  }
  /**
   * Keep an open page in step with settings changed elsewhere (options page, header toggle, another panel).
   * Theme applies in place; a language change reloads the page, unless isBusy() says a run is in progress.
   */
  /**
   * GitHub issue forms, pre-filled with the version and browser only (never profile data).
   * kind: 'idea' | 'bug'
   */
  function feedbackUrl(kind) {
    var ua = navigator.userAgent;
    var browser = /Edg\//.test(ua)
      ? 'Edge'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /OPR\//.test(ua)
          ? 'Opera'
          : 'Chrome';
    var params = new URLSearchParams({
      template: kind === 'bug' ? 'bug.yml' : 'idea.yml',
      version: chrome.runtime.getManifest().version,
      browser: browser,
    });
    return 'https://github.com/Rahgomes/linksuite/issues/new?' + params.toString();
  }
  /** "Have an idea? Suggest an improvement · Report a problem" */
  function feedbackLinks() {
    function link(kind, icon) {
      return el(
        'a',
        { href: feedbackUrl(kind), target: '_blank', rel: 'noopener noreferrer', class: 'feedback-link' },
        [
          LS.iconNode(icon, 14),
          el('span', { text: LS.i18n.t(kind === 'bug' ? 'reportProblem' : 'suggestImprovement') }),
        ],
      );
    }
    return el('div', { class: 'feedback' }, [
      el('small', { class: 'muted', text: LS.i18n.t('feedbackTitle') }),
      el('div', { class: 'feedback-links' }, [link('idea', 'lightbulb'), link('bug', 'circle-alert')]),
      el('small', { class: 'muted', text: LS.i18n.t('feedbackHint') }),
    ]);
  }
  function followAppearance(current, isBusy) {
    var pending = false;
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area !== 'local' || !changes.ls_settings || !changes.ls_settings.newValue) return;
      var next = changes.ls_settings.newValue;
      if (next.theme && next.theme !== current.theme) {
        current.theme = next.theme;
        applyTheme(next.theme);
      }
      if (next.lang && next.lang !== current.lang) {
        current.lang = next.lang;
        if (isBusy && isBusy()) pending = true;
        else location.reload();
      }
    });
    return function settle() {
      if (pending) location.reload();
    };
  }
  /** A small "What is this?" disclosure: an info icon that opens one paragraph. */
  function infoTip(key) {
    return el('details', { class: 'info-tip' }, [
      el('summary', {}, [LS.iconNode('info', 14), el('span', { text: LS.i18n.t('whatIsThis') })]),
      el('p', { text: LS.i18n.t(key) }),
    ]);
  }
  function textList(key, values, cls) {
    return el('section', { class: 'stack ' + (cls || '') }, [
      el('h3', { text: LS.i18n.t(key) }),
      el(
        'ul',
        {},
        (values || []).map(function (value) {
          return el('li', { text: value });
        }),
      ),
    ]);
  }
  function analysis(result, readOnly) {
    return el('div', { class: 'stack' }, [
      el(
        'div',
        { class: 'card stack' },
        [el('h3', { text: LS.i18n.t('summary') })].concat(
          ['area', 'seniority', 'focus'].map(function (key) {
            return el('p', {}, [el('strong', { text: LS.i18n.t(key) + ': ' }), result.summary[key]]);
          }),
        ),
      ),
      textList('strengths', result.strengths, 'success'),
      textList('gaps', result.gaps, 'warning'),
      el('div', { class: 'row' }, [
        el('h3', { class: 'grow', text: LS.i18n.t('recommended') }),
        readOnly
          ? null
          : button(
              LS.i18n.t('copyList'),
              'copy',
              function () {
                copy(
                  result.skills
                    .map(function (s) {
                      return s.name;
                    })
                    .join('\n'),
                );
              },
              'small',
            ),
      ]),
      el(
        'div',
        { class: 'stack' },
        result.skills.map(function (skill) {
          return el('div', { class: 'card stack' }, [
            el('div', { class: 'row wrap' }, [
              el('strong', { class: 'grow', text: skill.name }),
              el('span', { class: 'pill priority-' + skill.priority, text: LS.i18n.t(skill.priority) }),
              el('span', { class: 'pill', text: LS.i18n.t(LS.i18n.en[skill.type] ? skill.type : 'other') }),
            ]),
            el('p', { class: 'muted', text: skill.reason }),
          ]);
        }),
      ),
      textList('observations', result.observations),
    ]);
  }
  function rewrite(result, readOnly) {
    function draft(text, label, count) {
      return el('div', { class: 'card stack' }, [
        el('div', { class: 'row' }, [
          el('strong', { class: 'grow', text: label }),
          count
            ? el('small', { text: text.length + '/220', class: text.length > 220 ? 'warning' : '' })
            : null,
          readOnly
            ? null
            : button(
                LS.i18n.t('copy'),
                'copy',
                function () {
                  copy(text);
                },
                'small',
              ),
        ]),
        el('p', { class: 'prewrap', text: text }),
      ]);
    }
    return el(
      'div',
      { class: 'stack' },
      result.headlines
        .map(function (text, i) {
          return draft(text, LS.i18n.t('section.headline') + ' ' + (i + 1), true);
        })
        .concat([
          draft(result.about, LS.i18n.t('aboutDraft')),
          textList('keywordsUsed', result.keywords_used),
          textList('notes', result.notes),
        ]),
    );
  }
  return {
    el: el,
    toast: toast,
    copy: copy,
    formatDate: formatDate,
    aiMetadata: aiMetadata,
    applyTheme: applyTheme,
    button: button,
    badge: badge,
    title: title,
    empty: empty,
    skeleton: skeleton,
    errorText: errorText,
    request: request,
    download: download,
    confirmSheet: confirmSheet,
    saver: saver,
    checklist: checklist,
    keywordMatrix: keywordMatrix,
    languageCard: languageCard,
    infoTip: infoTip,
    followAppearance: followAppearance,
    feedbackUrl: feedbackUrl,
    feedbackLinks: feedbackLinks,
    analysis: analysis,
    rewrite: rewrite,
  };
});
