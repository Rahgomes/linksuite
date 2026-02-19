// content/navigation-watcher.js - Detects SPA navigation changes on LinkedIn
var LINKSUITE = window.LINKSUITE || {};

LINKSUITE.NavigationWatcher = {
  _callbacks: [],
  _lastUrl: location.href,
  _observer: null,
  _intervalId: null,

  /**
   * Start watching for navigation changes.
   * LinkedIn is a React SPA - page transitions don't trigger full reloads.
   * We use multiple detection methods for reliability.
   * @param {Function} callback - Called with new URL when navigation is detected
   */
  start(callback) {
    this._callbacks.push(callback);

    // Don't set up watchers more than once
    if (this._observer) return;

    // Method 1: MutationObserver on <head> for title changes
    this._observer = new MutationObserver(() => {
      this._checkUrlChange();
    });
    this._observer.observe(document.head, { childList: true, subtree: true });

    // Method 2: Listen for popstate (back/forward navigation)
    window.addEventListener('popstate', () => {
      setTimeout(() => this._checkUrlChange(), 100);
    });

    // Method 3: Periodic URL check as fallback (every 1s)
    this._intervalId = setInterval(() => {
      this._checkUrlChange();
    }, 1000);

    console.log('[LinkSuite] Navigation watcher started');
  },

  stop() {
    if (this._observer) {
      this._observer.disconnect();
      this._observer = null;
    }
    if (this._intervalId) {
      clearInterval(this._intervalId);
      this._intervalId = null;
    }
    this._callbacks = [];
    console.log('[LinkSuite] Navigation watcher stopped');
  },

  _checkUrlChange() {
    if (location.href !== this._lastUrl) {
      this._lastUrl = location.href;
      this._notify(this._lastUrl);
    }
  },

  _notify(url) {
    this._callbacks.forEach(function (cb) {
      try {
        cb(url);
      } catch (e) {
        console.error('[LinkSuite] Navigation callback error:', e);
      }
    });
  },

  /**
   * Check if a URL is a LinkedIn skills detail page.
   * @param {string} [url] - URL to check. Defaults to current location.
   * @returns {boolean}
   */
  isSkillsPage(url) {
    return LINKSUITE.CONSTANTS.SKILLS_PAGE_REGEX.test(url || location.href);
  },
};

window.LINKSUITE = LINKSUITE;
