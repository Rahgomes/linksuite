// ai/profile-parser.js - Parse LinkedIn profile HTML for AI context (ES module)

/**
 * Parse LinkedIn profile HTML and extract structured data.
 * Uses multi-tier strategy similar to content/selectors.js.
 *
 * @param {string} html - Raw HTML string from LinkedIn profile page
 * @returns {Object} Parsed profile data
 */
export function parseProfileHTML(html) {
  var parser = new DOMParser();
  var doc = parser.parseFromString(html, 'text/html');

  // Try JSON-LD first (most structured), then meta tags, then DOM
  var jsonLdData = extractJsonLd(doc);
  var metaData = extractMetaTags(doc);
  var domData = extractFromDOM(doc);

  return {
    headline: jsonLdData.headline || metaData.headline || domData.headline || '',
    about: domData.about || metaData.description || '',
    location: jsonLdData.location || domData.location || metaData.location || '',
    experience: jsonLdData.experience || domData.experience || [],
    industry: jsonLdData.industry || '',
  };
}

/**
 * Extract data from JSON-LD structured data (most reliable).
 * LinkedIn often includes schema.org Person data.
 */
function extractJsonLd(doc) {
  var result = { headline: '', location: '', experience: [], industry: '' };

  try {
    var scripts = doc.querySelectorAll('script[type="application/ld+json"]');
    for (var i = 0; i < scripts.length; i++) {
      var data = JSON.parse(scripts[i].textContent);

      // Handle arrays of objects
      var items = Array.isArray(data) ? data : [data];
      for (var j = 0; j < items.length; j++) {
        var item = items[j];
        if (item['@type'] === 'Person' || item['@type'] === 'ProfilePage') {
          result.headline = item.jobTitle || item.description || '';
          if (item.address) {
            result.location = typeof item.address === 'string'
              ? item.address
              : (item.address.addressLocality || '') + (item.address.addressCountry ? ', ' + item.address.addressCountry : '');
          }
          if (item.worksFor) {
            var orgs = Array.isArray(item.worksFor) ? item.worksFor : [item.worksFor];
            result.experience = orgs.map(function (org) {
              return org.name || (typeof org === 'string' ? org : '');
            }).filter(Boolean);
          }
          if (item.industry) {
            result.industry = item.industry;
          }
        }
      }
    }
  } catch (e) {
    // JSON-LD parsing failed, continue with other methods
  }

  return result;
}

/**
 * Extract data from meta tags (og:title, description, etc.).
 */
function extractMetaTags(doc) {
  var result = { headline: '', description: '', location: '' };

  // og:title often contains "Name - Headline | LinkedIn"
  var ogTitle = doc.querySelector('meta[property="og:title"]');
  if (ogTitle) {
    var content = ogTitle.getAttribute('content') || '';
    // Parse "Name - Headline | LinkedIn" format
    var parts = content.split(' | ');
    if (parts.length >= 1) {
      var nameHeadline = parts[0].split(' - ');
      if (nameHeadline.length >= 2) {
        result.headline = nameHeadline.slice(1).join(' - ').trim();
      }
    }
  }

  // description meta tag often has a summary
  var desc = doc.querySelector('meta[name="description"]') || doc.querySelector('meta[property="og:description"]');
  if (desc) {
    result.description = (desc.getAttribute('content') || '').trim();
  }

  return result;
}

/**
 * Extract data directly from DOM elements (fallback).
 */
function extractFromDOM(doc) {
  var result = { headline: '', about: '', location: '', experience: [] };

  // Headline: usually in h2 or div with specific class near the profile name
  var h2 = doc.querySelector('main h2');
  if (h2) {
    result.headline = h2.textContent.trim();
  }

  // About section: look for "About"/"Sobre" section
  var sections = doc.querySelectorAll('section');
  for (var i = 0; i < sections.length; i++) {
    var sectionText = sections[i].textContent || '';
    // About section detection
    if (/\b(About|Sobre)\b/i.test(sectionText.substring(0, 50))) {
      var aboutContent = sections[i].querySelector('div[class*="inline-show-more"]') ||
                         sections[i].querySelector('span[aria-hidden="true"]') ||
                         sections[i].querySelector('p');
      if (aboutContent) {
        result.about = aboutContent.textContent.trim().substring(0, 2000);
      }
    }

    // Experience section detection
    if (/\b(Experience|Experiencia|Experi)\b/i.test(sectionText.substring(0, 50))) {
      var items = sections[i].querySelectorAll('li');
      result.experience = Array.from(items).slice(0, 10).map(function (li) {
        return li.textContent.trim().substring(0, 200);
      }).filter(function (text) {
        return text.length > 5;
      });
    }
  }

  // Location: look for spans with location-like content
  var locationSpans = doc.querySelectorAll('main span');
  for (var k = 0; k < locationSpans.length; k++) {
    var text = locationSpans[k].textContent.trim();
    // Location patterns: "City, State", "City, Country", contains comma and short
    if (text.length > 3 && text.length < 80 && /,/.test(text) && !/\d{4}/.test(text) && !/</.test(text)) {
      result.location = text;
      break;
    }
  }

  return result;
}
