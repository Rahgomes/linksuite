// report/report.js - A snapshot-only report; never calls content scripts or AI.
(function () {
  'use strict';
  var LS = window.LinkSuite,
    U = LS.ui,
    el = U.el,
    t = LS.i18n.t;
  var snapshot;
  function section(key, children, kinds) {
    return el('section', { class: 'report-section' }, [U.title(key, kinds)].concat(children));
  }
  function metadata(response) {
    return el('p', {
      class: 'metadata',
      text: U.aiMetadata(response),
    });
  }
  function jobResult(job) {
    var nodes = [
      el('p', { class: 'report-score', text: job.score + '%' }),
      el('p', { text: t('terms', { n: job.matched.length, total: job.total }) }),
    ];
    ['missing', 'matched'].forEach(function (group) {
      nodes.push(
        el('h3', { text: t(group + 'Terms') }),
        el(
          'ul',
          {},
          job[group].map(function (term) {
            var tags = [term.name];
            if (term.required) tags.push(t('required'));
            if (term.bonus) tags.push(t('bonus'));
            if (term.where)
              tags.push(
                term.where
                  .map(function (key) {
                    return t('section.' + key);
                  })
                  .join(', '),
              );
            return el('li', { text: tags.join(' · ') });
          }),
        ),
      );
    });
    return nodes;
  }
  function rewrites() {
    return snapshot.rewrites || (snapshot.rewrite ? [snapshot.rewrite] : []);
  }
  function keywordTable(result) {
    return el(
      'div',
      { class: 'matrix-scroll' },
      el('table', { class: 'keyword-matrix' }, [
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            [el('th', { scope: 'col', text: t('keywords') })].concat(
              result.sections.map(function (key) {
                var label = t('section.' + key);
                return el(
                  'th',
                  { scope: 'col' },
                  el('abbr', { title: label, text: label.slice(0, 3) + '.' }),
                );
              }),
              [el('th', { scope: 'col', text: t('total') })],
            ),
          ),
        ),
        el(
          'tbody',
          {},
          result.rows.map(function (row) {
            return el(
              'tr',
              {},
              [el('th', { scope: 'row', text: row.keyword })].concat(
                result.sections.map(function (key) {
                  return el('td', { class: row.counts[key] ? '' : 'zero', text: row.counts[key] });
                }),
                [el('td', { text: row.total })],
              ),
            );
          }),
        ),
      ]),
    );
  }
  function tipText(tip) {
    return t('tip.' + tip.code, { n: tip.n });
  }
  function keywordTips(result) {
    return el(
      'ul',
      { class: 'report-tips' },
      result.rows.map(function (row) {
        return el('li', {}, [
          el('strong', { text: row.keyword + ': ' }),
          (row.tips || []).map(tipText).join(' '),
        ]);
      }),
    );
  }
  function render() {
    var p = snapshot.profile,
      score = snapshot.score;
    var root = document.getElementById('report');
    root.append(
      el('header', { class: 'report-header' }, [
        el('div', { class: 'report-brand' }, [LS.iconNode('logo', 28), 'LinkSuite', U.badge('LOCAL')]),
        el('h1', { text: p.name || p.slug }),
        el('p', { text: p.headline }),
        el('p', { class: 'metadata', text: U.formatDate(snapshot.createdAt) }),
      ]),
    );
    root.append(
      section('score', [
        el('p', { class: 'report-score', text: score.score + '/100 · ' + t('grade.' + score.grade) }),
        score.partial ? el('p', { class: 'notice', text: t('partial') }) : null,
        U.checklist(score, true),
      ]),
    );
    var lang = U.languageCard(LS.profile.languageInsight(p));
    if (lang) root.append(lang);
    root.append(
      section(
        'keywords',
        snapshot.keywords && snapshot.keywords.rows.length
          ? [keywordTable(snapshot.keywords), keywordTips(snapshot.keywords)]
          : [el('p', { class: 'muted', text: t('noTerms') })],
      ),
    );
    if (snapshot.job) root.append(section('match', jobResult(snapshot.job), ['LOCAL', 'AI']));
    if (snapshot.ai)
      root.append(section('ai', [metadata(snapshot.ai), U.analysis(snapshot.ai.result, true)], ['AI']));
    rewrites().forEach(function (response) {
      root.append(
        section(
          'rewrite',
          [
            el('p', {
              class: 'muted',
              text: t(response.context === 'job' ? 'jobContext' : 'generalContext'),
            }),
            metadata(response),
            U.rewrite(response.result, true),
          ],
          ['AI'],
        ),
      );
    });
    root.append(
      el('footer', {
        class: 'report-footer',
        text: t('reportFooter', { date: U.formatDate(p.fetchedAt || snapshot.createdAt) }),
      }),
    );
    document.getElementById('toolbar').append(
      U.button(t('print'), 'printer', function () {
        window.print();
      }),
      U.button(
        t('download'),
        'download',
        function () {
          U.download(markdown(), 'linksuite-report.md', 'text/markdown;charset=utf-8');
        },
        'primary',
      ),
    );
  }
  /** Escape HTML and Markdown delimiters in all externally supplied text. */
  function md(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/([\\`*_{}\[\]()#+.!|~-])/g, '\\$1')
      .replace(/\r?\n/g, '  \n');
  }
  function markdown() {
    var p = snapshot.profile,
      lines = [
        '# ' + md(p.name || p.slug),
        '',
        md(p.headline),
        '',
        md(U.formatDate(snapshot.createdAt)),
        '',
        '## ' + t('score'),
        '',
        snapshot.score.score + '/100 · ' + t('grade.' + snapshot.score.grade),
        '',
      ];
    if (snapshot.score.partial) lines.push(t('partial'), '');
    snapshot.score.checks.forEach(function (c) {
      lines.push(
        '- [' +
          (c.status === 'done' ? 'x' : ' ') +
          '] ' +
          t('check.' + c.id) +
          (c.value ? ': ' + md(c.value) : '') +
          (c.status === 'done' ? '' : '. ' + t(c.status === 'unknown' ? 'unknown' : 'fix.' + c.id)),
      );
    });
    if (snapshot.keywords && snapshot.keywords.rows.length) {
      lines.push('', '## ' + t('keywords'), '');
      snapshot.keywords.rows.forEach(function (row) {
        lines.push('### ' + md(row.keyword) + ' (' + row.total + ')', '');
        (row.tips || []).forEach(function (tip) {
          lines.push('> ' + tipText(tip), '');
        });
        snapshot.keywords.sections.forEach(function (key) {
          lines.push('- ' + t('section.' + key) + ': ' + row.counts[key]);
        });
        if (row.missingIn.length)
          lines.push(
            '',
            t('addTo', {
              sections: row.missingIn
                .map(function (key) {
                  return t('section.' + key);
                })
                .join(', '),
            }),
          );
        lines.push('');
      });
    } else lines.push('', '## ' + t('keywords'), '', t('noTerms'));
    if (snapshot.job) {
      lines.push(
        '',
        '## ' + t('match'),
        '',
        snapshot.job.score + '%',
        '',
        t('terms', { n: snapshot.job.matched.length, total: snapshot.job.total }),
      );
      ['missing', 'matched'].forEach(function (group) {
        lines.push('', '### ' + t(group + 'Terms'), '');
        snapshot.job[group].forEach(function (term) {
          lines.push(
            '- ' +
              md(term.name) +
              (term.required ? ' · ' + t('required') : '') +
              (term.bonus ? ' · ' + t('bonus') : '') +
              (term.where
                ? ' · ' +
                  term.where
                    .map(function (key) {
                      return t('section.' + key);
                    })
                    .join(', ')
                : ''),
          );
        });
      });
    }
    function list(key, values) {
      lines.push('', '### ' + t(key), '');
      (values || []).forEach(function (value) {
        lines.push('- ' + md(value));
      });
    }
    function meta(response) {
      lines.push('', md(U.aiMetadata(response)), '');
    }
    if (snapshot.ai) {
      var ai = snapshot.ai.result;
      lines.push('', '## ' + t('ai'));
      meta(snapshot.ai);
      ['area', 'seniority', 'focus'].forEach(function (key) {
        lines.push('- ' + t(key) + ': ' + md(ai.summary[key]));
      });
      list('strengths', ai.strengths);
      list('gaps', ai.gaps);
      lines.push('', '### ' + t('recommended'), '');
      ai.skills.forEach(function (skill) {
        lines.push(
          '- ' +
            md(skill.name) +
            ' (' +
            t(skill.priority) +
            ', ' +
            t(LS.i18n.en[skill.type] ? skill.type : 'other') +
            '): ' +
            md(skill.reason),
        );
      });
      list('observations', ai.observations);
    }
    rewrites().forEach(function (response) {
      var rewrite = response.result;
      lines.push(
        '',
        '## ' + t('rewrite'),
        '',
        t(response.context === 'job' ? 'jobContext' : 'generalContext'),
      );
      meta(response);
      list('headlines', rewrite.headlines);
      lines.push('', '### ' + t('aboutDraft'), '', md(rewrite.about));
      list('keywordsUsed', rewrite.keywords_used);
      list('notes', rewrite.notes);
    });
    lines.push(
      '',
      '---',
      '',
      t('reportFooter', { date: U.formatDate(p.fetchedAt || snapshot.createdAt) }),
      '',
    );
    return lines.join('\n');
  }
  async function initialize() {
    try {
      var data = await chrome.storage.local.get('ls_report');
      snapshot = data.ls_report;
      var settings = await LS.settings.load();
      var lang = (snapshot && snapshot.lang) || LS.settings.resolveLang(settings, navigator.language);
      LS.i18n.setLanguage(lang);
      document.documentElement.lang = lang;
      U.applyTheme(settings.theme);
      document.title = 'LinkSuite · ' + t('report');
      if (!snapshot || !snapshot.profile || !snapshot.score || !Array.isArray(snapshot.score.checks)) {
        document.getElementById('report').append(U.empty('download', t('reportEmpty'), t('reportEmptyHint')));
        return;
      }
      render();
    } catch (e) {
      document
        .getElementById('report')
        .replaceChildren(U.empty('circle-alert', t('errorTitle'), U.errorText(e)));
    }
  }
  initialize();
})();
