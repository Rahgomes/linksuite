# LinkSuite 2.0 · Product Requirements

Status: in progress · Owner: Ramon Gomes · Last update: 2026-11-29

## 1. Why

LinkedIn profiles are read by recruiters in seconds and by applicant tracking systems by keyword. Most people do not know how their profile scores, which keywords it repeats, or what a job post asks for that they never wrote down. LinkSuite answers that inside the browser, on the profile you are looking at, without sending anything to a server of ours.

## 2. Principles

1. **Local first.** Profile data, settings and reports stay in `chrome.storage.local`. No backend, no analytics.
2. **Useful without AI.** Score, keyword counter, job match and export run on deterministic rules. AI adds interpretation and writing, never gates a core feature.
3. **Bring your own model.** Any provider the user already pays for (or a free tier) works: Groq, OpenRouter, OpenAI, Google Gemini, Anthropic Claude, DeepSeek, Mistral, any OpenAI-compatible endpoint, local Ollama.
4. **Gentle with LinkedIn.** One read per user action, the same request the profile page already makes. Endorsing runs only on click, at human pace, with a daily cap.
5. **Degrade, never break.** Every data source has a fallback. A LinkedIn change turns a feature into "partial data", not into an error.

## 3. Features

Badge legend: `LOCAL` runs without AI · `AI` needs a provider key · `LOCAL + AI` works locally, AI adds more.

| ID | Feature | Badge | Where it works |
|---|---|---|---|
| F1 | Profile reader (structured data + page fallback) | LOCAL | any `/in/<name>/` page |
| F2 | Profile score 0 to 100 with checklist and fixes | LOCAL | any profile |
| F3 | Keyword counter per section + highlight on page | LOCAL | any profile |
| F4 | Job match: paste a job post, see matched and missing terms | LOCAL + AI | any profile |
| F5 | AI advisor with career goal | AI | any profile |
| F6 | Rewrite suggestions (headline, about) for a goal or job | AI | any profile |
| F7 | Export report (Markdown, printable PDF) | LOCAL | any profile |
| F8 | Skill endorser with daily cap and confirmation | LOCAL | `/details/skills/` of a connection |
| F9 | Multi-provider AI settings with model discovery | AI | options page |
| F10 | Redesign: tabs, light and dark theme, icon set, EN and PT-BR | LOCAL | everywhere |

### F1 Profile reader
- Primary source: `GET /voyager/api/identity/dash/profiles?q=memberIdentity&memberIdentity=<slug>&decorationId=com.linkedin.voyager.dash.deco.identity.profile.FullProfileWithEntities-<n>` with the page's `csrf-token` (value of the `JSESSIONID` cookie). This is the request the profile page itself makes.
- Also read when present: patents, test scores and organizations. Seen in the RSC profile but not in this request (out of scope for now): recommendations received, Featured, Services, Causes.
- Normalized model: name, headline, about, location, industry, photo, banner, public id, positions (title, company, dates, description), skills, education, certifications, languages, projects, volunteering, honors, publications.
- Fallback: read the open page (name, headline, about, visible skills). The UI marks the result as partial.
- Cache: 10 minutes per profile, cleared by the refresh button.

### F2 Profile score
Weighted checklist, each item with status (done, improve, missing), weight, and one-line fix:

| Check | Weight | Rule |
|---|---|---|
| Photo | 8 | has profile picture |
| Banner | 4 | has background picture |
| Headline | 12 | 40+ characters, more than a job title |
| About | 14 | 600+ characters (full at 1,500+) |
| Current role | 8 | a position without end date |
| Role descriptions | 12 | share of positions with 150+ character description |
| Experience depth | 6 | 2+ positions |
| Skills | 12 | 5+ (full at 15+) |
| Education | 6 | 1+ entry |
| Certifications | 4 | 1+ entry |
| Languages | 4 | 1+ entry |
| Projects or volunteering | 4 | 1+ entry |
| Custom URL | 3 | public id without a generated numeric suffix |
| Location | 3 | set |
| Industry | 2 | set |

Profile language (not scored): LinkedIn's language versions (`primaryLocale`, `supportedLocales`) against the language the text is written in (word lists, EN and PT). Advice when they differ, when the text mixes languages, or when only one version exists.

Grade: 100 Champion (only when every check is done and the full profile was read), 90+ All-star, 75+ Strong, 55+ Good, below Needs work. The Overview card lists the levels on demand.

### F3 Keyword counter
- User types keywords (chips, saved). Suggested chips come from the career goal and the last job post.
- Matching is case and accent insensitive, respects word boundaries, keeps technical tokens intact (`C++`, `C#`, `.NET`, `Node.js`) and knows common aliases (`React` = `React.js` = `ReactJS`).
- Output: matrix keyword × section (headline, about, experience, skills, education, certifications, projects), total, and a "coverage" line: a keyword that appears in headline, about, experience and skills is fully covered.
- Each keyword opens into local tips (absent, only in Skills, not in headline, not in Skills, not in About, few mentions, a single role, well covered) and the list of roles that mention it.
- Highlight on page with the CSS Custom Highlight API (no DOM changes, so LinkedIn's own scripts are not disturbed). Toggle on and off.

### F4 Job match
- Paste the job description. Terms come from a curated dictionary (tech, data, design, product, marketing, sales, finance, HR, soft skills; with aliases) plus repeated phrases of the post itself.
- Result: match %, matched terms with the sections where they appear, missing terms ranked by weight (frequency, "required" context), one click to add missing terms to the keyword counter.
- From LinkedIn Jobs (`/jobs/view/<id>` or `?currentJobId=`): opening LinkSuite there reads the post on screen (title, company, description; known classes, then the "About the job" heading as fallback). **Compare with my profile** saves it and opens `/in/me/` with the Job tab selected; **Only save the job** keeps it for any profile.
- Missing terms: add one or **Add all** to Keywords. They are remembered as the job plan (`jobKeywords`): a briefcase on their chips and a **Job plan** card in Keywords listing what is still missing on the profile. A toast with **See** jumps to Keywords.
- In the job list, the reader waits up to 6 s for LinkedIn to swap the description after the URL changes, and never returns the previous job's text for a new id.
- Matched terms open like the Keywords tab: counts per section, local tips (only in one place, not in the headline...) and the roles that mention them.
- With AI (optional): headline and about rewrite aimed at the post (F6).

### F5 AI advisor
Same output as 1.x (summary, strengths, gaps, up to 20 skills with priority and reason) plus the career goal, richer input (positions with descriptions, education, certifications) and the answer language following the UI.

### F6 Rewrite suggestions
Headline (3 options, 220 char limit) and about (1 draft) for the career goal or the job post. Copy buttons. The user always edits and posts by hand.

### F7 Export
Report page with score, checklist, keywords, job match and AI results. Download Markdown; print to PDF with a print stylesheet.

### F8 Skill endorser
Keeps 1.5 behavior (single, bulk, live progress, stop) and adds: default pace 2 to 5 s with a "use recommended values" button and an explanation, a clearable history (the daily counter is kept), confirmation before bulk, daily cap (default 40, configurable), history view, button "Open skills page" from any profile.

### F9 AI providers
| Provider | API style | Default model rule |
|---|---|---|
| Groq | OpenAI-compatible | first available of gpt-oss-120b, qwen, llama |
| OpenRouter | OpenAI-compatible | user pick, `:free` models listed first |
| OpenAI | OpenAI-compatible | first available `-mini` model of the newest family |
| Google Gemini | OpenAI-compatible endpoint | newest `flash` |
| Anthropic Claude | Messages API | newest `haiku`, else `sonnet` |
| DeepSeek, Mistral | OpenAI-compatible | provider default |
| Custom / Ollama | OpenAI-compatible, user URL | user pick |

- Model list fetched from the provider (`/models`), so retired models disappear by themselves.
- "Test connection" button. JSON output requested where supported, parsed defensively everywhere.
- Custom endpoints ask for host permission at runtime (optional permission), nothing broad is requested at install.
- Keys stored only in `chrome.storage.local`; never synced.

### F10 Design
Popup 400 × up to 600 px, or the browser side panel (Chrome `side_panel`, Firefox `sidebar_action`), which stays open across LinkedIn navigation and follows the active tab. Header with logo, profile chip and settings. Tabs: Overview, Keywords, Job, AI, Endorse. Each feature shows its badge. States for: not on LinkedIn, LinkedIn but not a profile, loading, partial data, error with retry. System theme with manual override. Inline SVG icon set, no emoji as UI icons. WCAG AA contrast, visible focus, keyboard navigation, `prefers-reduced-motion`.

## 4. Compatibility

| Browser | Support |
|---|---|
| Chrome 121+, Edge 121+, Brave, Opera, Vivaldi, Arc | full |
| Firefox 140+ | full; LinkedIn access is granted by the user on first run (Firefox makes host access opt-in) |
| Safari | out of scope |

- Manifest declares both `background.service_worker` (Chromium) and `background.scripts` (Firefox).
- Highlight needs the CSS Custom Highlight API (Chrome 105+, Firefox 140+); older browsers hide the toggle.
- Settings from 1.x (Groq key, language, history) migrate automatically (`schemaVersion` 2).

## 5. Data and permissions

| Permission | Why |
|---|---|
| `storage` | settings, cache, history |
| `activeTab` | read the current tab URL from the popup |
| `scripting` | add the packaged content scripts to a LinkedIn tab opened before install/update or reached without a reload (files only) |
| host `www.linkedin.com` | read the profile, endorse |
| optional host for each listed AI provider | requested on the first use of that provider; call the model the user configured |
| optional host `https://*/*`, `http://localhost/*` | only for a custom endpoint, requested when the user saves it |

## 6. Delivery

| Lot | Scope | Done when |
|---|---|---|
| 1 | F1, storage v2 + migration, F9, manifest | node tests pass on a real profile fixture; 4 providers answer |
| 2 | F10 shell + F2 + F3 | screenshots both themes, both languages |
| 3 | F4 + F5 + F6 | job match on 3 sample posts; AI with 2 providers |
| 4 | F7 + F8 | report printed to PDF; endorse demo recorded |
| 5 | README, GIFs, store assets, PRIVACY update | release 2.0.0 tagged |

## 6.1 Store checklist (lot 5)

- Chrome Web Store: single purpose "LinkedIn profile optimizer"; justify each host permission (AI providers are called only with the user's own key); privacy policy URL = PRIVACY.md; screenshots 1280×800 from the demo harness.
- Firefox Add-ons: `web-ext lint` passes with 0 errors. Before submitting, declare `browser_specific_settings.gecko.data_collection_permissions` (profile text goes to the AI provider the user configures; decide between `optional` + runtime consent or `required`). Validation notes: `background.service_worker` warning is expected (Chromium key).

## 7. Risks

| Risk | Mitigation |
|---|---|
| LinkedIn changes the profile API or its decoration version | try known decoration ids, fall back to page reading, show "partial data" |
| LinkedIn User Agreement on automation | read only on user action, endorse only on click with delays and daily cap; store listing leads with the optimizer |
| Provider retires a model | model list comes from the provider; fallback to the next preferred model |
| Prompt injection inside a profile text | profile sent as data with explicit instructions; output rendered as text, never HTML |

## 8. Out of scope

Messaging, connection requests, scraping lists of people, any action on profiles the user did not open.
