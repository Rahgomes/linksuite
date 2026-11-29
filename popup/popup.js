// popup/popup.js - LinkSuite popup logic with i18n, home screen, AI advisor, and settings
(function () {
  // ===== i18n System =====
  var STRINGS = {
    en: {
      home_skills_title: 'Skill Endorser',
      home_skills_desc: 'Endorse a connection’s skills in one click',
      home_coming_soon: 'Coming soon...',
      nav_skills_page: 'Navigate to the <strong>Skills</strong> page of a LinkedIn profile.',
      nav_skills_hint: 'linkedin.com/in/name/details/skills/',
      loading: 'Loading skills...',
      error_default: 'Something went wrong.',
      retry: 'Retry',
      no_skills: 'No skills found. Make sure you are on the skills page.',
      own_profile: 'This is your profile. You cannot endorse your own skills.',
      not_connection: 'You need to be a 1st-degree connection to endorse this profile\'s skills.',
      skills_summary: '{total} skills | {endorsed} endorsed | {remaining} remaining',
      skills_listed: '{total} skills listed',
      endorse_all: 'Endorse All ({count})',
      all_endorsed: 'All Endorsed!',
      endorsed_btn: 'Endorsed',
      endorse_btn: 'Endorse',
      endorsing_progress: 'Endorsing {current} / {total}: {name}',
      stop: 'Stop',
      scroll_down: 'Scroll Down',
      scrolling: 'Scrolling...',
      unknown_profile: 'Unknown Profile',
      prio_ALTA: 'HIGH',
      prio_MEDIA: 'MEDIUM',
      prio_BAIXA: 'LOW',
      // AI Advisor
      ai_advisor: 'AI Advisor',
      ai_loading: 'Analyzing profile with AI...',
      ai_loading_hint: 'This may take a few seconds',
      ai_error_generic: 'Failed to analyze. Please try again.',
      ai_error_no_key: 'Please configure your Groq API key in settings first.',
      ai_error_invalid_key: 'Invalid API key. Check your Groq key in settings.',
      ai_error_rate_limit: 'Rate limit reached. Please wait a minute and try again.',
      ai_error_parse: 'Failed to parse AI response. Please try again.',
      ai_recommended_skills: 'Recommended Skills',
      ai_profile_summary: 'Profile Summary',
      ai_strengths: 'Strengths',
      ai_improvements: 'To Improve',
      ai_observations: 'Observations',
      ai_area: 'Area',
      ai_seniority: 'Seniority',
      ai_focus: 'Focus',
      ai_no_data: 'No data available',
      // Settings
      settings_title: 'Settings',
      settings_api_key: 'Groq API Key',
      settings_get_key: 'Get free key at console.groq.com',
      settings_save: 'Save',
      settings_saved: 'Saved!',
    },
    'pt-BR': {
      home_skills_title: 'Recomendar competências',
      home_skills_desc: 'Recomende as competências de uma conexão com um clique',
      home_coming_soon: 'Em breve...',
      nav_skills_page: 'Navegue para a página de <strong>Competências</strong> de um perfil do LinkedIn.',
      nav_skills_hint: 'linkedin.com/in/nome/details/skills/',
      loading: 'Carregando competências...',
      error_default: 'Algo deu errado.',
      retry: 'Tentar novamente',
      no_skills: 'Nenhuma competência encontrada. Verifique se está na página de competências.',
      own_profile: 'Este é o seu perfil. Você não pode recomendar suas próprias competências.',
      not_connection: 'Você precisa ser uma conexão de 1º grau para recomendar competências deste perfil.',
      skills_summary: '{total} competências | {endorsed} recomendadas | {remaining} pendentes',
      skills_listed: '{total} competências listadas',
      endorse_all: 'Recomendar Todas ({count})',
      all_endorsed: 'Todas Recomendadas!',
      endorsed_btn: 'Recomendada',
      endorse_btn: 'Recomendar',
      endorsing_progress: 'Recomendando {current} / {total}: {name}',
      stop: 'Parar',
      scroll_down: 'Carregar Mais',
      scrolling: 'Carregando...',
      unknown_profile: 'Perfil Desconhecido',
      // AI Advisor
      ai_advisor: 'Consultor IA',
      ai_loading: 'Analisando perfil com IA...',
      ai_loading_hint: 'Isso pode levar alguns segundos',
      ai_error_generic: 'Falha na análise. Tente novamente.',
      ai_error_no_key: 'Configure sua Groq API key nas configurações primeiro.',
      ai_error_invalid_key: 'API key inválida. Verifique sua key do Groq nas configurações.',
      ai_error_rate_limit: 'Limite de requisições atingido. Aguarde um minuto e tente novamente.',
      ai_error_parse: 'Falha ao processar resposta da IA. Tente novamente.',
      ai_recommended_skills: 'Skills Recomendadas',
      ai_profile_summary: 'Resumo do Perfil',
      ai_strengths: 'Pontos Fortes',
      ai_improvements: 'A Melhorar',
      ai_observations: 'Observações',
      ai_area: 'Área',
      ai_seniority: 'Senioridade',
      ai_focus: 'Foco',
      ai_no_data: 'Sem dados disponíveis',
      // Settings
      settings_title: 'Configurações',
      settings_api_key: 'Groq API Key',
      settings_get_key: 'Obter key gratuita em console.groq.com',
      settings_save: 'Salvar',
      settings_saved: 'Salvo!',
    },
  };

  var currentLang = 'en';
  var versionEl = document.getElementById('app-version');
  if (versionEl) versionEl.textContent = 'v' + chrome.runtime.getManifest().version;

  /**
   * Get translated string with interpolation.
   */
  function t(key, params) {
    var str = (STRINGS[currentLang] && STRINGS[currentLang][key]) || STRINGS.en[key] || key;
    if (params) {
      Object.keys(params).forEach(function (k) {
        str = str.replace(new RegExp('\\{' + k + '\\}', 'g'), params[k]);
      });
    }
    return str;
  }

  /**
   * Apply current language to all data-i18n elements.
   */
  function applyLanguage() {
    var elements = document.querySelectorAll('[data-i18n]');
    elements.forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      var translated = t(key);
      if (translated.indexOf('<') !== -1) {
        el.innerHTML = translated;
      } else {
        el.textContent = translated;
      }
    });

    document.querySelectorAll('.lang-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.lang === currentLang);
    });
  }

  /**
   * Set language and persist.
   */
  function setLanguage(lang) {
    currentLang = lang;
    StorageManager.setLanguage(lang);
    applyLanguage();
  }

  /**
   * Load saved language preference.
   */
  function loadLanguage() {
    return StorageManager.getLanguage().then(function (lang) {
      currentLang = lang || 'en';
      applyLanguage();
    });
  }

  // ===== DOM Helpers =====
  function $(id) { return document.getElementById(id); }

  var panels = {
    home: $('home-screen'),
    notSkillsPage: $('not-skills-page'),
    loading: $('loading'),
    error: $('error-panel'),
    skills: $('skills-panel'),
    ai: $('ai-panel'),
    settings: $('settings-panel'),
  };

  // Track previous panel for back navigation
  var previousPanel = 'home';

  /**
   * Show a specific panel, hiding all others.
   */
  function showPanel(name) {
    Object.keys(panels).forEach(function (key) {
      panels[key].classList.add('hidden');
    });
    if (panels[name]) panels[name].classList.remove('hidden');

    // Show back button when not on home
    var backBtn = $('btn-back');
    var settingsBtn = $('btn-settings');
    if (name === 'home') {
      backBtn.classList.add('hidden');
      settingsBtn.classList.remove('hidden');
    } else {
      backBtn.classList.remove('hidden');
      settingsBtn.classList.add('hidden');
    }
  }

  /**
   * Show error panel with a message.
   */
  function showError(msg) {
    showPanel('error');
    $('error-message').textContent = msg;
  }

  // ===== Home Screen =====
  function showHome() {
    previousPanel = 'home';
    showPanel('home');
  }

  /**
   * Navigate to a feature.
   */
  function openFeature(featureName) {
    if (featureName === 'skills-recommender') {
      initSkillsRecommender();
    }
  }

  // ===== Skills Recommender Feature =====
  function initSkillsRecommender() {
    previousPanel = 'skills';
    showPanel('loading');

    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      var tab = tabs[0];

      if (!tab || !tab.url || !/linkedin\.com\/in\//.test(tab.url)) {
        showPanel('notSkillsPage');
        return;
      }

      chrome.tabs.sendMessage(tab.id, { type: 'linksuite:get-page-status' }, function (response) {
        if (chrome.runtime.lastError || !response) {
          showPanel('notSkillsPage');
          return;
        }

        if (!response.isSkillsPage) {
          showPanel('notSkillsPage');
          return;
        }

        chrome.tabs.sendMessage(tab.id, { type: 'linksuite:request-skills' });
        loadSkillsFromStorage();
      });
    });
  }

  /**
   * Load skills from chrome.storage, with retry.
   */
  function loadSkillsFromStorage() {
    StorageManager.getSkillsData().then(function (data) {
      if (!data.skills || data.skills.length === 0) {
        setTimeout(function () {
          StorageManager.getSkillsData().then(function (retryData) {
            if (!retryData.skills || retryData.skills.length === 0) {
              showError(t('no_skills'));
              return;
            }
            renderSkills(retryData);
          });
        }, 2500);
      } else {
        renderSkills(data);
      }
    });
  }

  // Store current skills data for AI advisor
  var currentSkillsData = null;

  /**
   * Render the skills list in the popup.
   */
  function renderSkills(data) {
    previousPanel = 'skills';
    showPanel('skills');

    // Store for AI advisor use
    currentSkillsData = data;

    $('profile-name').textContent = data.profileName || t('unknown_profile');

    var total = data.skills.length;
    var endorsed = data.skills.filter(function (s) { return s.isEndorsed; }).length;
    var withButton = data.skills.filter(function (s) { return s.hasButton; }).length;
    var remaining = data.skills.filter(function (s) { return s.hasButton && !s.isEndorsed; }).length;

    var isOwnProfile = data.isOwnProfile || false;
    var canEndorse = data.canEndorse !== undefined ? data.canEndorse : (withButton > 0);

    // Notice box
    var noticeBox = $('notice-box');
    noticeBox.classList.add('hidden');
    noticeBox.className = 'notice-box hidden';

    if (isOwnProfile) {
      noticeBox.textContent = t('own_profile');
      noticeBox.className = 'notice-box notice-info';
      noticeBox.classList.remove('hidden');
      $('skills-summary').textContent = t('skills_listed', { total: total });
    } else if (!canEndorse && total > 0) {
      noticeBox.textContent = t('not_connection');
      noticeBox.className = 'notice-box';
      noticeBox.classList.remove('hidden');
      $('skills-summary').textContent = t('skills_listed', { total: total });
    } else {
      $('skills-summary').textContent = t('skills_summary', {
        total: total,
        endorsed: endorsed,
        remaining: remaining,
      });
    }

    // Actions bar
    var endorseAllBtn = $('btn-endorse-all');

    if (!canEndorse) {
      endorseAllBtn.classList.add('hidden');
    } else {
      endorseAllBtn.classList.remove('hidden');
      if (remaining > 0) {
        endorseAllBtn.disabled = false;
        endorseAllBtn.textContent = t('endorse_all', { count: remaining });
      } else {
        endorseAllBtn.disabled = true;
        endorseAllBtn.textContent = t('all_endorsed');
      }
    }

    // Render skills list
    var list = $('skills-list');
    list.innerHTML = '';

    data.skills.forEach(function (skill) {
      var li = document.createElement('li');
      li.className = 'skill-item';
      li.dataset.skillId = skill.id;

      var nameSpan = document.createElement('span');
      nameSpan.className = 'skill-name';
      nameSpan.textContent = skill.name;
      nameSpan.title = skill.name;

      var countSpan = document.createElement('span');
      countSpan.className = 'skill-count';
      countSpan.textContent = skill.endorsementCount > 0 ? skill.endorsementCount : '';

      li.appendChild(nameSpan);
      li.appendChild(countSpan);

      if (canEndorse && skill.hasButton) {
        var btn = document.createElement('button');
        btn.dataset.skillId = skill.id;

        if (skill.isEndorsed) {
          btn.className = 'btn-endorse btn-endorsed';
          btn.textContent = t('endorsed_btn');
          btn.disabled = true;
          li.className += ' skill-item--endorsed';
        } else {
          btn.className = 'btn-endorse btn-to-endorse';
          btn.textContent = t('endorse_btn');
          btn.addEventListener('click', function () {
            endorseSingle(skill.id, btn);
          });
        }

        li.appendChild(btn);
      }

      list.appendChild(li);
    });
  }

  /**
   * Endorse a single skill.
   */
  function endorseSingle(skillId, btnElement) {
    btnElement.disabled = true;
    btnElement.textContent = '...';

    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      chrome.tabs.sendMessage(tabs[0].id, {
        type: 'linksuite:endorse-skill',
        data: { skillId: skillId },
      }, function (response) {
        if (response && response.success) {
          btnElement.className = 'btn-endorse btn-endorsed';
          btnElement.textContent = t('endorsed_btn');
          setTimeout(loadSkillsFromStorage, 1000);
        } else {
          btnElement.disabled = false;
          btnElement.textContent = t('endorse_btn');
        }
      });
    });
  }

  /**
   * Endorse all unendorsed skills.
   */
  function endorseAll() {
    $('progress-section').classList.remove('hidden');
    $('btn-endorse-all').disabled = true;

    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      chrome.tabs.sendMessage(tabs[0].id, { type: 'linksuite:endorse-all' });
    });
  }

  // ===== AI Advisor Feature =====

  /**
   * Start AI analysis for the current profile.
   */
  function startAIAnalysis() {
    if (!currentSkillsData || !currentSkillsData.skills || currentSkillsData.skills.length === 0) {
      showAIError(t('ai_error_generic'));
      return;
    }

    previousPanel = 'skills';
    showPanel('ai');
    $('ai-loading').classList.remove('hidden');
    $('ai-results').classList.add('hidden');
    $('ai-error').classList.add('hidden');

    chrome.runtime.sendMessage({
      type: 'linksuite:ai-analyze',
      data: {
        pageUrl: currentSkillsData.pageUrl || '',
        skills: currentSkillsData.skills,
        profileName: currentSkillsData.profileName || '',
        lang: currentLang,
      },
    }, function (response) {
      if (chrome.runtime.lastError) {
        showAIError(t('ai_error_generic'));
        return;
      }

      if (!response || !response.success) {
        var errorKey = 'ai_error_generic';
        if (response && response.error === 'no_key') errorKey = 'ai_error_no_key';
        if (response && response.error === 'invalid_key') errorKey = 'ai_error_invalid_key';
        if (response && response.error === 'rate_limit') errorKey = 'ai_error_rate_limit';
        if (response && response.error === 'parse_error') errorKey = 'ai_error_parse';
        showAIError(t(errorKey));
        return;
      }

      renderAIResults(response.data);
    });
  }

  /**
   * Show AI error state.
   */
  function showAIError(message) {
    $('ai-loading').classList.add('hidden');
    $('ai-results').classList.add('hidden');
    $('ai-error').classList.remove('hidden');
    $('ai-error-message').textContent = message;
  }

  /**
   * Render AI analysis results.
   */
  function renderAIResults(data) {
    $('ai-loading').classList.add('hidden');
    $('ai-error').classList.add('hidden');
    $('ai-results').classList.remove('hidden');

    // Profile Summary
    var summaryDiv = $('ai-profile-summary');
    summaryDiv.innerHTML = '';
    if (data.perfil_resumido) {
      var ps = data.perfil_resumido;
      summaryDiv.innerHTML =
        '<div class="ai-summary-row"><span class="ai-label">' + t('ai_area') + ':</span> ' + escapeHtml(ps.area_principal || t('ai_no_data')) + '</div>' +
        '<div class="ai-summary-row"><span class="ai-label">' + t('ai_seniority') + ':</span> ' + escapeHtml(ps.senioridade_aproximada || t('ai_no_data')) + '</div>' +
        '<div class="ai-summary-row"><span class="ai-label">' + t('ai_focus') + ':</span> ' + escapeHtml(ps.foco_sugerido || t('ai_no_data')) + '</div>';
    }

    // Strengths
    var strengthsList = $('ai-strengths');
    strengthsList.innerHTML = '';
    if (data.analise_geral && data.analise_geral.forcas_atual) {
      data.analise_geral.forcas_atual.forEach(function (item) {
        var li = document.createElement('li');
        li.textContent = item;
        strengthsList.appendChild(li);
      });
    }

    // Improvements
    var improvementsList = $('ai-improvements');
    improvementsList.innerHTML = '';
    if (data.analise_geral && data.analise_geral.pontos_a_melhorar) {
      data.analise_geral.pontos_a_melhorar.forEach(function (item) {
        var li = document.createElement('li');
        li.textContent = item;
        improvementsList.appendChild(li);
      });
    }

    // Recommended Skills
    var skillsContainer = $('ai-skills-list');
    skillsContainer.innerHTML = '';
    if (data.skills_recomendadas && data.skills_recomendadas.length > 0) {
      data.skills_recomendadas.forEach(function (skill) {
        var card = document.createElement('div');
        card.className = 'ai-skill-card';

        var header = document.createElement('div');
        header.className = 'ai-skill-header';

        var name = document.createElement('span');
        name.className = 'ai-skill-name';
        name.textContent = skill.nome_da_skill;

        var badges = document.createElement('span');
        badges.className = 'ai-skill-badges';

        // Priority badge
        var priorityClass = 'priority-low';
        if (skill.prioridade === 'ALTA') priorityClass = 'priority-high';
        else if (skill.prioridade === 'MEDIA') priorityClass = 'priority-medium';

        var priorityBadge = document.createElement('span');
        priorityBadge.className = 'ai-badge ' + priorityClass;
        priorityBadge.textContent = currentLang === 'pt-BR' ? skill.prioridade : t('prio_' + skill.prioridade);

        // Type badge
        var typeBadge = document.createElement('span');
        typeBadge.className = 'ai-badge ai-badge-type';
        typeBadge.textContent = formatType(skill.tipo);

        badges.appendChild(priorityBadge);
        badges.appendChild(typeBadge);

        if (skill.ja_existe_no_perfil) {
          var existsTag = document.createElement('span');
          existsTag.className = 'ai-badge ai-badge-exists';
          existsTag.textContent = currentLang === 'pt-BR' ? 'Já no perfil' : 'Already in profile';
          badges.appendChild(existsTag);
        }

        header.appendChild(name);
        header.appendChild(badges);

        var reason = document.createElement('p');
        reason.className = 'ai-skill-reason';
        reason.textContent = skill.motivo_curto;

        card.appendChild(header);
        card.appendChild(reason);
        skillsContainer.appendChild(card);
      });
    }

    // Observations
    var obsList = $('ai-observations');
    obsList.innerHTML = '';
    if (data.observacoes && data.observacoes.comentarios_sobre_skills_existentes) {
      data.observacoes.comentarios_sobre_skills_existentes.forEach(function (item) {
        var li = document.createElement('li');
        li.textContent = item;
        obsList.appendChild(li);
      });
    }
  }

  /**
   * Format skill type for display badge.
   */
  function formatType(tipo) {
    var typeMap = {
      tecnica: 'Tech',
      ferramenta: 'Tool',
      soft_skill: 'Soft',
      idioma: 'Lang',
      negocio: 'Biz',
      metodologia: 'Method',
      outro: 'Other',
    };
    return typeMap[tipo] || tipo || '';
  }

  /**
   * Escape HTML to prevent XSS from AI-generated content.
   */
  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ===== Settings =====

  /**
   * Show settings panel and load current key.
   */
  function showSettings() {
    showPanel('settings');

    StorageManager.getApiKey().then(function (key) {
      $('input-api-key').value = key || '';
    });

    $('settings-status').classList.add('hidden');
  }

  /**
   * Save settings (API key).
   */
  function saveSettings() {
    var key = $('input-api-key').value.trim();
    StorageManager.setApiKey(key).then(function () {
      var status = $('settings-status');
      status.textContent = t('settings_saved');
      status.classList.remove('hidden');
      setTimeout(function () {
        status.classList.add('hidden');
      }, 2000);
    });
  }

  /**
   * Flip one row to "Endorsed" as soon as the content script confirms it (live progress).
   */
  function markRowEndorsed(skillId) {
    var li = document.querySelector('#skills-list li[data-skill-id="' + CSS.escape(String(skillId)) + '"]');
    if (!li || li.classList.contains('skill-item--endorsed')) return;
    var btn = li.querySelector('button');
    if (btn) {
      btn.className = 'btn-endorse btn-endorsed';
      btn.textContent = t('endorsed_btn');
      btn.disabled = true;
    }
    var count = li.querySelector('.skill-count');
    if (count) count.textContent = (parseInt(count.textContent, 10) || 0) + 1;
    li.classList.add('skill-item--endorsed');
    var rows = document.querySelectorAll('#skills-list li');
    var done = document.querySelectorAll('#skills-list li.skill-item--endorsed').length;
    var open = document.querySelectorAll('#skills-list li:not(.skill-item--endorsed) .btn-to-endorse').length;
    $('skills-summary').textContent = t('skills_summary', { total: rows.length, endorsed: done, remaining: open });
  }

  // ===== Message Listeners =====
  chrome.runtime.onMessage.addListener(function (message) {
    if (message.type === 'linksuite:endorsement-progress') {
      var d = message.data;
      var pct = Math.round((d.current / d.total) * 100);
      $('progress-fill').style.width = pct + '%';
      $('progress-text').textContent = t('endorsing_progress', {
        current: d.current,
        total: d.total,
        name: d.skillName,
      });
    }

    if (message.type === 'linksuite:skill-endorsed') {
      markRowEndorsed(message.data.skillId);
    }

    if (message.type === 'linksuite:endorsement-complete') {
      $('progress-section').classList.add('hidden');
      $('progress-fill').style.width = '0%';
      setTimeout(loadSkillsFromStorage, 1000);
    }

    if (message.type === 'linksuite:skills-data') {
      renderSkills({
        profileName: message.data.profileName,
        skills: message.data.skills,
        isOwnProfile: message.data.isOwnProfile,
        canEndorse: message.data.canEndorse,
      });
    }
  });

  // ===== Event Handlers =====
  $('btn-endorse-all').addEventListener('click', endorseAll);

  $('btn-abort').addEventListener('click', function () {
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      chrome.tabs.sendMessage(tabs[0].id, { type: 'linksuite:abort-endorse' });
    });
    $('progress-section').classList.add('hidden');
    $('progress-fill').style.width = '0%';
  });

  $('btn-scroll').addEventListener('click', function () {
    var btn = $('btn-scroll');
    btn.disabled = true;
    btn.textContent = t('scrolling');

    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      chrome.tabs.sendMessage(tabs[0].id, { type: 'linksuite:scroll-skills' }, function () {
        btn.disabled = false;
        btn.textContent = t('scroll_down');
      });
    });
  });

  $('btn-refresh').addEventListener('click', function () {
    initSkillsRecommender();
  });

  $('btn-retry').addEventListener('click', function () {
    initSkillsRecommender();
  });

  $('btn-back').addEventListener('click', function () {
    if (previousPanel === 'skills' && !panels.skills.classList.contains('hidden')) {
      // We're on skills panel, go to home
      showHome();
    } else if (previousPanel === 'skills') {
      // We came from skills (AI or settings), go back to skills
      showPanel('skills');
    } else {
      showHome();
    }
  });

  // AI Advisor button
  $('btn-ai-advisor').addEventListener('click', function () {
    StorageManager.getApiKey().then(function (key) {
      if (!key) {
        previousPanel = 'skills';
        showSettings();
        return;
      }
      startAIAnalysis();
    });
  });

  // AI retry button
  $('btn-ai-retry').addEventListener('click', function () {
    startAIAnalysis();
  });

  // Settings button (gear icon in header)
  $('btn-settings').addEventListener('click', function () {
    showSettings();
  });

  // Save settings button
  $('btn-save-settings').addEventListener('click', saveSettings);

  // Feature card clicks
  document.querySelectorAll('.feature-card:not(.feature-card--disabled)').forEach(function (card) {
    card.addEventListener('click', function () {
      var feature = card.dataset.feature;
      if (feature) openFeature(feature);
    });
  });

  // Language switcher
  document.querySelectorAll('.lang-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      setLanguage(btn.dataset.lang);
    });
  });

  // ===== Initialize =====
  loadLanguage().then(function () {
    showHome();
  });
})();
