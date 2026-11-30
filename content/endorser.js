// content/endorser.js - Programmatic endorsement with human-like timing
var LINKSUITE = window.LINKSUITE || {};

LINKSUITE.Endorser = {
  _isRunning: false,
  _abortRequested: false,

  /**
   * Endorse a single skill by clicking its button.
   * Uses realistic mouse event simulation.
   * @param {Element} buttonElement - The endorse button to click
   * @returns {Promise<boolean>} true if click was performed
   */
  endorseSingle: function (buttonElement) {
    var self = this;
    return new Promise(function (resolve) {
      if (!buttonElement) { resolve(false); return; }
      if (LINKSUITE.Selectors.isEndorsed(buttonElement)) { resolve(false); return; }

      // Scroll the button into view
      buttonElement.scrollIntoView({ behavior: 'smooth', block: 'center' });

      setTimeout(function () {
        // Simulate realistic mouse event sequence
        buttonElement.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));

        setTimeout(function () {
          buttonElement.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));

          setTimeout(function () {
            buttonElement.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
            buttonElement.click();

            // Wait for LinkedIn to process the click
            setTimeout(function () {
              resolve(true);
            }, 500);
          }, 30);
        }, 50);
      }, 300);
    });
  },

  /**
   * Endorse multiple skills sequentially with random delays.
   * @param {Array} skills - Array of skill objects from SkillsExtractor
   * @param {Function} onProgress - Called with (current, total, skillName)
   * @param {Function} [onEndorsed] - Called with the skill object right after it is endorsed
   * @returns {Promise<{endorsed: number, skipped: number, failed: number}>}
   */
  endorseMultiple: function (skills, onProgress, onEndorsed) {
    var self = this;
    self._isRunning = true;
    self._abortRequested = false;

    var results = { endorsed: 0, skipped: 0, failed: 0 };
    var unendorsed = skills.filter(function (s) {
      return !s.isEndorsed && s.buttonElement;
    });

    function processNext(index) {
      return new Promise(function (resolve) {
        if (self._abortRequested || index >= unendorsed.length) {
          self._isRunning = false;
          resolve(results);
          return;
        }

        var skill = unendorsed[index];
        if (onProgress) onProgress(index + 1, unendorsed.length, skill.name);

        self.endorseSingle(skill.buttonElement).then(function (success) {
          if (success) {
            results.endorsed++;
            if (onEndorsed) onEndorsed(skill);
          } else {
            results.skipped++;
          }

          // Random delay before next endorsement
          if (index < unendorsed.length - 1 && !self._abortRequested) {
            var delay = self._randomDelay();
            setTimeout(function () {
              processNext(index + 1).then(resolve);
            }, delay);
          } else {
            self._isRunning = false;
            resolve(results);
          }
        }).catch(function (e) {
          console.error('[LinkSuite] Failed to endorse "' + skill.name + '":', e);
          results.failed++;

          if (index < unendorsed.length - 1 && !self._abortRequested) {
            var delay = self._randomDelay();
            setTimeout(function () {
              processNext(index + 1).then(resolve);
            }, delay);
          } else {
            self._isRunning = false;
            resolve(results);
          }
        });
      });
    }

    return processNext(0);
  },

  /**
   * Request abort of ongoing endorsement process.
   */
  abort: function () {
    this._abortRequested = true;
  },

  /**
   * Check if an endorsement batch is currently running.
   * @returns {boolean}
   */
  isRunning: function () {
    return this._isRunning;
  },

  /**
   * Generate a random delay between min and max constants.
   * @returns {number} Delay in milliseconds
   */
  _randomDelay: function () {
    var min = Math.max(300, this.delayMin || LINKSUITE.CONSTANTS.ENDORSE_DELAY_MIN);
    var max = Math.max(min, this.delayMax || LINKSUITE.CONSTANTS.ENDORSE_DELAY_MAX);
    return Math.floor(Math.random() * (max - min) + min);
  },
};

window.LINKSUITE = LINKSUITE;
