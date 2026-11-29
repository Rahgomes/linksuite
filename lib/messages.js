// lib/messages.js - Message type definitions for inter-component communication
var LINKSUITE = window.LINKSUITE || {};

LINKSUITE.MSG = {
  // Content Script -> Service Worker / Popup
  SKILLS_DATA: 'linksuite:skills-data',
  ENDORSEMENT_PROGRESS: 'linksuite:endorsement-progress',
  ENDORSEMENT_COMPLETE: 'linksuite:endorsement-complete',
  SKILL_ENDORSED: 'linksuite:skill-endorsed',
  ENDORSEMENT_ERROR: 'linksuite:endorsement-error',
  PAGE_STATUS: 'linksuite:page-status',
  SELECTOR_FAILURE: 'linksuite:selector-failure',

  // Popup -> Content Script (via chrome.tabs.sendMessage)
  REQUEST_SKILLS: 'linksuite:request-skills',
  ENDORSE_SKILL: 'linksuite:endorse-skill',
  ENDORSE_ALL: 'linksuite:endorse-all',
  ABORT_ENDORSE: 'linksuite:abort-endorse',
  GET_PAGE_STATUS: 'linksuite:get-page-status',

  // Service Worker -> Content Script
  PING: 'linksuite:ping',
  PONG: 'linksuite:pong',
};

window.LINKSUITE = LINKSUITE;
