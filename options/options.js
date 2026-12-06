// options/options.js - Autosaved preferences, provider discovery and local data tools.
(function () {
  'use strict';
  var LS = window.LinkSuite,
    U = LS.ui,
    el = U.el,
    t = LS.i18n.t;
  var $ = function (id) {
    return document.getElementById(id);
  };
  var settings,
    providers = [],
    providerVersion = 0,
    operationVersion = 0,
    originVersion = 0,
    pendingOrigin = null,
    permittedUrl = '',
    save;
  function fail(e) {
    U.toast(U.errorText(e), 'error');
  }
  function section(key, number, children, kinds) {
    return el('section', { class: 'card' }, [
      el(
        'div',
        { class: 'section-heading' },
        [
          el('span', { class: 'step', text: String(number).padStart(2, '0') }),
          el('h2', { text: t(key) }),
        ].concat((kinds || []).map(U.badge)),
      ),
      el('div', { class: 'stack' }, children),
    ]);
  }
  function field(key, node) {
    return el('div', { class: 'field' }, [el('label', { for: node.id, text: t(key) }), node]);
  }
  function select(id, items, value) {
    return el(
      'select',
      { id: id, value: value },
      items.map(function (item) {
        return el('option', { value: item[0], text: item[1] });
      }),
    );
  }
  function provider() {
    return providers.find(function (p) {
      return p.id === settings.ai.provider;
    });
  }
  function cfg() {
    return {
      key: $('api-key').value.trim(),
      model: $('other-model').value.trim() || $('model').value,
      baseUrl: $('base-url').value.trim(),
    };
  }
  function providerPatch(id, config) {
    var patch = { ai: { providers: {} } };
    patch.ai.providers[id] = config;
    return patch;
  }
  function saveProvider() {
    var p = provider();
    if (!p) return;
    var config = cfg();
    // A custom URL is only persisted after a click grants its prepared origin.
    if (p.custom && config.baseUrl !== permittedUrl) delete config.baseUrl;
    settings = LS.settings.merge(settings, providerPatch(p.id, config));
    save.save(providerPatch(p.id, config));
  }
  function modelsOptions(models, chosen) {
    $('model').replaceChildren(el('option', { value: '', text: t('otherModel') }));
    models.forEach(function (m) {
      $('model').append(el('option', { value: m, text: m }));
    });
    $('model').value = models.includes(chosen) ? chosen : '';
    $('other-model').value = models.includes(chosen) ? '' : chosen;
  }
  function renderProvider() {
    providerVersion++;
    operationVersion++;
    originVersion++;
    pendingOrigin = null;
    var p = provider(),
      config = p ? settings.ai.providers[p.id] || {} : {};
    $('provider-fields').hidden = !p;
    $('api-key').value = config.key || '';
    $('api-key').type = 'password';
    updateKeyToggle();
    $('api-key').placeholder = (p && p.keyPrefix) || '';
    $('base-url').value = config.baseUrl || '';
    permittedUrl = config.baseUrl || '';
    $('custom-fields').hidden = !p || !p.custom;
    $('free-tier').hidden = !p || !p.freeTier;
    var keyLink = $('get-key');
    keyLink.hidden = !p || !p.keyUrl;
    keyLink.removeAttribute('href');
    if (p && p.keyUrl && /^https:\/\//.test(p.keyUrl)) keyLink.href = p.keyUrl;
    modelsOptions(config.model ? [config.model] : [], config.model || '');
    $('connection-status').textContent = '';
    $('endpoint-status').textContent = '';
    $('authorize').disabled = true;
    $('load-models').disabled = false;
    $('test-connection').disabled = false;
    if (p && p.custom) prepareOrigin();
  }
  function updateKeyToggle() {
    var visible = $('api-key').type === 'text';
    $('toggle-key').replaceChildren(LS.iconNode(visible ? 'eye-off' : 'eye', 18));
    $('toggle-key').setAttribute('aria-label', t(visible ? 'hideKey' : 'showKey'));
  }
  async function prepareOrigin() {
    var p = provider();
    if (!p || !p.custom) return;
    var version = ++originVersion,
      id = p.id,
      config = cfg();
    pendingOrigin = null;
    $('authorize').disabled = true;
    $('load-models').disabled = true;
    $('test-connection').disabled = true;
    $('endpoint-status').textContent = t('permissionPending');
    if (!config.baseUrl) return;
    try {
      var result = await U.request('ls:ai-origin', { provider: id, cfg: config });
      var allowed = await chrome.permissions.contains({ origins: [result.origin] });
      if (version !== originVersion || !provider() || provider().id !== id) return;
      pendingOrigin = result.origin;
      $('authorize').disabled = false;
      if (allowed) {
        permittedUrl = config.baseUrl;
        saveProvider();
        $('endpoint-status').textContent = t('saved');
        $('authorize').disabled = true;
        $('load-models').disabled = false;
        $('test-connection').disabled = false;
      }
    } catch (e) {
      if (version === originVersion) $('endpoint-status').textContent = U.errorText(e);
    }
  }
  async function authorize() {
    // request() is called directly in this click, before any await, for Firefox.
    if (!pendingOrigin) return;
    var origin = pendingOrigin,
      version = originVersion,
      url = $('base-url').value.trim();
    try {
      var granted = await chrome.permissions.request({ origins: [origin] });
      if (version !== originVersion) return;
      if (!granted) {
        $('endpoint-status').textContent = t('denied');
        return;
      }
      permittedUrl = url;
      saveProvider();
      await save.flush();
      $('endpoint-status').textContent = t('saved');
      $('authorize').disabled = true;
      $('load-models').disabled = false;
      $('test-connection').disabled = false;
    } catch (e) {
      fail(e);
    }
  }
  /** After a successful test: go back to the LinkedIn tab and close Settings. */
  function backButton() {
    return U.button(
      t('backToLinkedIn'),
      'check',
      async function () {
        try {
          await save.flush();
          var tabs = await chrome.tabs.query({ url: 'https://www.linkedin.com/*' });
          var here = await chrome.tabs.getCurrent();
          if (tabs.length) {
            tabs.sort(function (a, b) {
              return (b.lastAccessed || 0) - (a.lastAccessed || 0);
            });
            await chrome.tabs.update(tabs[0].id, { active: true });
            if (tabs[0].windowId)
              await chrome.windows.update(tabs[0].windowId, { focused: true }).catch(function () {});
          } else await chrome.tabs.create({ url: 'https://www.linkedin.com/in/me/' });
          if (here) await chrome.tabs.remove(here.id);
        } catch (e) {
          fail(e);
        }
      },
      'primary small',
    );
  }
  async function providerOperation(kind) {
    var p = provider();
    if (!p) return;
    // Built-in providers are optional hosts: ask for this one only, inside the click (Firefox needs that).
    if (!p.custom && p.origin) {
      var allowed = await chrome.permissions.request({ origins: [p.origin] }).catch(function () {
        return false;
      });
      if (!allowed) {
        $('connection-status').textContent = t('error.permission');
        return;
      }
    }
    var version = providerVersion,
      operation = ++operationVersion,
      config = cfg(),
      signature = JSON.stringify(config);
    $('load-models').disabled = true;
    $('test-connection').disabled = true;
    $('connection-status').textContent = t('asking', { provider: p.label });
    try {
      saveProvider();
      await save.flush();
      var result = await U.request(kind === 'models' ? 'ls:ai-models' : 'ls:ai-test', {
        provider: p.id,
        cfg: config,
      });
      if (
        version !== providerVersion ||
        operation !== operationVersion ||
        signature !== JSON.stringify(cfg())
      )
        return;
      if (kind === 'models') {
        var chosen = result.models.includes(config.model)
          ? config.model
          : result.suggested || config.model || '';
        modelsOptions(result.models, chosen);
        saveProvider();
        $('connection-status').textContent = t('saved');
      } else {
        $('connection-status').textContent = t('testSuccess', result);
        $('connection-status').append(' ', backButton());
      }
    } catch (e) {
      if (version === providerVersion && operation === operationVersion)
        $('connection-status').textContent = U.errorText(e);
    } finally {
      if (version === providerVersion && operation === operationVersion) {
        var blocked = p.custom && $('base-url').value.trim() !== permittedUrl;
        $('load-models').disabled = blocked;
        $('test-connection').disabled = blocked;
      }
    }
  }
  function buildProvider() {
    var chooser = select(
      'provider',
      [['', t('none')]].concat(
        providers.map(function (p) {
          return [p.id, p.label + (p.freeTier ? ' · ' + t('freeTier') : '')];
        }),
      ),
      settings.ai.provider,
    );
    chooser.addEventListener('change', async function () {
      var next = chooser.value;
      chooser.disabled = true;
      try {
        saveProvider();
        await save.flush();
        settings.ai.provider = next;
        save.save({ ai: { provider: next } });
        renderProvider();
      } catch (e) {
        chooser.value = settings.ai.provider;
        fail(e);
      } finally {
        chooser.disabled = false;
      }
    });
    var key = el('input', { id: 'api-key', type: 'password', autocomplete: 'off', spellcheck: 'false' });
    key.addEventListener('input', saveProvider);
    var toggle = U.button(
      '',
      'eye',
      function () {
        key.type = key.type === 'password' ? 'text' : 'password';
        updateKeyToggle();
      },
      'icon-button',
    );
    toggle.id = 'toggle-key';
    var base = el('input', {
      id: 'base-url',
      type: 'url',
      placeholder: 'http://localhost:11434/v1',
      autocomplete: 'off',
    });
    var originTimer;
    base.addEventListener('input', function () {
      originVersion++;
      operationVersion++;
      pendingOrigin = null;
      $('authorize').disabled = true;
      $('load-models').disabled = true;
      $('test-connection').disabled = true;
      $('endpoint-status').textContent = t('permissionPending');
      clearTimeout(originTimer);
      originTimer = setTimeout(prepareOrigin, 350);
    });
    var allow = U.button(t('authorize'), 'lock', authorize);
    allow.id = 'authorize';
    var model = select('model', [], '');
    model.addEventListener('change', function () {
      $('other-model').value = '';
      saveProvider();
    });
    var other = el('input', { id: 'other-model', autocomplete: 'off' });
    other.addEventListener('input', function () {
      if (other.value.trim()) model.value = '';
      saveProvider();
    });
    var load = U.button(t('loadModels'), 'refresh', function () {
      providerOperation('models');
    });
    load.id = 'load-models';
    var test = U.button(
      t('test'),
      'play',
      function () {
        providerOperation('test');
      },
      'ai-button',
    );
    test.id = 'test-connection';
    return section(
      'provider',
      1,
      [
        el('div', { class: 'field' }, [
          el('div', { class: 'row' }, [
            el('label', { for: chooser.id, text: t('provider') }),
            el('span', { id: 'free-tier', class: 'pill', text: t('freeTier') }),
          ]),
          chooser,
          U.infoTip('providerInfo'),
        ]),
        el('div', { id: 'provider-fields', class: 'stack' }, [
          el('div', { class: 'field' }, [
            el('label', { for: 'api-key', text: t('apiKey') }),
            el('div', { class: 'key-row' }, [key, toggle]),
            el('a', { id: 'get-key', target: '_blank', rel: 'noopener noreferrer', text: t('getKey') }),
          ]),
          el('div', { id: 'custom-fields', class: 'stack' }, [
            field('baseUrl', base),
            el('small', { text: t('endpointHint') }),
            allow,
            el('p', { id: 'endpoint-status', class: 'status', role: 'status' }),
          ]),
          el('div', { class: 'form-grid' }, [field('model', model), field('otherModel', other)]),
          U.infoTip('modelInfo'),
          el('div', { class: 'actions' }, [load, test]),
          el('p', { id: 'connection-status', class: 'status', role: 'status' }),
        ]),
        el('p', { class: 'notice', text: t('keyPrivacy') }),
      ],
      ['AI'],
    );
  }
  function buildEndorse() {
    var fields = ['dailyCap', 'delayMin', 'delayMax'].map(function (key) {
      var input = el('input', {
        id: key,
        type: 'number',
        min: key === 'dailyCap' ? '1' : '300',
        max: key === 'dailyCap' ? '200' : null,
        step: '1',
        value: settings.endorse[key],
      });
      input.addEventListener('input', saveEndorse);
      var node = field(key, input);
      if (key === 'dailyCap') node.classList.add('wide');
      return node;
    });
    var checkbox = el('input', {
      id: 'confirm-bulk',
      type: 'checkbox',
      checked: settings.endorse.confirmBulk,
    });
    checkbox.addEventListener('change', saveEndorse);
    return section(
      'endorsements',
      4,
      [
        el('div', { class: 'notice stack pace-note' }, [
          el('strong', { text: t('paceTitle') }),
          el('p', { text: t('paceText') }),
          U.button(t('paceApply'), 'check', applyRecommendedPace, 'small'),
        ]),
        el('div', { class: 'form-grid' }, fields),
        el('p', { id: 'endorse-validation', class: 'status danger', role: 'status' }),
        el('label', { for: 'confirm-bulk', class: 'check-label' }, [checkbox, t('confirmBulk')]),
        el('small', { id: 'today' }),
        el('div', { class: 'row' }, [
          el('h3', { class: 'grow', text: t('history') }),
          U.button(t('clearHistory'), 'trash', clearHistory, 'small'),
        ]),
        el('ul', { id: 'history', class: 'list' }),
      ],
      ['LOCAL'],
    );
  }
  // No published LinkedIn limit exists; these values keep the pace close to a person clicking by hand.
  var RECOMMENDED_PACE = { dailyCap: 40, delayMin: 2000, delayMax: 5000 };
  function applyRecommendedPace() {
    Object.keys(RECOMMENDED_PACE).forEach(function (key) {
      $(key).value = RECOMMENDED_PACE[key];
    });
    saveEndorse();
    U.toast(t('saved'));
  }
  async function clearHistory() {
    if (!(await U.confirmSheet(t('clearHistoryConfirm')))) return;
    try {
      // The daily counter stays: clearing the list must not reset today's limit.
      await chrome.storage.local.set({ endorsementHistory: [] });
      await refreshHistory();
    } catch (e) {
      fail(e);
    }
  }
  function saveEndorse() {
    var cap = Number($('dailyCap').value),
      min = Number($('delayMin').value),
      max = Number($('delayMax').value);
    var valid =
      Number.isInteger(cap) &&
      cap >= 1 &&
      cap <= 200 &&
      Number.isInteger(min) &&
      min >= 300 &&
      Number.isInteger(max) &&
      max >= min;
    $('endorse-validation').textContent = valid ? '' : t('invalidEndorse');
    ['dailyCap', 'delayMin', 'delayMax'].forEach(function (id) {
      $(id).setAttribute('aria-invalid', String(!valid));
      $(id).setAttribute('aria-describedby', 'endorse-validation');
    });
    if (!valid) return;
    var patch = {
      endorse: { dailyCap: cap, delayMin: min, delayMax: max, confirmBulk: $('confirm-bulk').checked },
    };
    settings = LS.settings.merge(settings, patch);
    save.save(patch);
  }
  async function refreshHistory() {
    var results = await Promise.all([
      LS.settings.endorsedToday(),
      chrome.storage.local.get('endorsementHistory'),
    ]);
    $('today').textContent = t('today', { n: results[0] });
    var history = (results[1].endorsementHistory || []).slice(-10).reverse();
    $('history').replaceChildren.apply(
      $('history'),
      history.length
        ? history.map(function (item) {
            var name = (item.results && item.results.profileName) || item.url || t('openProfile');
            var link = /^https:\/\/www\.linkedin\.com\/in\//.test(item.url || '')
              ? el('a', { href: item.url, target: '_blank', rel: 'noopener noreferrer', text: name })
              : el('span', { text: name });
            return el('li', { class: 'history-row' }, [
              el('time', { text: U.formatDate(item.timestamp) }),
              link,
              el('span', { class: 'pill', text: (item.results && item.results.endorsed) || 0 }),
            ]);
          })
        : [el('li', { class: 'muted', text: t('historyEmpty') })],
    );
  }
  function buildAppearance() {
    var themes = el(
      'div',
      { class: 'segmented', role: 'group', 'aria-label': t('theme') },
      ['system', 'light', 'dark'].map(function (theme, i) {
        var button = U.button(t(theme), ['monitor', 'sun', 'moon'][i], function () {
          settings.theme = theme;
          U.applyTheme(theme);
          save.save({ theme: theme });
          themes.querySelectorAll('button').forEach(function (b) {
            b.setAttribute('aria-pressed', String(b === button));
          });
        });
        button.setAttribute('aria-pressed', String(theme === settings.theme));
        return button;
      }),
    );
    var language = select(
      'language',
      [
        ['auto', t('auto')],
        ['en', 'English'],
        ['pt-BR', 'Português (Brasil)'],
      ],
      settings.lang,
    );
    language.addEventListener('change', async function () {
      try {
        save.save({ lang: language.value });
        await save.flush();
        location.reload();
      } catch (e) {
        fail(e);
      }
    });
    return section('appearance', 5, [themes, field('language', language)]);
  }
  function buildData() {
    return section('data', 6, [
      el('div', { class: 'actions' }, [
        U.button(t('clearCache'), 'trash', async function () {
          try {
            await U.request('ls:ai-clear-cache');
            U.toast(t('cacheCleared'));
          } catch (e) {
            fail(e);
          }
        }),
        U.button(t('reset'), 'refresh', async function () {
          if (!(await U.confirmSheet(t('resetConfirm')))) return;
          try {
            await save.flush();
            await chrome.storage.local.set({ ls_settings: LS.settings.defaults() });
            location.reload();
          } catch (e) {
            fail(e);
          }
        }),
        U.button(t('exportSettings'), 'download', async function () {
          try {
            await save.flush();
            var exported = await LS.settings.load();
            Object.keys(exported.ai.providers).forEach(function (id) {
              delete exported.ai.providers[id].key;
            });
            U.download(JSON.stringify(exported, null, 2), 'linksuite-settings.json', 'application/json');
          } catch (e) {
            fail(e);
          }
        }),
      ]),
    ]);
  }
  async function initialize() {
    try {
      settings = await LS.settings.load();
      LS.i18n.setLanguage(LS.settings.resolveLang(settings, navigator.language));
      document.documentElement.lang = LS.settings.resolveLang(settings, navigator.language);
      U.applyTheme(settings.theme);
      LS.i18n.apply(document);
      document.title = 'LinkSuite · ' + t('settings');
      save = U.saver(function () {
        U.toast(t('saved'));
      });
      $('brand').prepend(LS.iconNode('logo', 32));
      providers = (await U.request('ls:ai-providers')).providers;
      var goal = el('textarea', {
        id: 'career-goal',
        rows: '3',
        value: settings.careerGoal,
        placeholder: t('goalPlaceholder'),
      });
      goal.addEventListener('input', function () {
        settings.careerGoal = goal.value;
        save.save({ careerGoal: goal.value });
      });
      $('options').append(
        buildProvider(),
        section('withoutAI', 2, [
          el(
            'div',
            { class: 'feature-comparison', role: 'table', 'aria-label': t('withoutAI') },
            ['LOCAL', 'AI'].map(function (kind) {
              return el('div', { role: 'row' }, [
                el('div', { role: 'columnheader' }, U.badge(kind)),
                el('p', { role: 'cell', text: t(kind === 'LOCAL' ? 'localFeatures' : 'aiFeatures') }),
              ]);
            }),
          ),
        ]),
        section('careerGoal', 3, [field('careerGoal', goal), U.infoTip('goalInfo')]),
        buildEndorse(),
        buildAppearance(),
        buildData(),
      );
      $('provider').value = settings.ai.provider;
      $('language').value = settings.lang;
      renderProvider();
      await refreshHistory();
      $('footer').append(
        el('span', { text: 'LinkSuite ' + chrome.runtime.getManifest().version }),
        el('a', {
          href: 'https://github.com/Rahgomes/linksuite',
          target: '_blank',
          rel: 'noopener noreferrer',
          text: 'GitHub',
        }),
        el('a', {
          href: 'https://github.com/Rahgomes/linksuite/blob/main/PRIVACY.md',
          target: '_blank',
          rel: 'noopener noreferrer',
          text: t('privacy'),
        }),
        el('a', {
          href: U.feedbackUrl('idea'),
          target: '_blank',
          rel: 'noopener noreferrer',
          text: t('suggestImprovement'),
        }),
        el('a', {
          href: U.feedbackUrl('bug'),
          target: '_blank',
          rel: 'noopener noreferrer',
          text: t('reportProblem'),
        }),
        el('a', {
          href: 'https://github.com/Rahgomes/linksuite#contributing',
          target: '_blank',
          rel: 'noopener noreferrer',
          text: t('contribute'),
        }),
      );
      document.addEventListener('focusout', function () {
        save.flush().catch(fail);
      });
      U.followAppearance({ lang: settings.lang, theme: settings.theme });
      chrome.storage.onChanged.addListener(function (changes, area) {
        if (area === 'local' && (changes.endorsementHistory || changes.ls_endorse_days))
          refreshHistory().catch(fail);
      });
    } catch (e) {
      $('options').replaceChildren(
        U.empty(
          'circle-alert',
          t('errorTitle'),
          U.errorText(e),
          U.button(t('retry'), 'refresh', function () {
            location.reload();
          }),
        ),
      );
    }
  }
  initialize();
})();
