// content/skills-extractor.js - Extracts skills data from LinkedIn DOM
var LINKSUITE = window.LINKSUITE || {};

LINKSUITE.SkillsExtractor = {
  /**
   * Scroll the page to load all lazy-loaded skill cards.
   * LinkedIn uses virtualized/infinite scroll for long lists.
   * @returns {Promise<void>}
   */
  scrollToLoadAll: function () {
    return new Promise(function (resolve) {
      var scrollContainer = document.querySelector('main') || document.documentElement;
      var previousHeight = 0;
      var sameHeightCount = 0;
      var attempts = 0;
      var maxAttempts = 30;

      function doScroll() {
        var currentHeight = scrollContainer.scrollHeight;
        if (currentHeight === previousHeight) {
          sameHeightCount++;
          // Stop after 3 consecutive same-height attempts
          if (sameHeightCount >= 3 || attempts >= maxAttempts) {
            scrollContainer.scrollTo(0, 0);
            window.scrollTo(0, 0);
            setTimeout(resolve, 500);
            return;
          }
        } else {
          sameHeightCount = 0;
        }
        previousHeight = currentHeight;
        scrollContainer.scrollTo(0, currentHeight);
        window.scrollTo(0, document.documentElement.scrollHeight);
        attempts++;
        setTimeout(doScroll, LINKSUITE.CONSTANTS.SCROLL_WAIT);
      }

      doScroll();
    });
  },

  /**
   * Extract all skills with their metadata from the current page.
   * @returns {Promise<{skills: Array, isOwnProfile: boolean, canEndorse: boolean}>}
   */
  extractSkills: function () {
    var self = this;
    var skillCards = LINKSUITE.Selectors.getSkillCards();
    if (!skillCards || skillCards.length === 0) {
      console.warn('[LinkSuite] No skill cards found on page');
      return Promise.resolve({ skills: [], isOwnProfile: false, canEndorse: false });
    }

    var cardArray = Array.isArray(skillCards) ? skillCards : Array.from(skillCards);
    var isOwnProfile = LINKSUITE.Selectors.isOwnProfile();
    var canEndorse = LINKSUITE.Selectors.canEndorse(skillCards);
    var skills = [];
    var seen = {};

    cardArray.forEach(function (card) {
      if (!card) return;

      var name = LINKSUITE.Selectors.getSkillName(card);
      // Section headers and wrappers share the skill componentkey but have no skill name.
      if (!name || name === 'Unknown Skill') return;
      var dedupe = name.toLowerCase();
      if (seen[dedupe]) return;
      seen[dedupe] = true;
      var button = LINKSUITE.Selectors.getEndorseButton(card);
      var endorsementCount = LINKSUITE.Selectors.getEndorsementCount(card);
      var isEndorsed = LINKSUITE.Selectors.isEndorsed(button);

      skills.push({
        id: self._generateId(name),
        name: name,
        endorsementCount: endorsementCount,
        isEndorsed: isEndorsed,
        hasButton: button !== null,
        cardElement: card,
        buttonElement: button,
      });
    });

    console.log('[LinkSuite] Extracted ' + skills.length + ' skills (ownProfile=' + isOwnProfile + ', canEndorse=' + canEndorse + ')');
    return Promise.resolve({ skills: skills, isOwnProfile: isOwnProfile, canEndorse: canEndorse });
  },

  /**
   * Generate a stable ID from a skill name.
   * @param {string} name
   * @returns {string}
   */
  _generateId: function (name) {
    return 'skill-' + name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
  },
};

window.LINKSUITE = LINKSUITE;
