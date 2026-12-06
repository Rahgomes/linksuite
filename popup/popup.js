// popup/popup.js - Local profile tools, optional AI and live skill endorsements.
(function () {
  'use strict';
  var LS = window.LinkSuite,
    U = LS.ui,
    el = U.el,
    t = LS.i18n.t;
  var $ = function (id) {
    return document.getElementById(id);
  };
  var state = {
    tab: null,
    context: null,
    profile: null,
    settings: null,
    selected: 'overview',
    score: null,
    keywords: null,
    job: null,
    skills: null,
    quota: null,
    running: false,
    single: false,
    progress: null,
    providers: [],
    version: 0,
    ai: {},
    highlightVersion: 0,
  };
  var save = U.saver();
  var tabs = ['overview', 'keywords', 'job', 'ai', 'endorse'];
  var tabIcons = ['gauge', 'key', 'briefcase', 'sparkles', 'users'];
  var requestVersion = 0;
  var restoringAI = Promise.resolve();

  function fail(error) {
    if (error && error.handled) return; // a full screen (reload, empty) already explains it
    U.toast(U.errorText(error), 'error');
  }
  async function flush() {
    await save.flush();
  }
  async function openOptions() {
    try {
      await flush();
      await chrome.runtime.openOptionsPage();
    } catch (e) {
      fail(e);
    }
  }
  function iconButton(key, icon, handler) {
    var node = U.button('', icon, handler, 'icon-button');
    node.setAttribute('aria-label', t(key));
    node.title = t(key);
    return node;
  }
  function setGlobal(node) {
    $('global').replaceChildren(node);
    $('global').hidden = false;
    $('panels').hidden = true;
    $('tabs').hidden = true;
    $('profile-chip').hidden = true;
    $('partial').hidden = true;
  }
  function showReload() {
    setGlobal(
      U.empty(
        'refresh',
        t('reload'),
        t('reloadHint'),
        U.button(
          t('reloadButton'),
          'refresh',
          async function () {
            try {
              await flush();
              await chrome.tabs.reload(state.tab.id);
              // The side panel stays open and reads the tab again once it has loaded.
              if (isPanel) setTimeout(loadTab, 2500);
              else window.close();
            } catch (e) {
              fail(e);
            }
          },
          'primary',
        ),
      ),
    );
  }
  /** Missing content scripts get a dedicated reload action, never a silent failure. */
  async function content(type, data) {
    var message = { type: type, data: data || {} };
    try {
      var response = await chrome.tabs.sendMessage(state.tab.id, message);
      if (!response) throw new Error('missing');
      return response;
    } catch (_) {
      // Tabs opened before LinkSuite was installed or updated have no content scripts yet.
      if (await injectScripts()) {
        try {
          var again = await chrome.tabs.sendMessage(state.tab.id, message);
          if (again) return again;
        } catch (__) {
          /* fall through to the reload screen */
        }
      }
      showReload();
      throw { code: 'network', handled: true };
    }
  }
  var injected = {};
  /** Adds the manifest's content scripts to the current tab, once per tab and page. */
  async function injectScripts() {
    if (!chrome.scripting || !state.tab || !state.tab.url) return false;
    var key = state.tab.id + ' ' + state.tab.url;
    if (injected[key]) return false;
    injected[key] = true;
    var groups = (chrome.runtime.getManifest().content_scripts || []).filter(function (group) {
      return group.matches.some(function (pattern) {
        var re = new RegExp('^' + pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
        return re.test(state.tab.url);
      });
    });
    try {
      for (var i = 0; i < groups.length; i++)
        await chrome.scripting.executeScript({ target: { tabId: state.tab.id }, files: groups[i].js });
      await new Promise(function (resolve) {
        setTimeout(resolve, 300);
      });
      return groups.length > 0;
    } catch (_) {
      return false;
    }
  }
  async function openSkills() {
    try {
      await flush();
      await chrome.tabs.update(state.tab.id, {
        url: 'https://www.linkedin.com/in/' + encodeURIComponent(state.context.slug) + '/details/skills/',
      });
      // The popup closes when the page changes; the side panel stays and follows the tab.
      if (!isPanel) window.close();
    } catch (e) {
      fail(e);
    }
  }
  function selectTab(name) {
    state.selected = name;
    tabs.forEach(function (key) {
      $('tab-' + key).setAttribute('aria-selected', String(key === name));
      $('tab-' + key).tabIndex = key === name ? 0 : -1;
      $('panel-' + key).hidden = key !== name;
    });
    $('content').scrollTop = 0;
  }
  /** Light / dark switch in the header; Settings still offers "follow the system". */
  function themeToggle() {
    function dark() {
      return document.documentElement.dataset.theme === 'dark';
    }
    var node = el('button', {
      type: 'button',
      class: 'icon-button',
      onclick: function () {
        var next = dark() ? 'light' : 'dark';
        state.settings.theme = next;
        save.save({ theme: next });
        U.applyTheme(next);
        paint();
      },
    });
    function paint() {
      node.replaceChildren(LS.iconNode(dark() ? 'sun' : 'moon', 18));
      var label = t(dark() ? 'lightTheme' : 'darkTheme');
      node.title = label;
      node.setAttribute('aria-label', label);
    }
    paint();
    new MutationObserver(paint).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return node;
  }
  /** EN/PT switch in the header: saves the setting; every open LinkSuite page follows it. */
  function languageToggle() {
    var current = LS.settings.resolveLang(state.settings, navigator.language);
    var next = current === 'pt-BR' ? 'en' : 'pt-BR';
    var node = el(
      'button',
      {
        type: 'button',
        class: 'icon-button lang-toggle',
        title: t('switchLanguage'),
        'aria-label': t('switchLanguage'),
        onclick: async function () {
          node.disabled = true;
          try {
            await LS.settings.update({ lang: next });
            if (state.running) U.toast(t('languageAfterRun'));
          } catch (e) {
            node.disabled = false;
            fail(e);
          }
        },
      },
      [LS.iconNode('globe', 16), el('span', { text: current === 'pt-BR' ? 'PT' : 'EN' })],
    );
    return node;
  }
  function setupShell() {
    $('brand').prepend(LS.iconNode('logo', 28));
    $('header-actions').append(
      iconButton('refresh', 'refresh', function () {
        readProfile(true);
      }),
      iconButton('settings', 'settings', openOptions),
    );
    if (!isPanel && panelApi) $('header-actions').prepend(iconButton('openPanel', 'panel', openPanel));
    $('header-actions').prepend(languageToggle(), themeToggle());
    $('tabs').setAttribute('aria-label', 'LinkSuite');
    tabs.forEach(function (key, index) {
      var button = U.button(t('tab.' + key), tabIcons[index], function () {
        selectTab(key);
      });
      button.id = 'tab-' + key;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-controls', 'panel-' + key);
      button.addEventListener('keydown', function (event) {
        var next = index;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        else return;
        event.preventDefault();
        selectTab(tabs[next]);
        $('tab-' + tabs[next]).focus();
      });
      $('tabs').append(button);
      $('panels').append(
        el('section', {
          id: 'panel-' + key,
          role: 'tabpanel',
          'aria-labelledby': 'tab-' + key,
          tabindex: '0',
        }),
      );
    });
    setupKeywords();
    setupJob();
    setupAI();
  }
  // ---------- Popup or side panel ----------
  // Chrome closes a popup when the page navigates; the side panel (Chrome) and sidebar (Firefox) stay open.
  var isPanel = (function () {
    try {
      return chrome.extension.getViews({ type: 'popup' }).indexOf(window) === -1;
    } catch (_) {
      return false;
    }
  })();
  if (isPanel) document.documentElement.classList.add('panel');
  var panelApi =
    (typeof chrome !== 'undefined' && chrome.sidePanel && chrome.sidePanel.open && 'chrome') ||
    (typeof browser !== 'undefined' && browser.sidebarAction && browser.sidebarAction.open && 'firefox') ||
    null;
  async function openPanel() {
    try {
      if (panelApi === 'chrome') await chrome.sidePanel.open({ windowId: state.tab.windowId });
      else await browser.sidebarAction.open();
      window.close();
    } catch (e) {
      fail(e);
    }
  }
  function watchTabs() {
    var timer;
    function reload() {
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (!state.running) loadTab();
      }, 400);
    }
    chrome.tabs.onActivated.addListener(reload);
    chrome.tabs.onUpdated.addListener(function (tabId, info) {
      if (!state.tab || tabId !== state.tab.id) return;
      // LinkedIn is a single-page app: react to URL changes, not to every load event.
      if (info.url && info.url !== state.tab.url) reload();
    });
  }
  /** Settings saved in another page (provider, key, model, goal) apply here at once. */
  function followSettings() {
    chrome.storage.onChanged.addListener(async function (changes, area) {
      if (area !== 'local' || !changes.ls_settings || !state.settings) return;
      var next = await LS.settings.load();
      var aiChanged = JSON.stringify(next.ai) !== JSON.stringify(state.settings.ai);
      var goalChanged = next.careerGoal !== state.settings.careerGoal;
      if (!aiChanged && !goalChanged) return;
      state.settings.ai = next.ai;
      if (goalChanged && document.activeElement !== $('career-goal')) {
        state.settings.careerGoal = next.careerGoal;
        if ($('career-goal')) $('career-goal').value = next.careerGoal;
      }
      if (aiChanged) {
        try {
          state.providers = (await U.request('ls:ai-providers')).providers;
        } catch (_) {
          /* keep the list we have */
        }
        invalidateAI();
        if (state.profile) restoreAI();
      }
      renderAIControls();
    });
  }
  var settleLanguage = function () {};
  async function initialize() {
    try {
      state.settings = await LS.settings.load();
      var lang = LS.settings.resolveLang(state.settings, navigator.language);
      LS.i18n.setLanguage(lang);
      document.documentElement.lang = lang;
      U.applyTheme(state.settings.theme);
      setupShell();
      settleLanguage = U.followAppearance(
        { lang: state.settings.lang, theme: state.settings.theme },
        function () {
          return state.running || state.single;
        },
      );
      if (isPanel) watchTabs();
      followSettings();
      await loadTab();
    } catch (e) {
      showFatal(e);
    }
  }
  /** Read the active tab and show what fits it. Runs on open and, in the side panel, on every navigation. */
  async function loadTab() {
    try {
      requestVersion++;
      state.context = null;
      state.skills = null;
      setGlobal(U.skeleton());
      var active = await chrome.tabs.query({ active: true, currentWindow: true });
      state.tab = active[0];
      var url = state.tab && state.tab.url ? new URL(state.tab.url) : null;
      if (url && url.hostname === 'www.linkedin.com' && /^\/jobs\//.test(url.pathname)) {
        await showJobPage();
        return;
      }
      if (!url || url.hostname !== 'www.linkedin.com' || !LS.profile.slugFromUrl(url.href)) {
        setGlobal(
          U.empty(
            'user',
            t('openProfile'),
            t('openProfileHint'),
            U.button(
              t('openLinkedIn'),
              'external',
              function () {
                chrome.tabs.create({ url: 'https://www.linkedin.com/in/me/' }).catch(fail);
              },
              'primary',
            ),
          ),
        );
        return;
      }
      var granted = await chrome.permissions.contains({ origins: ['https://www.linkedin.com/*'] });
      if (!granted) {
        setGlobal(
          U.empty(
            'lock',
            t('allow'),
            t('allowHint'),
            U.button(
              t('allowButton'),
              'shield',
              async function () {
                try {
                  var allowed = await chrome.permissions.request({ origins: ['https://www.linkedin.com/*'] });
                  if (allowed) await readProfile(false);
                  else U.toast(t('denied'));
                } catch (e) {
                  fail(e);
                }
              },
              'primary',
            ),
          ),
        );
        return;
      }
      await readProfile(false);
    } catch (e) {
      showFatal(e);
    }
  }
  /** On LinkedIn Jobs: read the open post and offer to compare it with the user's own profile. */
  async function showJobPage() {
    var version = requestVersion;
    var job = null;
    try {
      job = await chrome.tabs.sendMessage(state.tab.id, { type: 'ls:get-job' });
    } catch (_) {
      job = (await injectScripts())
        ? await chrome.tabs.sendMessage(state.tab.id, { type: 'ls:get-job' }).catch(function () {
            return null;
          })
        : null;
    }
    if (version !== requestVersion) return;
    if (!job) {
      showReload();
      return;
    }
    if (!job.found) {
      setGlobal(
        U.empty(
          'briefcase',
          t('jobPageEmpty'),
          t('jobPageEmptyHint'),
          U.button(t('readAgain'), 'refresh', loadTab, 'primary'),
        ),
      );
      return;
    }
    var label = [job.title, job.company].filter(Boolean).join(' · ');
    var saved = state.settings.lastJob.trim() === job.text.trim();
    setGlobal(
      el('div', { class: 'job-found stack' }, [
        U.empty(
          'briefcase',
          t('jobFound'),
          label || t('jobFoundUntitled'),
          U.button(
            t('compareWithMine'),
            'user',
            async function () {
              try {
                await useJob(job, label, true);
                await chrome.tabs.create({ url: 'https://www.linkedin.com/in/me/' });
                if (!isPanel) window.close();
              } catch (e) {
                fail(e);
              }
            },
            'primary',
          ),
        ),
        el('p', { class: 'muted center', text: t('jobFoundHint', { n: job.text.length }) }),
        el('div', { class: 'actions center' }, [
          U.button(saved ? t('jobSaved') : t('saveJobOnly'), saved ? 'check' : 'plus', async function () {
            try {
              await useJob(job, label, false);
              U.toast(t('jobSavedHint'));
            } catch (e) {
              fail(e);
            }
          }),
        ]),
      ]),
    );
  }
  async function useJob(job, label, pending) {
    state.settings.lastJob = job.text;
    state.settings.lastJobTitle = label;
    state.settings.jobPending = pending;
    save.save({ lastJob: job.text, lastJobTitle: label, jobPending: pending });
    await flush();
  }
  function showFatal(e) {
    setGlobal(
      U.empty(
        'circle-alert',
        t('errorTitle'),
        U.errorText(e),
        U.button(
          t('reloadButton'),
          'refresh',
          function () {
            location.reload();
          },
          'primary',
        ),
      ),
    );
  }
  function invalidateAI(keys) {
    (keys || ['analysis', 'rewrite', 'jobRewrite']).forEach(function (key) {
      state.ai[key] = { token: ((state.ai[key] && state.ai[key].token) || 0) + 1 };
      renderAIResult(key);
    });
    renderAIControls();
  }
  async function readProfile(force) {
    if (!state.tab) return;
    var version = ++requestVersion;
    setGlobal(U.skeleton());
    try {
      var context = await content('ls:get-context');
      if (version !== requestVersion) return;
      state.context = context;
      state.running = context.endorsing;
      if (!context.slug) {
        setGlobal(U.empty('user', t('openProfile'), t('openProfileHint')));
        return;
      }
      var response = await content('ls:get-profile', { force: !!force });
      if (version !== requestVersion) return;
      if (!response.profile) {
        setGlobal(
          U.empty(
            'circle-alert',
            t('errorTitle'),
            U.errorText(response.error || 'no_profile'),
            U.button(
              t('retry'),
              'refresh',
              function () {
                readProfile(true);
              },
              'primary',
            ),
          ),
        );
        return;
      }
      state.version++;
      state.profile = response.profile;
      state.score = LS.score.scoreProfile(response.profile);
      state.job = state.settings.lastJob.trim()
        ? LS.jobmatch.match(state.profile, state.settings.lastJob)
        : null;
      invalidateAI();
      restoreAI();
      $('global').hidden = true;
      $('panels').hidden = false;
      $('tabs').hidden = false;
      $('profile-chip').hidden = false;
      var name = state.profile.name || state.profile.slug;
      $('profile-chip').replaceChildren(
        el('span', {
          class: 'avatar',
          text: name
            .split(/\s+/)
            .slice(0, 2)
            .map(function (part) {
              return part[0];
            })
            .join(''),
        }),
        el('span', { class: 'identity' }, [
          el('strong', { text: name }),
          state.profile.headline ? el('span', { class: 'headline', text: state.profile.headline }) : null,
        ]),
      );
      $('partial').hidden = !response.partial;
      $('partial').replaceChildren(
        el('span', { text: t('partial') }),
        ' ',
        U.button(
          t('retry'),
          null,
          function () {
            readProfile(true);
          },
          'link',
        ),
      );
      renderOverview();
      renderKeywords();
      renderJob();
      renderEndorse();
      if (state.settings.jobPending && state.job) {
        state.selected = 'job';
        state.settings.jobPending = false;
        save.save({ jobPending: false });
      }
      selectTab(state.selected);
      U.request('ls:ai-providers')
        .then(function (r) {
          state.providers = r.providers;
          renderAIControls();
        })
        .catch(fail);
      refreshQuota().catch(fail);
      if (context.isSkillsPage) {
        state.skills = null;
        renderEndorse();
        await content('linksuite:request-skills');
        await loadSkillsFromStorage();
      }
    } catch (e) {
      if (version === requestVersion) fail(e);
    }
  }
  var LEVELS = [
    { grade: 'champion', range: '100' },
    { grade: 'allstar', range: '90-99' },
    { grade: 'strong', range: '75-89' },
    { grade: 'good', range: '55-74' },
    { grade: 'weak', range: '0-54' },
  ];
  function renderOverview() {
    var s = state.score;
    var colors = {
      champion: 'var(--ai)',
      allstar: 'var(--success)',
      strong: 'var(--primary)',
      good: 'var(--warning)',
      weak: 'var(--danger)',
    };
    var ring = el('div', {
      class: 'score-ring',
      role: 'img',
      'aria-label': t('score') + ': ' + s.score + '/100',
    });
    ring.style.color = colors[s.grade];
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 108 108');
    svg.setAttribute('aria-hidden', 'true');
    ['track', 'value'].forEach(function (cls) {
      var c = document.createElementNS(svg.namespaceURI, 'circle');
      c.setAttribute('cx', '54');
      c.setAttribute('cy', '54');
      c.setAttribute('r', '48');
      c.setAttribute('class', cls);
      if (cls === 'value') c.setAttribute('stroke-dasharray', (s.score / 100) * 302 + ' 302');
      svg.append(c);
    });
    ring.append(svg, el('strong', { text: s.score }));
    var next = s.score < 55 ? 'good' : s.score < 75 ? 'strong' : s.score < 90 ? 'allstar' : 'champion';
    var target = s.score < 55 ? 55 : s.score < 75 ? 75 : s.score < 90 ? 90 : 100;
    var max = s.checks
      .filter(function (c) {
        return c.status !== 'unknown';
      })
      .reduce(function (sum, c) {
        return sum + c.weight;
      }, 0);
    var points = s.checks.reduce(function (sum, c) {
        return sum + c.points;
      }, 0),
      fixes = 0;
    s.checks.forEach(function (c) {
      var below =
        target === 100 ? c.status !== 'done' && c.status !== 'unknown' : (points / max) * 100 < target;
      if (max && below && (c.status === 'missing' || c.status === 'improve')) {
        points += c.weight - c.points;
        fixes++;
      }
    });
    // Levels: what each grade means and where this profile sits.
    var levels = el(
      'ol',
      { id: 'score-levels', class: 'card levels', hidden: true },
      LEVELS.map(function (level) {
        var current = level.grade === s.grade;
        var dot = el('span', { class: 'level-dot', 'aria-hidden': 'true' });
        dot.style.background = colors[level.grade];
        return el('li', { class: current ? 'current' : '', 'aria-current': current ? 'true' : null }, [
          dot,
          el('span', { class: 'grow' }, [
            el('strong', {}, [
              t('grade.' + level.grade),
              current ? el('span', { class: 'here', text: t('youAreHere') }) : null,
            ]),
            el('small', { text: t('level.' + level.grade) }),
          ]),
          el('span', { class: 'level-range', text: level.range }),
        ]);
      }),
    );
    var levelsToggle = U.button(
      t('seeLevels'),
      null,
      function () {
        levels.hidden = !levels.hidden;
        levelsToggle.setAttribute('aria-expanded', String(!levels.hidden));
        levelsToggle.lastChild.textContent = t(levels.hidden ? 'seeLevels' : 'hideLevels');
      },
      'link small',
    );
    levelsToggle.setAttribute('aria-controls', 'score-levels');
    levelsToggle.setAttribute('aria-expanded', 'false');
    var panel = $('panel-overview');
    panel.replaceChildren(
      U.title('score'),
      el('div', { class: 'card score-card' }, [
        ring,
        el('div', { class: 'score-copy' }, [
          el('h3', { text: t('grade.' + s.grade) }),
          el('p', {
            text:
              s.grade === 'champion'
                ? t('completeScore')
                : t('fixes', { n: fixes, grade: t('grade.' + next) }),
          }),
          levelsToggle,
        ]),
      ]),
      levels,
      el('h3', { text: t('checklist') }),
      U.checklist(s),
    );
    var langCard = U.languageCard(LS.profile.languageInsight(state.profile), {
      collapsed: !!(state.settings.hidden && state.settings.hidden.languageTip),
      onToggle: function () {
        var hide = !(state.settings.hidden && state.settings.hidden.languageTip);
        state.settings.hidden = Object.assign({}, state.settings.hidden, { languageTip: hide });
        save.save({ hidden: { languageTip: hide } });
        renderOverview();
      },
    });
    if (langCard) panel.append(langCard);
    if (state.profile.skillsTotal > state.profile.skills.length)
      panel.append(
        el('div', { class: 'notice stack' }, [
          t('readSkills', { n: state.profile.skills.length, total: state.profile.skillsTotal }),
          U.button(t('readAll'), 'external', openSkills, 'link'),
        ]),
      );
    panel.append(U.button(t('export'), 'download', exportReport), U.feedbackLinks());
  }
  async function exportReport() {
    try {
      await flush();
      await restoringAI;
      var rewrites = ['rewrite', 'jobRewrite']
        .map(function (key) {
          var entry = state.ai[key];
          return entry && entry.response
            ? Object.assign({ context: key === 'jobRewrite' ? 'job' : 'general' }, entry.response)
            : null;
        })
        .filter(Boolean)
        .sort(function (a, b) {
          return a.at - b.at;
        });
      await chrome.storage.local.set({
        ls_report: {
          profile: state.profile,
          score: state.score,
          keywords: state.keywords,
          job: state.job,
          ai: (state.ai.analysis && state.ai.analysis.response) || null,
          rewrites: rewrites,
          lang: document.documentElement.lang,
          createdAt: Date.now(),
        },
      });
      await chrome.tabs.create({ url: chrome.runtime.getURL('report/report.html') });
    } catch (e) {
      fail(e);
    }
  }

  // ---------- Keywords: stable input; only chips and results are replaced ----------
  function setupKeywords() {
    var input = el('input', { id: 'keyword-input', placeholder: t('keywordInput'), autocomplete: 'off' });
    function commit(value) {
      addKeywords(value);
      input.value = '';
    }
    input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ',') {
        event.preventDefault();
        commit(input.value);
      }
    });
    input.addEventListener('paste', function (event) {
      var text = event.clipboardData.getData('text');
      if (/[,;\n]/.test(text)) {
        event.preventDefault();
        commit(input.value + text);
      }
    });
    input.addEventListener('blur', function () {
      if (input.value.trim()) commit(input.value);
    });
    $('panel-keywords').append(
      U.title('keywords'),
      el('div', { class: 'stack' }, [
        el('label', { for: 'keyword-input', text: t('keywordInput') }),
        input,
        el('small', { text: t('keywordHint') }),
        el('div', { id: 'keyword-chips', class: 'chips' }),
      ]),
      el('div', { id: 'keyword-suggestions', class: 'stack' }),
      el('div', { id: 'keyword-results', class: 'keyword-results' }),
      el('div', { id: 'highlight-controls', class: 'stack' }),
    );
  }
  /** Missing terms of the job go to the keyword list, remembered as the job plan. */
  function addFromJob(names) {
    var known = state.settings.keywords.map(function (w) {
      return w.toLowerCase();
    });
    var fresh = names.filter(function (n) {
      return known.indexOf(n.toLowerCase()) === -1;
    });
    state.settings.jobKeywords = LS.keywords.parseInput(state.settings.jobKeywords.concat(names).join(','));
    save.save({ jobKeywords: state.settings.jobKeywords });
    addKeywords(names.join(','));
    renderJob();
    U.toast(
      t(fresh.length > 1 ? 'addedManyToKeywords' : 'addedToKeywords', { n: fresh.length || names.length }),
      '',
      {
        label: t('seeKeywords'),
        onClick: function () {
          selectTab('keywords');
        },
      },
    );
  }
  function isJobKeyword(word) {
    return state.settings.jobKeywords.some(function (w) {
      return w.toLowerCase() === word.toLowerCase();
    });
  }
  function inKeywords(word) {
    return state.settings.keywords.some(function (w) {
      return w.toLowerCase() === word.toLowerCase();
    });
  }
  /** Keywords tab: the terms that came from the job and are still missing on the profile. */
  function jobPlan() {
    var rows = (state.keywords ? state.keywords.rows : []).filter(function (row) {
      return isJobKeyword(row.keyword);
    });
    if (!rows.length) return null;
    var missing = rows.filter(function (row) {
      return row.total === 0;
    });
    var title = state.settings.lastJobTitle;
    return el('div', { class: 'card job-plan stack' }, [
      el('div', { class: 'row' }, [
        LS.iconNode('briefcase', 18),
        el('strong', { class: 'grow', text: t('jobPlan') }),
        el('span', { class: 'pill', text: t('jobPlanCount', { n: missing.length, total: rows.length }) }),
      ]),
      el('small', {
        class: 'muted',
        text: title ? t('jobPlanFrom', { job: title }) : t('jobPlanFromPasted'),
      }),
      el('p', {
        text: missing.length
          ? t('jobPlanMissing', {
              terms: missing
                .map(function (row) {
                  return row.keyword;
                })
                .join(', '),
            })
          : t('jobPlanDone'),
      }),
      missing.length ? el('small', { class: 'muted', text: t('jobPlanHow') }) : null,
    ]);
  }
  function addKeywords(value) {
    state.settings.keywords = LS.keywords.parseInput(
      state.settings.keywords.concat(LS.keywords.parseInput(value)).join(','),
    );
    save.save({ keywords: state.settings.keywords });
    renderKeywords();
    if (state.context && state.context.highlightActive) updateHighlight(true);
  }
  function renderKeywords() {
    if (!state.profile) return;
    var words = state.settings.keywords;
    state.keywords = LS.keywords.analyze(state.profile, words);
    $('keyword-chips').replaceChildren.apply(
      $('keyword-chips'),
      words.map(function (word) {
        var remove = iconButton('remove', 'x', function () {
          state.settings.keywords = words.filter(function (w) {
            return w !== word;
          });
          state.settings.jobKeywords = state.settings.jobKeywords.filter(function (w) {
            return w.toLowerCase() !== word.toLowerCase();
          });
          save.save({ keywords: state.settings.keywords, jobKeywords: state.settings.jobKeywords });
          renderKeywords();
          $('keyword-input').focus();
          if (state.context.highlightActive) updateHighlight(true);
        });
        remove.setAttribute('aria-label', t('remove', { name: word }));
        remove.title = t('remove', { name: word });
        var fromJob = isJobKeyword(word);
        var chip = el('span', { class: 'chip' + (fromJob ? ' from-job' : '') }, [
          fromJob ? LS.iconNode('briefcase', 12) : null,
          word,
          remove,
        ]);
        if (fromJob) chip.title = t('fromJob');
        return chip;
      }),
    );
    var candidates = (
      state.job
        ? state.job.missing.map(function (x) {
            return x.name;
          })
        : []
    ).concat(
      state.settings.careerGoal.split(/[,;\s]+/).filter(function (x) {
        return x.length > 2;
      }),
      state.profile.skills,
    );
    var suggestions = LS.keywords
      .parseInput(candidates.join(','))
      .filter(function (word) {
        return !words.some(function (w) {
          return w.toLowerCase() === word.toLowerCase();
        });
      })
      .slice(0, 8);
    $('keyword-suggestions').replaceChildren(
      el('small', { text: t('suggestions') }),
      el(
        'div',
        { class: 'chips' },
        suggestions.map(function (word) {
          return U.button(
            word,
            'plus',
            function () {
              addKeywords(word);
            },
            'small',
          );
        }),
      ),
    );
    if (!words.length) {
      var examples = LS.keywords.parseInput(state.profile.headline.replace(/[|·•]/g, ',')).slice(0, 3);
      $('keyword-results').replaceChildren(
        U.empty(
          'key',
          t('keywordEmpty'),
          t('keywordEmptyHint'),
          el(
            'div',
            { class: 'chips' },
            examples.map(function (word) {
              return U.button(
                word,
                'plus',
                function () {
                  addKeywords(word);
                },
                'small',
              );
            }),
          ),
        ),
      );
    } else $('keyword-results').replaceChildren(jobPlan() || '', U.keywordMatrix(state.keywords));
    renderHighlight();
  }
  function renderHighlight() {
    if (!state.context) return;
    if (!state.context.highlightSupported) {
      $('highlight-controls').replaceChildren(el('small', { text: t('noHighlight') }));
      return;
    }
    var button = U.button(
      t(state.context.highlightActive ? 'clearHighlight' : 'highlight'),
      'highlighter',
      function () {
        updateHighlight(!state.context.highlightActive);
      },
    );
    button.disabled = !state.settings.keywords.length && !state.context.highlightActive;
    button.setAttribute('aria-pressed', String(state.context.highlightActive));
    $('highlight-controls').replaceChildren(button);
    if (state.highlightCount != null && state.context.highlightActive)
      $('highlight-controls').append(el('small', { text: t('highlightCount', { n: state.highlightCount }) }));
  }
  async function updateHighlight(active) {
    var version = ++state.highlightVersion;
    try {
      var result = await content(active ? 'ls:highlight' : 'ls:clear-highlight', {
        keywords: state.settings.keywords,
      });
      if (version !== state.highlightVersion) return;
      state.context.highlightActive = active && result.supported;
      state.highlightCount = result.count;
      renderHighlight();
    } catch (e) {
      fail(e);
    }
  }

  // ---------- Job match and optional writing suggestions ----------
  function setupJob() {
    var input = el('textarea', {
      id: 'job-input',
      rows: '6',
      placeholder: t('jobInput'),
      value: state.settings.lastJob,
    });
    input.addEventListener('input', function () {
      state.settings.lastJob = input.value;
      state.settings.lastJobTitle = '';
      state.job = null;
      save.save({ lastJob: input.value, lastJobTitle: '' });
      invalidateAI(['jobRewrite']);
      renderJob();
      renderKeywords();
    });
    $('panel-job').append(
      U.title('job', ['LOCAL', 'AI']),
      el('label', { for: 'job-input', text: t('jobInput') }),
      el('small', { id: 'job-source', class: 'job-source' }),
      input,
      el('small', { id: 'job-count' }),
      el('div', { class: 'actions' }, [
        U.button(
          t('compare'),
          'briefcase',
          function () {
            if (!input.value.trim()) return;
            state.job = LS.jobmatch.match(state.profile, input.value);
            renderJob();
            renderKeywords();
          },
          'primary',
        ),
        U.button(t('clear'), 'x', function () {
          input.value = '';
          input.dispatchEvent(new Event('input'));
        }),
      ]),
      el('div', { id: 'job-results', class: 'stack' }),
      el('div', { class: 'card ai-card stack' }, [
        el('div', { id: 'job-ai-controls' }),
        el('div', { id: 'ai-jobRewrite', class: 'ai-results' }),
      ]),
    );
  }
  function renderJob() {
    $('job-count').textContent = t('characters', { n: state.settings.lastJob.length });
    $('job-source').hidden = !state.settings.lastJobTitle;
    $('job-source').replaceChildren(
      LS.iconNode('briefcase', 14),
      el('span', { text: t('jobFrom', { job: state.settings.lastJobTitle }) }),
    );
    var root = $('job-results');
    root.replaceChildren();
    if (!state.job) root.append(U.empty('briefcase', t('jobEmpty'), t('jobEmptyHint')));
    else {
      var result = state.job;
      root.append(
        el('div', { class: 'card stack' }, [
          el('div', { class: 'row' }, [
            el('strong', { class: 'job-score grow', text: result.score + '%' }),
            el('small', { text: t('terms', { n: result.matched.length, total: result.total }) }),
          ]),
          el('progress', { max: '100', value: result.score, 'aria-label': t('match') }),
        ]),
      );
      ['missing', 'matched'].forEach(function (group) {
        var items = result[group].slice().sort(function (a, b) {
          return Number(b.required) - Number(a.required);
        });
        if (group === 'matched' && items.length) {
          root.append(
            el('h3', { text: t('matchedTerms') }),
            el('small', { class: 'muted', text: t('matchedHint') }),
            matchedDetails(items),
          );
          return;
        }
        var pending = items.filter(function (term) {
          return !inKeywords(term.name);
        });
        root.append(
          el('div', { class: 'row' }, [
            el('h3', { class: 'grow', text: t(group + 'Terms') }),
            group === 'missing' && pending.length > 1
              ? U.button(
                  t('addAllMissing', { n: pending.length }),
                  'plus',
                  function () {
                    addFromJob(
                      pending.map(function (term) {
                        return term.name;
                      }),
                    );
                  },
                  'small',
                )
              : null,
          ]),
          group === 'missing' && items.length
            ? el('small', { class: 'muted', text: t('missingHint') })
            : null,
          el(
            'ul',
            { class: 'list' },
            items.length
              ? items.map(function (term) {
                  var row = el('li', { class: 'row wrap' }, [
                    el('strong', { class: 'grow', text: term.name }),
                  ]);
                  if (term.required) row.append(el('span', { class: 'pill danger', text: t('required') }));
                  if (term.bonus) row.append(el('span', { class: 'pill', text: t('bonus') }));
                  if (group === 'missing' && inKeywords(term.name)) {
                    row.append(
                      U.button(
                        t('inKeywords'),
                        'check',
                        function () {
                          selectTab('keywords');
                        },
                        'small',
                      ),
                    );
                  } else if (group === 'missing') {
                    var button = iconButton('add', 'plus', function () {
                      addFromJob([term.name]);
                    });
                    button.setAttribute('aria-label', t('add', { name: term.name }));
                    button.title = t('add', { name: term.name });
                    row.append(button);
                  } else
                    row.append(
                      el(
                        'span',
                        { class: 'chips' },
                        term.where.map(function (key) {
                          return el('small', { class: 'pill', text: t('section.' + key) });
                        }),
                      ),
                    );
                  return row;
                })
              : [el('li', { class: 'muted', text: t('noTerms') })],
          ),
        );
      });
    }
    renderAIControls();
  }
  /** Each matched term opens into where it appears on the profile, with a local tip. */
  function matchedDetails(items) {
    var matrix = U.keywordMatrix(
      LS.keywords.analyze(
        state.profile,
        items.map(function (term) {
          return term.name;
        }),
      ),
    );
    Array.prototype.forEach.call(matrix.children, function (details, i) {
      var term = items[i],
        summary = details.querySelector('summary');
      if (!term || !summary) return;
      var pill = term.required
        ? el('span', { class: 'pill danger', text: t('required') })
        : term.bonus
          ? el('span', { class: 'pill', text: t('bonus') })
          : null;
      if (pill) summary.insertBefore(pill, summary.children[1] || null);
    });
    return matrix;
  }
  function setupAI() {
    var goal = el('input', {
      id: 'career-goal',
      value: state.settings.careerGoal,
      placeholder: t('goalPlaceholder'),
    });
    goal.addEventListener('input', function () {
      state.settings.careerGoal = goal.value;
      save.save({ careerGoal: goal.value });
      invalidateAI();
      renderKeywords();
    });
    $('panel-ai').append(
      U.title('ai', ['AI']),
      el('label', { for: 'career-goal', text: t('careerGoal') }),
      goal,
      U.infoTip('goalInfo'),
      el('div', { id: 'ai-controls', class: 'stack' }),
      el('div', { id: 'ai-analysis', class: 'ai-results' }),
      el('div', { id: 'ai-rewrite', class: 'ai-results' }),
    );
  }
  function configured() {
    var id = state.settings.ai.provider,
      provider = state.providers.find(function (p) {
        return p.id === id;
      });
    return !!(provider && (provider.keyOptional || (state.settings.ai.providers[id] || {}).key));
  }
  function renderAIControls() {
    if (!state.settings) return;
    var ai = $('ai-controls'),
      job = $('job-ai-controls');
    if (!configured()) {
      ai.replaceChildren(
        U.empty(
          'sparkles',
          t('aiWelcome'),
          t('aiWelcomeHint'),
          U.button(t('setupAI'), 'settings', openOptions, 'ai-button'),
        ),
        el('small', { text: t('freeProviders') }),
      );
      job.replaceChildren(
        el('p', { text: t('setupHint') }),
        U.button(t('setupAI'), 'settings', openOptions, 'ai-button'),
      );
      return;
    }
    var buttons = ['analysis', 'rewrite'].map(function (key) {
      var b = U.button(
        t(key === 'analysis' ? 'analyze' : 'rewrite'),
        'sparkles',
        function () {
          runAI(key, false);
        },
        'ai-button',
      );
      b.disabled = !!(state.ai[key] && state.ai[key].loading);
      return b;
    });
    ai.replaceChildren(el('div', { class: 'actions' }, buttons), aiDisclosure(false));
    var jobButton = U.button(
      t('jobRewrite'),
      'sparkles',
      function () {
        runAI('jobRewrite', false);
      },
      'ai-button',
    );
    jobButton.disabled =
      !state.settings.lastJob.trim() || !!(state.ai.jobRewrite && state.ai.jobRewrite.loading);
    job.replaceChildren(jobButton, aiDisclosure(true));
  }
  /** Always visible: what an AI click sends, and to whom. */
  function aiDisclosure(withJob) {
    var p = (state.providers || []).find(function (x) {
      return x.id === state.settings.ai.provider;
    });
    return el('p', { class: 'ai-disclosure' }, [
      LS.iconNode('shield', 14),
      el('span', {
        text: t(withJob ? 'aiSendsJob' : 'aiSends', { provider: p ? p.label : t('provider') }),
      }),
    ]);
  }
  function restoreAI() {
    var keys = ['analysis', 'rewrite'];
    if (state.settings.lastJob.trim()) keys.push('jobRewrite');
    restoringAI = Promise.all(
      keys.map(function (key) {
        return runAI(key, false, true);
      }),
    );
  }
  /** Ask for the chosen provider's address on the first AI click (it is not granted at install). */
  function askProviderAccess() {
    var id = state.settings.ai && state.settings.ai.provider;
    var p = (state.providers || []).find(function (x) {
      return x.id === id;
    });
    if (!p || !p.origin) return Promise.resolve(true);
    return chrome.permissions.request({ origins: [p.origin] }).catch(function () {
      return false;
    });
  }
  async function runAI(key, force, cacheOnly) {
    if (!cacheOnly && !(await askProviderAccess())) {
      U.toast(t('error.permission'), 'error');
      return;
    }
    var token = ((state.ai[key] && state.ai[key].token) || 0) + 1;
    state.ai[key] = { token: token, loading: !cacheOnly };
    renderAIResult(key);
    renderAIControls();
    var profileVersion = state.version;
    var data = {
      profile: state.profile,
      goal: state.settings.careerGoal,
      lang: document.documentElement.lang,
      force: !!force,
      cacheOnly: !!cacheOnly,
    };
    if (key === 'jobRewrite') {
      data.job = state.settings.lastJob;
      data.missing = LS.jobmatch.match(state.profile, data.job).missing.map(function (term) {
        return term.name;
      });
    }
    try {
      await flush();
      var response = await U.request(key === 'analysis' ? 'ls:ai-analyze' : 'ls:ai-rewrite', data);
      if (state.version !== profileVersion || state.ai[key].token !== token) return;
      state.ai[key] = { token: token, response: response.result ? response : null };
    } catch (e) {
      if (state.version !== profileVersion || state.ai[key].token !== token) return;
      state.ai[key] = { token: token, error: cacheOnly && e.code === 'no_key' ? null : e };
    }
    renderAIResult(key);
    renderAIControls();
  }
  function renderAIResult(key) {
    var root = $('ai-' + key);
    if (!root) return;
    root.replaceChildren();
    var entry = state.ai[key];
    if (!entry) return;
    if (entry.loading) {
      root.append(
        el('p', {
          role: 'status',
          text: t('asking', {
            provider:
              (
                state.providers.find(function (p) {
                  return p.id === state.settings.ai.provider;
                }) || {}
              ).label || t('provider'),
          }),
        }),
        U.skeleton(),
      );
      return;
    }
    if (entry.error) {
      root.append(
        el('div', { class: 'notice', role: 'status', text: U.errorText(entry.error) }),
        el('div', { class: 'actions' }, [
          U.button(t('settings'), 'settings', openOptions),
          U.button(t('retry'), 'refresh', function () {
            runAI(key, true);
          }),
        ]),
      );
      return;
    }
    if (!entry.response) return;
    var r = entry.response;
    root.append(
      el('div', { class: 'metadata' }, [
        U.aiMetadata(r),
        ' ',
        U.button(
          t('refresh'),
          'refresh',
          function () {
            runAI(key, true);
          },
          'link',
        ),
      ]),
    );
    if (key !== 'analysis')
      root.append(el('h3', { text: t(key === 'jobRewrite' ? 'jobContext' : 'generalContext') }));
    root.append(key === 'analysis' ? U.analysis(r.result) : U.rewrite(r.result));
  }

  // ---------- Endorsements: maintain both the data and the live row ----------
  async function refreshQuota() {
    state.quota = await U.request('ls:endorse-quota');
    renderEndorse();
    return state.quota;
  }
  async function loadSkillsFromStorage() {
    var stored = await content('ls:get-skills');
    if (
      !state.context ||
      !stored.skills ||
      LS.profile.slugFromUrl(stored.url) !== state.context.slug ||
      state.skills
    )
      return;
    acceptSkills(stored);
  }
  function acceptSkills(data) {
    if (!Array.isArray(data.skills)) return;
    state.skills = data;
    if (state.profile) {
      var before = state.profile.skills.length;
      LS.profile.mergeSkills(
        state.profile,
        data.skills.map(function (skill) {
          return skill.name;
        }),
      );
      if (state.profile.skills.length !== before) {
        state.version++;
        state.score = LS.score.scoreProfile(state.profile);
        invalidateAI();
        restoreAI();
        if (state.job) state.job = LS.jobmatch.match(state.profile, state.settings.lastJob);
        renderOverview();
        renderKeywords();
        renderJob();
      }
    }
    renderEndorse();
  }
  function remainingSkills() {
    return state.skills
      ? state.skills.skills.filter(function (s) {
          return s.hasButton && !s.isEndorsed;
        })
      : [];
  }
  function canEndorse() {
    return (
      state.skills &&
      !state.skills.isOwnProfile &&
      (state.skills.canEndorse !== undefined ? state.skills.canEndorse : remainingSkills().length > 0)
    );
  }
  function summaryText() {
    var skills = state.skills.skills;
    return t('skillsSummary', {
      total: skills.length,
      endorsed: skills.filter(function (s) {
        return s.isEndorsed;
      }).length,
      remaining: remainingSkills().length,
    });
  }
  function renderEndorse() {
    var root = $('panel-endorse');
    root.replaceChildren(U.title('endorse'));
    if (!state.context || !state.context.isSkillsPage) {
      root.append(
        U.empty(
          'users',
          t('endorsements'),
          t('endorseHint'),
          U.button(t('openSkills'), 'external', openSkills, 'primary'),
        ),
      );
      return;
    }
    var q = state.quota;
    if (q) root.append(el('small', { text: t('quota', { n: q.today, cap: q.cap }) }));
    if (!state.skills) root.append(U.skeleton());
    else {
      root.append(el('p', { id: 'skills-summary', class: 'muted', text: summaryText() }));
      if (state.skills.isOwnProfile) root.append(el('div', { class: 'notice', text: t('ownProfile') }));
      else if (!canEndorse() && remainingSkills().length)
        root.append(el('div', { class: 'notice', text: t('notConnection') }));
      var all = U.button(
        state.running || state.single
          ? t('endorsing')
          : !remainingSkills().length
            ? t('allEndorsed')
            : t('endorseAll', { n: Math.min(remainingSkills().length, q ? q.remaining : 0) }),
        'check',
        endorseAll,
        'primary',
      );
      all.disabled =
        !q || !q.remaining || !remainingSkills().length || !canEndorse() || state.running || state.single;
      var scroll = U.button(t('loadAll'), 'arrow-down', async function () {
        scroll.disabled = true;
        try {
          var r = await content('linksuite:scroll-skills');
          if (!r.success) throw { code: 'error' };
        } catch (e) {
          fail(e);
        } finally {
          scroll.disabled = false;
        }
      });
      scroll.disabled = state.running || state.single;
      root.append(el('div', { class: 'actions' }, [all, scroll]));
      if (q && !q.remaining) root.append(el('div', { class: 'notice', text: t('capReached') }));
      root.append(el('div', { id: 'endorse-progress', class: 'stack', 'aria-live': 'polite' }));
      renderProgress();
      if (!state.skills.skills.length) root.append(el('p', { class: 'muted', text: t('noSkills') }));
      if (state.skills.skills.length)
        root.append(
          el('div', { class: 'skill-head' + (canEndorse() ? ' with-actions' : ''), 'aria-hidden': 'true' }, [
            el('span', { class: 'grow', text: t('skillColumn') }),
            el('span', { text: t('endorsementsColumn') }),
          ]),
        );
      root.append(
        el(
          'ul',
          { id: 'skills-list', class: 'list' },
          state.skills.skills.map(function (skill) {
            var row = el(
              'li',
              {
                class: 'skill-item' + (skill.isEndorsed ? ' skill-item--endorsed' : ''),
                'data-skill-id': skill.id,
              },
              [
                el('span', { class: 'skill-name', text: skill.name }),
                el('span', {
                  class: 'skill-count',
                  text: skill.endorsementCount || '0',
                  'aria-label': t('endorsementCount', { n: skill.endorsementCount || 0 }),
                }),
              ],
            );
            if (canEndorse() && skill.hasButton) {
              var b = U.button(
                t(skill.isEndorsed ? 'endorsed' : 'endorseOne'),
                skill.isEndorsed ? 'check' : null,
                function () {
                  endorseSingle(skill.id);
                },
                'small btn-endorse ' + (skill.isEndorsed ? 'btn-endorsed' : 'btn-to-endorse'),
              );
              b.disabled = skill.isEndorsed || state.running || state.single || !q || !q.remaining;
              row.append(b);
            }
            return row;
          }),
        ),
      );
    }
    root.append(
      el('p', { class: 'endorse-note' }, [
        t('responsible'),
        ' ',
        el('a', {
          href: 'https://github.com/Rahgomes/linksuite#use-it-responsibly',
          target: '_blank',
          rel: 'noopener noreferrer',
          text: t('learnMore'),
        }),
      ]),
    );
  }
  function renderProgress() {
    var root = $('endorse-progress');
    if (!root) return;
    root.replaceChildren();
    if (!state.running) return;
    var p = state.progress;
    root.append(
      el('progress', { max: (p && p.total) || 1, value: (p && p.current) || 0, 'aria-label': t('running') }),
      el('small', {
        text: p ? t('progress', { current: p.current, total: p.total, name: p.skillName }) : t('running'),
      }),
      U.button(t('stop'), 'square', async function () {
        try {
          var r = await content('linksuite:abort-endorse');
          if (!r.success) throw { code: 'error' };
        } catch (e) {
          fail(e);
        }
      }),
    );
  }
  function markRowEndorsed(skillId) {
    if (!state.skills) return;
    var skill = state.skills.skills.find(function (s) {
      return String(s.id) === String(skillId);
    });
    if (skill && !skill.isEndorsed) {
      skill.isEndorsed = true;
      skill.endorsementCount = (skill.endorsementCount || 0) + 1;
      if (state.quota) {
        state.quota.today++;
        state.quota.remaining = Math.max(0, state.quota.cap - state.quota.today);
      }
    }
    renderEndorse();
  }

  async function endorseSingle(skillId) {
    if (state.running || state.single || !canEndorse()) return;
    state.single = true;
    renderEndorse();
    try {
      var q = await refreshQuota();
      if (!q.remaining) return;
      var response = await content('linksuite:endorse-skill', { skillId: skillId });
      if (!response.success) throw { code: 'error' };
      markRowEndorsed(skillId);
      await refreshQuota();
    } catch (e) {
      fail(e);
    } finally {
      state.single = false;
      renderEndorse();
    }
  }
  async function endorseAll() {
    if (state.running || state.single || !canEndorse()) return;
    state.single = true;
    renderEndorse();
    try {
      var q = await refreshQuota(),
        n = Math.min(q.remaining, remainingSkills().length);
      if (!n) return;
      if (
        q.confirmBulk &&
        !(await U.confirmSheet(
          t('bulkConfirm', {
            n: n,
            name: state.skills.profileName || state.profile.name || state.context.slug,
          }),
        ))
      )
        return;
      q = await refreshQuota();
      n = Math.min(q.remaining, remainingSkills().length);
      if (!n) return;
      state.running = true;
      state.progress = null;
      renderEndorse();
      var response = await content('linksuite:endorse-all', {
        limit: n,
        delayMin: q.delayMin,
        delayMax: q.delayMax,
      });
      if (!response.success) {
        state.running = false;
        throw { code: 'error' };
      }
    } catch (e) {
      state.running = false;
      fail(e);
    } finally {
      state.single = false;
      renderEndorse();
    }
  }
  chrome.runtime.onMessage.addListener(function (message, sender) {
    if (!state.tab || !sender.tab || sender.tab.id !== state.tab.id || !state.context) return;
    if (sender.url && LS.profile.slugFromUrl(sender.url) !== state.context.slug) return;
    var data = message.data || {};
    if (message.type === 'linksuite:skills-data') acceptSkills(data);
    if (message.type === 'linksuite:skill-endorsed') markRowEndorsed(data.skillId);
    if (message.type === 'linksuite:endorsement-progress') {
      state.running = true;
      state.progress = data;
      renderEndorse();
    }
    if (message.type === 'linksuite:endorsement-complete') {
      state.running = false;
      state.progress = null;
      renderEndorse();
      // A language switch made during the run is applied once the result toast has been seen.
      setTimeout(settleLanguage, 2500);
      U.toast(
        t('finished', { endorsed: data.endorsed || 0, failed: data.failed || 0, skipped: data.skipped || 0 }),
      );
      // The background records the same event asynchronously; read its final counter afterward.
      setTimeout(function () {
        refreshQuota().catch(fail);
      }, 1000);
    }
  });
  document.addEventListener('focusout', function () {
    flush().catch(fail);
  });
  initialize();
})();
