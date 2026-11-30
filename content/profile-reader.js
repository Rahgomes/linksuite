// content/profile-reader.js - Reads the open profile: the same API request the profile page makes,
// with a fallback to what the page shows. Runs only when the popup asks.
var LINKSUITE = window.LINKSUITE || {};

LINKSUITE.ProfileReader = (function () {
  var lib = window.LinkSuite.profile;
  var CACHE_MS = 10 * 60 * 1000;
  var cache = {}; // slug -> profile
  var extraSkills = {}; // slug -> names read on the Skills page

  // Firefox content scripts must use the page's fetch to send the session like the page does.
  var pageFetch = (typeof content === 'object' && content && typeof content.fetch === 'function')
    ? content.fetch.bind(content) : window.fetch.bind(window);

  function csrfToken() {
    var m = document.cookie.match(/(?:^|;\s*)JSESSIONID="?([^";]+)"?/);
    return m ? m[1] : '';
  }

  function currentSlug() {
    return lib.slugFromUrl(location.href);
  }

  async function fromApi(slug) {
    var token = csrfToken();
    if (!token) return { error: 'no_session' };
    var last = 'api_failed';
    for (var i = 0; i < lib.DECORATIONS.length; i++) {
      var res;
      try {
        res = await pageFetch(lib.profileApiUrl(slug, lib.DECORATIONS[i]), {
          credentials: 'include',
          headers: {
            'accept': 'application/vnd.linkedin.normalized+json+2.1',
            'csrf-token': token,
            'x-restli-protocol-version': '2.0.0',
          },
        });
      } catch (e) {
        return { error: 'network' };
      }
      if (res.status === 401 || res.status === 403) return { error: 'no_session' };
      if (res.status === 429) return { error: 'rate_limited' };
      if (!res.ok) { last = 'api_' + res.status; continue; } // unknown decoration: try the next one
      try {
        var profile = lib.fromApi(await res.json(), slug);
        if (profile) return { profile: profile };
      } catch (e) { /* format changed: try the next decoration, then the page */ }
    }
    return { error: last };
  }

  /** Best effort reading of the visible page. */
  function fromPage(slug) {
    var main = document.querySelector('main') || document.body;
    var h1 = main.querySelector('h1');
    var name = h1 ? h1.textContent.trim() : (document.title.split('|')[0] || '').trim();
    var headline = '';
    if (h1) {
      var top = h1.closest('section') || h1.parentElement;
      var candidates = top ? top.querySelectorAll('div, p, span') : [];
      for (var i = 0; i < candidates.length; i++) {
        var t = candidates[i].children.length ? '' : candidates[i].textContent.trim();
        if (t && t !== name && t.length >= 10 && t.length <= 220 && !/connections|conexões|followers|seguidores|contact info|informações de contato/i.test(t)) { headline = t; break; }
      }
    }
    var about = '';
    var heads = main.querySelectorAll('h2, h3');
    for (var j = 0; j < heads.length; j++) {
      if (/^\s*(about|sobre|acerca de|à propos|info)\s*$/i.test(heads[j].textContent)) {
        var sec = heads[j].closest('section');
        if (sec) about = sec.innerText.replace(heads[j].innerText, '').replace(/…\s*(see more|ver mais|mostrar mais)\s*$/i, '').trim();
        break;
      }
    }
    var photo = h1 && (h1.closest('section') || document).querySelector('img[src*="profile-displayphoto"], img[src*="profile-framedphoto"]');
    return lib.fromPage({
      slug: slug, name: name, headline: headline, about: about.slice(0, 2600),
      skills: extraSkills[slug] || [], hasPhoto: !!photo,
    });
  }

  /**
   * @param {boolean} force skip the cache
   * @returns {Promise<{profile: Object|null, partial: boolean, error?: string}>}
   */
  async function read(force) {
    var slug = currentSlug();
    if (!slug) return { profile: null, partial: false, error: 'not_profile' };
    var hit = cache[slug];
    if (!force && hit && Date.now() - hit.fetchedAt < CACHE_MS) {
      return { profile: lib.mergeSkills(hit, extraSkills[slug]), partial: hit.source !== 'api' };
    }
    var r = await fromApi(slug);
    var profile = r.profile || fromPage(slug);
    lib.mergeSkills(profile, extraSkills[slug]);
    cache[slug] = profile;
    return { profile: profile, partial: profile.source !== 'api', error: r.error };
  }

  /** Called by the Skills page extractor with every skill it read. */
  function addSkills(names) {
    var slug = currentSlug();
    if (!slug || !names || !names.length) return;
    extraSkills[slug] = names.slice();
    if (cache[slug]) lib.mergeSkills(cache[slug], names);
  }

  return { read: read, addSkills: addSkills, currentSlug: currentSlug };
})();

window.LINKSUITE = LINKSUITE;
