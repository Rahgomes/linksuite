// content/selectors.js - Resilient multi-tier selector engine for LinkedIn DOM
var LINKSUITE = window.LINKSUITE || {};

LINKSUITE.Selectors = {
  /**
   * Query the DOM using a tiered selector strategy.
   * Tries each strategy in order, returns the first successful result.
   *
   * @param {string} elementName - Logical name (for logging)
   * @param {Array<Function>} strategies - Ordered array of () => Element|NodeList|null
   * @returns {Element|Array<Element>|null}
   */
  query(elementName, strategies) {
    for (var i = 0; i < strategies.length; i++) {
      try {
        var result = strategies[i]();
        if (result && (result instanceof Element || (result.length && result.length > 0))) {
          console.log('[LinkSuite] Found "' + elementName + '" via tier ' + (i + 1));
          return result;
        }
        // Handle arrays (non-NodeList)
        if (Array.isArray(result) && result.length > 0) {
          console.log('[LinkSuite] Found "' + elementName + '" via tier ' + (i + 1));
          return result;
        }
      } catch (e) {
        console.warn('[LinkSuite] Tier ' + (i + 1) + ' for "' + elementName + '" failed:', e.message);
      }
    }
    console.warn('[LinkSuite] All selector strategies failed for "' + elementName + '"');
    return null;
  },

  /**
   * Helper: check if text matches any of the known multilingual labels.
   * @param {string} text - Text to check
   * @param {Array<string>} labels - Array of known translations
   * @returns {boolean}
   */
  _matchesLabel(text, labels) {
    var lower = (text || '').toLowerCase();
    return labels.some(function (label) {
      return lower.indexOf(label.toLowerCase()) !== -1;
    });
  },

  /**
   * Find all skill card/item containers on the skills page.
   * @returns {Array<Element>|null}
   */
  getSkillCards() {
    var self = this;
    return this.query('skill-cards', [
      // Tier 1: Find endorse buttons by data-view-name and navigate to parent skill card (most stable)
      function () {
        var buttons = document.querySelectorAll('button[data-view-name="skill-detail-endorse-button"]');
        if (buttons.length > 0) {
          return Array.from(buttons).map(function (btn) {
            return btn.closest('div[componentkey*="profile.skill"]') || btn.parentElement;
          }).filter(Boolean);
        }
        return null;
      },
      // Tier 2: componentkey attribute matching skill pattern (excludes dividers, container, and nested duplicates)
      function () {
        var cards = document.querySelectorAll('div[componentkey*="profile.skill"]');
        var filtered = Array.from(cards).filter(function (div) {
          var key = div.getAttribute('componentkey') || '';
          if (key.indexOf('-divider') !== -1 || key.indexOf('SkillDetails') !== -1) return false;
          // Exclude nested child divs that share the same componentkey pattern (prevents duplicates on own profile)
          if (div.parentElement && div.parentElement.closest('div[componentkey*="profile.skill"]')) return false;
          return true;
        });
        return filtered.length > 0 ? filtered : null;
      },
      // Tier 3: Find endorse buttons by text content, navigate to parent (excludes nav buttons)
      function () {
        var buttons = document.querySelectorAll('button');
        var endorseButtons = Array.from(buttons).filter(function (btn) {
          if (btn.closest('nav')) return false;
          var text = btn.textContent.trim();
          return self._matchesLabel(text, LINKSUITE.CONSTANTS.LABELS.endorse) ||
                 self._matchesLabel(text, LINKSUITE.CONSTANTS.LABELS.endorsed);
        });
        if (endorseButtons.length > 0) {
          return endorseButtons.map(function (btn) {
            return btn.closest('div[componentkey*="profile.skill"]') ||
                   btn.closest('li') || btn.parentElement.parentElement;
          }).filter(Boolean);
        }
        return null;
      },
      // Tier 4: List items in main section (excluding nav tabs)
      function () {
        var items = document.querySelectorAll('main section ul > li');
        var filtered = Array.from(items).filter(function (li) {
          return !li.closest('nav') && li.textContent.trim().length > 3;
        });
        return filtered.length > 0 ? filtered : null;
      },
      // Tier 5: Class-based fallback
      function () {
        var items = document.querySelectorAll('[class*="scaffold-finite-scroll"] li');
        return items.length > 0 ? Array.from(items) : null;
      },
    ]);
  },

  /**
   * Find the endorse/endorsed button within a skill card.
   * @param {Element} skillCard
   * @returns {Element|null}
   */
  getEndorseButton(skillCard) {
    var self = this;
    return this.query('endorse-button', [
      // Tier 1: data-view-name attribute (most stable - LinkedIn analytics)
      function () {
        return skillCard.querySelector('button[data-view-name="skill-detail-endorse-button"]');
      },
      // Tier 2: Any button whose text matches endorse/endorsed labels
      function () {
        var buttons = skillCard.querySelectorAll('button');
        for (var i = 0; i < buttons.length; i++) {
          var text = buttons[i].textContent.trim();
          if (self._matchesLabel(text, LINKSUITE.CONSTANTS.LABELS.endorse) ||
              self._matchesLabel(text, LINKSUITE.CONSTANTS.LABELS.endorsed)) {
            return buttons[i];
          }
        }
        return null;
      },
      // Tier 2: Button with aria-label containing endorse/endorsed text
      function () {
        var buttons = skillCard.querySelectorAll('button[aria-label]');
        for (var i = 0; i < buttons.length; i++) {
          var label = buttons[i].getAttribute('aria-label') || '';
          if (self._matchesLabel(label, LINKSUITE.CONSTANTS.LABELS.endorse) ||
              self._matchesLabel(label, LINKSUITE.CONSTANTS.LABELS.endorsed)) {
            return buttons[i];
          }
        }
        return null;
      },
      // Tier 3: Button with SVG icon + endorse-related text content
      function () {
        var buttons = skillCard.querySelectorAll('button');
        for (var i = 0; i < buttons.length; i++) {
          var btn = buttons[i];
          var hasSvg = btn.querySelector('svg, [data-test-icon]');
          if (hasSvg) {
            var text = btn.textContent.trim();
            if (self._matchesLabel(text, LINKSUITE.CONSTANTS.LABELS.endorse) ||
                self._matchesLabel(text, LINKSUITE.CONSTANTS.LABELS.endorsed)) {
              return btn;
            }
          }
        }
        return null;
      },
      // Tier 4: Class-based fallback
      function () {
        return skillCard.querySelector('[class*="endorse"], [class*="recommend"]');
      },
    ]);
  },

  /**
   * Extract the skill name text from a skill card.
   * @param {Element} skillCard
   * @returns {string}
   */
  getSkillName(skillCard) {
    var self = this;
    var el = this.query('skill-name', [
      // Tier 1: First <p> tag not inside button or role=list (LinkedIn 2025 DOM uses <p> for skill names)
      function () {
        var paragraphs = skillCard.querySelectorAll('p');
        for (var i = 0; i < paragraphs.length; i++) {
          var text = paragraphs[i].textContent.trim();
          if (text.length >= 2 && text.length <= 80 &&
              !paragraphs[i].closest('button') &&
              !paragraphs[i].closest('[role="list"]') &&
              !paragraphs[i].closest('[role="listitem"]') &&
              !/^\d+$/.test(text)) {
            return paragraphs[i];
          }
        }
        return null;
      },
      // Tier 2: span with aria-hidden="true" (LinkedIn uses these for visible text)
      function () {
        var spans = skillCard.querySelectorAll('span[aria-hidden="true"]');
        for (var i = 0; i < spans.length; i++) {
          var text = spans[i].textContent.trim();
          if (text.length >= 2 && text.length <= 80 && !/^\d+$/.test(text)) {
            if (!spans[i].closest('button')) {
              return spans[i];
            }
          }
        }
        return null;
      },
      // Tier 2: First meaningful non-button text span
      function () {
        var spans = skillCard.querySelectorAll('span');
        for (var i = 0; i < spans.length; i++) {
          var text = spans[i].textContent.trim();
          if (text.length >= 2 && text.length <= 80 && !spans[i].closest('button') && !/^\d+$/.test(text)) {
            return spans[i];
          }
        }
        return null;
      },
      // Tier 3: Any heading element
      function () {
        var heading = skillCard.querySelector('h3, h4, [role="heading"]');
        if (heading && heading.textContent.trim().length > 0) return heading;
        return null;
      },
      // Tier 4: First non-empty line from card's text content (aggressive fallback)
      function () {
        var allText = skillCard.innerText || skillCard.textContent || '';
        var lines = allText.split('\n').map(function (l) { return l.trim(); }).filter(function (l) {
          return l.length >= 2 && l.length <= 80 && !/^\d+$/.test(l);
        });
        // Filter out known button/label texts
        var allLabels = [].concat(
          LINKSUITE.CONSTANTS.LABELS.endorse,
          LINKSUITE.CONSTANTS.LABELS.endorsed,
          LINKSUITE.CONSTANTS.LABELS.skills
        ).map(function (l) { return l.toLowerCase(); });

        for (var i = 0; i < lines.length; i++) {
          var lower = lines[i].toLowerCase();
          var isLabel = allLabels.some(function (lbl) { return lower === lbl; });
          if (!isLabel) {
            var el = document.createElement('span');
            el.textContent = lines[i];
            return el;
          }
        }
        return null;
      },
      // Tier 5: Direct child text nodes (deepest fallback)
      function () {
        var walker = document.createTreeWalker(skillCard, NodeFilter.SHOW_TEXT, null);
        while (walker.nextNode()) {
          var text = walker.currentNode.textContent.trim();
          if (text.length >= 2 && text.length <= 80 && !/^\d+$/.test(text)) {
            var parent = walker.currentNode.parentElement;
            if (parent && !parent.closest('button')) {
              return parent;
            }
          }
        }
        return null;
      },
    ]);

    if (!el) {
      console.warn('[LinkSuite] Failed to find skill name. Card text:', (skillCard.innerText || '').substring(0, 200));
    }

    return el ? el.textContent.trim() : 'Unknown Skill';
  },

  /**
   * Extract endorsement count from a skill card.
   * @param {Element} skillCard
   * @returns {number}
   */
  getEndorsementCount(skillCard) {
    var el = this.query('endorsement-count', [
      // Tier 1: Text matching "N endorsement(s)" or "N recomendaç(ão/ões)"
      function () {
        var spans = skillCard.querySelectorAll('span');
        for (var i = 0; i < spans.length; i++) {
          var text = spans[i].textContent.trim();
          if (/^\d+\s*(endorsement|recomenda)/i.test(text)) {
            return spans[i];
          }
        }
        return null;
      },
      // Tier 2: Small standalone number
      function () {
        var spans = skillCard.querySelectorAll('span, p');
        for (var i = 0; i < spans.length; i++) {
          var text = spans[i].textContent.trim();
          if (/^\d{1,4}$/.test(text)) {
            return spans[i];
          }
        }
        return null;
      },
    ]);
    if (el) {
      var match = el.textContent.trim().match(/\d+/);
      return match ? parseInt(match[0], 10) : 0;
    }
    return 0;
  },

  /**
   * Determine if a skill is already endorsed based on button state.
   * @param {Element} endorseButton
   * @returns {boolean}
   */
  isEndorsed(endorseButton) {
    if (!endorseButton) return false;

    // Check aria-pressed attribute
    if (endorseButton.getAttribute('aria-pressed') === 'true') return true;

    // Check aria-label for "endorsed" variants
    var label = (endorseButton.getAttribute('aria-label') || '').toLowerCase();
    if (LINKSUITE.CONSTANTS.LABELS.endorsed.some(function (l) { return label.indexOf(l.toLowerCase()) !== -1; })) {
      return true;
    }

    // Check button text content
    var text = endorseButton.textContent.trim().toLowerCase();
    if (LINKSUITE.CONSTANTS.LABELS.endorsed.some(function (l) { return text.indexOf(l.toLowerCase()) !== -1; })) {
      return true;
    }

    // Check for active/selected state classes
    var classes = endorseButton.className || '';
    if (/active|selected|pressed|checked|filled/i.test(classes)) {
      return true;
    }

    return false;
  },

  /**
   * Determine if the current page is the user's own profile.
   * @returns {boolean}
   */
  isOwnProfile() {
    // Strategy 1: Check for "Edit profile" / "Editar perfil" buttons (only on own profile)
    var buttons = document.querySelectorAll('button[aria-label], a[aria-label]');
    for (var i = 0; i < buttons.length; i++) {
      var label = (buttons[i].getAttribute('aria-label') || '').toLowerCase();
      if ((label.indexOf('edit') !== -1 && label.indexOf('profile') !== -1) ||
          (label.indexOf('editar') !== -1 && label.indexOf('perfil') !== -1)) {
        return true;
      }
    }

    // Strategy 2: Check for "Add profile section" / "Adicionar seção ao perfil"
    var allButtons = document.querySelectorAll('button');
    for (var j = 0; j < allButtons.length; j++) {
      var text = allButtons[j].textContent.trim().toLowerCase();
      if (text.indexOf('add profile section') !== -1 ||
          text.indexOf('adicionar seção') !== -1 ||
          text.indexOf('open to') !== -1 ||
          text.indexOf('disponível para') !== -1) {
        return true;
      }
    }

    // Strategy 3: Check URL vs nav "Me" link
    var meLink = document.querySelector('a[href*="/in/"][data-control-name*="identity"]');
    if (meLink) {
      var meHref = meLink.getAttribute('href') || '';
      var currentPath = location.pathname;
      // Extract username from both
      var meMatch = meHref.match(/\/in\/([^/]+)/);
      var currentMatch = currentPath.match(/\/in\/([^/]+)/);
      if (meMatch && currentMatch && meMatch[1] === currentMatch[1]) {
        return true;
      }
    }

    return false;
  },

  /**
   * Check if endorsement buttons exist on the page.
   * If no skill card has an endorse button, the user cannot endorse (own profile or not a connection).
   * @param {Array<Element>} skillCards
   * @returns {boolean}
   */
  canEndorse(skillCards) {
    if (!skillCards || skillCards.length === 0) return false;
    var self = this;
    var cards = Array.isArray(skillCards) ? skillCards : Array.from(skillCards);
    return cards.some(function (card) {
      return self.getEndorseButton(card) !== null;
    });
  },

  /**
   * Get the profile owner's name from the page.
   * @returns {string}
   */
  getProfileName() {
    var el = this.query('profile-name', [
      // Tier 1: h1 inside main content area
      function () {
        var h1 = document.querySelector('main h1');
        if (h1 && h1.textContent.trim().length > 0) return h1;
        return null;
      },
      // Tier 2: Link containing profile URL with heading
      function () {
        var link = document.querySelector('a[href*="/in/"] h1');
        if (link) return link;
        var h1Inside = document.querySelector('h1 a[href*="/in/"]');
        if (h1Inside) return h1Inside;
        return null;
      },
      // Tier 3: Parse from page title ("Skills | Name | LinkedIn")
      function () {
        var title = document.title;
        var parts = title.split('|').map(function (p) { return p.trim(); });
        if (parts.length >= 2) {
          var el = document.createElement('span');
          el.textContent = parts[parts.length - 2] || parts[0];
          return el;
        }
        return null;
      },
    ]);
    return el ? el.textContent.trim() : 'Unknown Profile';
  },
};

window.LINKSUITE = LINKSUITE;
