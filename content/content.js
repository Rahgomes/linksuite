// content/content.js - Main coordinator for LinkedIn content script
(function () {
  var MSG = LINKSUITE.MSG;
  var currentSkills = [];

  /**
   * Initialize or re-initialize when navigating to/from skills page.
   */
  var lastSkillsData = null;

  function initialize() {
    var isSkillsPage = LINKSUITE.NavigationWatcher.isSkillsPage();

    // Notify about page status
    chrome.runtime.sendMessage({
      type: MSG.PAGE_STATUS,
      data: { isSkillsPage: isSkillsPage, url: location.href },
    });

    if (!isSkillsPage) {
      currentSkills = [];
      return;
    }

    console.log('[LinkSuite] Skills page detected, initializing...');

    // Wait for DOM to settle after SPA navigation
    setTimeout(function () {
      refreshSkills();
    }, LINKSUITE.CONSTANTS.NAV_SETTLE_DELAY);
  }

  /**
   * Extract skills from the page and store/broadcast the data.
   */
  function refreshSkills() {
    LINKSUITE.SkillsExtractor.extractSkills().then(function (result) {
      var profileName = LINKSUITE.Selectors.getProfileName();
      var skills = result.skills;
      var isOwnProfile = result.isOwnProfile;
      var canEndorse = result.canEndorse;

      currentSkills = skills;
      LINKSUITE.ProfileReader.addSkills(skills.map(function (s) { return s.name; }));

      // Serialize skills data (strip DOM elements for messaging)
      var skillsData = skills.map(function (s) {
        return {
          id: s.id,
          name: s.name,
          endorsementCount: s.endorsementCount,
          isEndorsed: s.isEndorsed,
          hasButton: s.hasButton,
        };
      });

      // Kept only in this tab's memory; the popup asks for it with ls:get-skills.
      lastSkillsData = {
        profileName: profileName,
        skills: skillsData,
        isOwnProfile: isOwnProfile,
        canEndorse: canEndorse,
        url: location.href,
      };

      // Broadcast via messaging for immediate popup update
      chrome.runtime.sendMessage({
        type: MSG.SKILLS_DATA,
        data: {
          profileName: profileName,
          skills: skillsData,
          isOwnProfile: isOwnProfile,
          canEndorse: canEndorse,
        },
      });

      console.log('[LinkSuite] Skills data updated: ' + skills.length + ' skills for ' + profileName +
                  ' (ownProfile=' + isOwnProfile + ', canEndorse=' + canEndorse + ')');
    }).catch(function (e) {
      console.error('[LinkSuite] Failed to extract skills:', e);
      chrome.runtime.sendMessage({
        type: MSG.SELECTOR_FAILURE,
        data: { error: e.message, url: location.href },
      });
    });
  }

  /**
   * Handle messages from popup and service worker.
   */
  chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
    switch (message.type) {
      case MSG.REQUEST_SKILLS:
        refreshSkills();
        sendResponse({ success: true });
        break;

      case 'ls:get-skills':
        sendResponse(lastSkillsData && lastSkillsData.url === location.href ? lastSkillsData : { skills: null });
        break;

      case MSG.GET_PAGE_STATUS:
        sendResponse({
          isSkillsPage: LINKSUITE.NavigationWatcher.isSkillsPage(),
          url: location.href,
        });
        break;

      case MSG.ENDORSE_SKILL: {
        var skill = currentSkills.find(function (s) {
          return s.id === message.data.skillId;
        });
        if (skill && skill.buttonElement) {
          LINKSUITE.Endorser.endorseSingle(skill.buttonElement).then(function (success) {
            if (success) chrome.runtime.sendMessage({ type: 'ls:endorsed-one', data: { skillId: skill.id } });
            // Re-extract to get updated state
            setTimeout(refreshSkills, 500);
            sendResponse({ success: success });
          });
          return true; // Keep channel open for async response
        }
        sendResponse({ success: false, error: 'Skill not found or no button available' });
        break;
      }

      case MSG.ENDORSE_ALL: {
        var opts = message.data || {};
        var unendorsed = currentSkills.filter(function (s) {
          return !s.isEndorsed && s.buttonElement;
        });
        // Daily cap: the popup sends how many are still allowed today.
        if (typeof opts.limit === 'number') unendorsed = unendorsed.slice(0, Math.max(0, opts.limit));
        LINKSUITE.Endorser.delayMin = opts.delayMin;
        LINKSUITE.Endorser.delayMax = opts.delayMax;

        if (unendorsed.length === 0) {
          sendResponse({ success: true, message: 'All skills already endorsed' });
          break;
        }

        LINKSUITE.Endorser.endorseMultiple(unendorsed, function (current, total, name) {
          chrome.runtime.sendMessage({
            type: MSG.ENDORSEMENT_PROGRESS,
            data: { current: current, total: total, skillName: name },
          });
        }, function (skill) {
          chrome.runtime.sendMessage({ type: MSG.SKILL_ENDORSED, data: { skillId: skill.id } });
        }).then(function (results) {
          results.profileName = LINKSUITE.Selectors.getProfileName();
          chrome.runtime.sendMessage({
            type: MSG.ENDORSEMENT_COMPLETE,
            data: results,
          });
          // Refresh skills to get updated endorsement statuses
          setTimeout(refreshSkills, 1000);
        });

        sendResponse({ success: true, message: 'Endorsement started' });
        break;
      }

      case MSG.ABORT_ENDORSE:
        LINKSUITE.Endorser.abort();
        sendResponse({ success: true });
        break;

      case 'linksuite:scroll-skills':
        LINKSUITE.SkillsExtractor.scrollToLoadAll().then(function () {
          refreshSkills();
          sendResponse({ success: true });
        });
        return true; // async response

      case 'ls:get-context':
        sendResponse({
          url: location.href,
          slug: LINKSUITE.ProfileReader.currentSlug(),
          isSkillsPage: LINKSUITE.NavigationWatcher.isSkillsPage(),
          highlightSupported: LINKSUITE.Highlighter.supported(),
          highlightActive: LINKSUITE.Highlighter.isActive(),
          endorsing: LINKSUITE.Endorser.isRunning(),
        });
        break;

      case 'ls:get-profile':
        LINKSUITE.ProfileReader.read(!!(message.data && message.data.force)).then(sendResponse, function (e) {
          sendResponse({ profile: null, partial: false, error: 'reader_failed: ' + e.message });
        });
        return true;

      case 'ls:highlight':
        sendResponse(LINKSUITE.Highlighter.start((message.data && message.data.keywords) || []));
        break;

      case 'ls:clear-highlight':
        LINKSUITE.Highlighter.stop();
        sendResponse({ ok: true });
        break;

      case MSG.PING:
        sendResponse({ type: MSG.PONG });
        break;
    }
  });

  // Start navigation watcher
  LINKSUITE.NavigationWatcher.start(function (newUrl) {
    console.log('[LinkSuite] Navigation detected:', newUrl);
    LINKSUITE.Highlighter.stop();
    initialize();
  });

  // Initial check
  initialize();

  console.log('[LinkSuite] Content script loaded');
})();
