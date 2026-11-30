# LinkSuite 2.0 · UI spec

Companion of [PRD.md](PRD.md). Plain HTML, CSS and JavaScript, no build, no framework, no external requests (fonts, CDN). Must run in Chrome 121+ and Firefox 128+.

## Files

| File | Role |
|---|---|
| `ui/tokens.css` | design tokens and base components shared by popup, options and report |
| `ui/icons.js` | `LinkSuite.icon(name, size)` returns an inline SVG string; stroke icons, 24 px grid, `currentColor` |
| `ui/i18n.js` | `LinkSuite.i18n`: dictionaries `en` and `pt-BR`, `t(key, params)`, `apply(root)` for `data-i18n`, `data-i18n-title`, `data-i18n-placeholder` |
| `ui/ui.js` | small helpers: `el(tag, attrs, children)`, `toast(msg, kind)`, `copy(text)`, `formatDate`, theme apply (`system`, `light`, `dark` via `data-theme` on `<html>`) |
| `popup/popup.html`, `popup.css`, `popup.js` | the popup (rewrite) |
| `options/options.html`, `options.css`, `options.js` | settings page, opens in a tab |
| `report/report.html`, `report.css`, `report.js` | printable report + Markdown download |

`storage/storage-manager.js` is removed; settings go through `LinkSuite.settings` (`lib/settings.js`).

Load order in popup and report: `lib/text.js`, `lib/terms.js`, `lib/profile.js`, `lib/score.js`, `lib/keywords.js`, `lib/jobmatch.js`, `lib/settings.js`, `ui/i18n.js`, `ui/icons.js`, `ui/ui.js`, then the page script. All are classic scripts that attach to `window.LinkSuite`.

Never use `innerHTML` with data that came from LinkedIn, the job post or an AI answer. Build nodes and set `textContent`. Icons (static SVG strings from `icons.js`) are the only `innerHTML`.

## Data contracts

### Popup to content script (`chrome.tabs.sendMessage(tabId, msg)`)

| Message | Data | Response |
|---|---|---|
| `ls:get-context` | | `{ url, slug, isSkillsPage, highlightSupported, highlightActive, endorsing }` |
| `ls:get-profile` | `{ force }` | `{ profile, partial, error? }` (`profile` is the normalized object from `lib/profile.js`) |
| `ls:highlight` | `{ keywords: string[] }` | `{ supported, count }` |
| `ls:clear-highlight` | | `{ ok }` |
| `linksuite:request-skills` | | skills arrive later through `linksuite:skills-data` and in storage `currentSkills` |
| `linksuite:scroll-skills` | | `{ success }` after scrolling and re-reading |
| `linksuite:endorse-skill` | `{ skillId }` | `{ success }` |
| `linksuite:endorse-all` | `{ limit, delayMin, delayMax }` | `{ success }`; progress through runtime messages below |
| `linksuite:abort-endorse` | | `{ success }` |

If `sendMessage` fails (content script missing: tab opened before install or update), show the "Reload LinkedIn" state with a button that calls `chrome.tabs.reload(tabId)` and closes the popup.

### Runtime messages the popup listens to
`linksuite:skills-data` `{ profileName, skills[{id,name,endorsementCount,isEndorsed,hasButton}], isOwnProfile, canEndorse }`, `linksuite:endorsement-progress` `{ current, total, skillName }`, `linksuite:skill-endorsed` `{ skillId }`, `linksuite:endorsement-complete` `{ endorsed, failed, skipped... }`.

### Popup and options to background (`chrome.runtime.sendMessage`), all answer `{ ok, ...}` or `{ ok:false, code, message }`

| Message | Data | Answer |
|---|---|---|
| `ls:ai-providers` | | `{ providers: [{ id, label, keyUrl, keyPrefix, freeTier, keyOptional, custom }] }` |
| `ls:ai-models` | `{ provider, cfg:{ key, baseUrl } }` | `{ models: string[], suggested }` |
| `ls:ai-test` | `{ provider, cfg:{ key, model, baseUrl } }` | `{ model, ms }` |
| `ls:ai-origin` | `{ provider, cfg }` | `{ origin }` host pattern for `chrome.permissions.request` (custom endpoint only) |
| `ls:ai-analyze` | `{ profile, goal, lang, force, cacheOnly }` | `{ providerLabel, result:{ summary:{area,seniority,focus}, strengths[], gaps[], skills[{name,type,priority,reason}], observations[] }, model, provider, cached, at }` |
| `ls:ai-rewrite` | `{ profile, goal, job, missing: string[], lang, force }` | `{ result:{ headlines[3], about, keywords_used[], notes[] }, model, provider, cached, at }` |
| `ls:ai-clear-cache` | | |
| `ls:endorse-quota` | | `{ today, cap, remaining, delayMin, delayMax, confirmBulk }` |

Error codes to translate: `no_key`, `auth`, `quota`, `rate_limit`, `model`, `network`, `bad_response`, `no_profile`, and profile reader errors `no_session` (log in to LinkedIn), `rate_limited`, `not_profile`.

### Local libraries (sync)
- `LinkSuite.score.scoreProfile(profile)` → `{ score, grade: 'allstar'|'strong'|'good'|'weak', partial, checks:[{ id, weight, points, status:'done'|'improve'|'missing'|'unknown', value }] }`. Check ids: photo, banner, headline, about, current, descriptions, experience, skills, education, certifications, languages, projects, customUrl, location, industry.
- `LinkSuite.keywords.parseInput(str)`, `.analyze(profile, keywords)` → `{ rows:[{ keyword, variants, counts:{headline,about,experience,skills,education,certifications,languages,projects}, total, coverage (0..1), missingIn[] }], sections, core }`.
- `LinkSuite.jobmatch.match(profile, postText)` → `{ score, total, matched:[{ name, category, freq, required, bonus, where[] }], missing:[same without where] }`.
- `LinkSuite.settings.load()`, `.update(patch)`, `.resolveLang(settings, navigator.language)`, `.endorsedToday()`.
- `LinkSuite.profile.SECTION_KEYS`, `.slugFromUrl(url)`.

Settings shape: `{ lang:'auto'|'en'|'pt-BR', theme:'system'|'light'|'dark', ai:{ provider, providers:{ [id]:{ key, model, baseUrl } } }, careerGoal, keywords[], lastJob, endorse:{ dailyCap, delayMin, delayMax, confirmBulk } }`.

## Visual language

- Width 400 px, height grows to max 600 px; the content area scrolls, header and tab bar stay fixed.
- Font: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; numbers with `font-variant-numeric: tabular-nums`. Sizes 12 / 13 / 14 / 16 / 20 / 28.
- Radius 8 (controls), 12 (cards), 999 (pills). Spacing scale 4, 8, 12, 16, 20, 24.
- Tokens (light / dark):

| Token | Light | Dark |
|---|---|---|
| `--bg` | `#f4f6f8` | `#0f1720` |
| `--surface` | `#ffffff` | `#17212c` |
| `--surface-2` | `#eef2f6` | `#1e2a37` |
| `--border` | `#dbe2ea` | `#2b3a4a` |
| `--text` | `#14202b` | `#e9eef3` |
| `--text-2` | `#526170` | `#a6b4c2` |
| `--primary` | `#0a66c2` | `#5aa7f0` |
| `--primary-ink` | `#ffffff` | `#0b1624` |
| `--ai` | `#6a4fd6` | `#a493ff` |
| `--success` | `#1f7a3a` | `#5fd38a` |
| `--warning` | `#a35a00` | `#ffb454` |
| `--danger` | `#c62828` | `#ff7a7a` |
| `--focus` | `#0a66c2` 2 px ring, offset 2 | `#5aa7f0` |

- Badges next to every feature title: `LOCAL` (neutral pill with a shield icon, tooltip "Runs in your browser, no AI") and `AI` (purple pill with a sparkle icon). Job tab shows `LOCAL + AI`.
- Motion: 150 ms ease for hover and tab switch; score ring animates once on load; all of it off under `prefers-reduced-motion`.
- Accessibility: every icon button has `aria-label`; tabs use `role="tablist"`/`tab`/`tabpanel` with arrow-key navigation; focus visible; contrast AA in both themes; live region (`aria-live="polite"`) for progress and toasts.
- No emoji as UI icons. Icon names needed at least: logo (the mark from `icons/icon.svg`), settings, refresh, external, gauge, key, briefcase, sparkles, users, check, circle-check, circle-alert, circle-x, circle-help, chevron-right, chevron-down, copy, download, printer, x, plus, eye, eye-off, highlighter, info, lock, shield, sun, moon, monitor, trash, play, square, arrow-down, linkedin-free generic "user" icon. Paths may be adapted from Lucide (ISC); add `ui/ICONS-LICENSE.md` with the ISC notice.

## Popup

```
┌────────────────────────────────────────────┐
│ [logo] LinkSuite            [↻] [⚙]        │ header 52 px
│ (avatar initials) Ana Souza · Full Stack…  │ profile chip, 1 line, ellipsis
├────────────────────────────────────────────┤
│ Overview  Keywords  Job  AI  Endorse       │ tab bar, icon + label, active underline
├────────────────────────────────────────────┤
│                 content                    │ scrolls
└────────────────────────────────────────────┘
```

Global states (replace header chip + tabs + content with one centered card, illustration = big icon in a soft circle, title, one line, primary button):
1. Not on LinkedIn → "Open a LinkedIn profile" + button "Open LinkedIn" (`https://www.linkedin.com/in/me/`).
2. On LinkedIn, not `/in/` → same card, text "Open a profile to analyze it".
3. Firefox without LinkedIn access (`chrome.permissions.contains` false) → "Allow LinkSuite on LinkedIn" + button calling `chrome.permissions.request({ origins: ['https://www.linkedin.com/*'] })`.
4. Content script missing → "Reload the LinkedIn tab" + button.
5. Loading profile → skeleton of the Overview tab (shimmer, off under reduced motion).
6. Profile reader error `no_session` → "Log in to LinkedIn and try again".
Partial data (`partial: true`) → thin info banner under the tab bar: "Partial data: LinkedIn did not return the full profile. Some checks are skipped." with a retry link.

### Overview tab (LOCAL)
- Score card: ring (SVG circle, stroke color by grade: allstar success, strong primary, good warning, weak danger), big number, grade label, one sentence ("3 quick fixes to reach Strong"). Under it: "Read N of M skills" hint when `skillsTotal > skills.length`, with a link "Open Skills page to read all" that navigates the tab to `/in/<slug>/details/skills/`.
- Checklist: rows with status icon, title, value on the right (e.g. `129/220`), expandable fix text (one sentence each, in i18n). Order from the library (gaps first). `unknown` rows show a muted help icon and "Not visible in partial data".
- Footer buttons: "Export report" (download icon) opens `report/report.html` in a new tab after saving the current state to `chrome.storage.local` key `ls_report` (`{ profile, score, keywords, job, ai, rewrite, lang, createdAt }`).

### Keywords tab (LOCAL)
- Chip input: type and press Enter or comma; paste a list; chips removable; saved to `settings.keywords`. Suggestions row (small outline chips with plus): missing terms from the last job match first, then career goal words, then the profile's top skills.
- Matrix: one row per keyword: name, total count pill, coverage meter (4 dots for headline, about, experience, skills, filled when present), expand to see counts in all 8 sections and a hint "Add it to: headline, skills" listing `missingIn`.
- Toggle button "Highlight on page" (highlighter icon) → `ls:highlight` with all chips; shows count found; hidden when `highlightSupported` is false, with a note "Your browser does not support highlighting".
- Empty state: short explanation + 3 example chips the user can click (from the profile's headline).

### Job tab (LOCAL + AI)
- Textarea "Paste the job description" (saved to `settings.lastJob`, debounced), char counter, "Compare" primary button, "Clear".
- Result: match % with a horizontal bar, counts "12 of 18 terms". Two groups: Missing (required first, with a red "required" tag, bonus with a "nice to have" tag) and Matched (with tiny section tags where they appear). Each missing term has a "+" to add it to Keywords.
- AI block below (purple outline card): "Rewrite my headline and About for this job" button → `ls:ai-rewrite` with `job` and `missing` names. Results: 3 headline cards with character count and Copy; About draft in a card with Copy; notes list. If no provider configured, the block shows "Set up AI in Settings" with a button opening the options page (`chrome.runtime.openOptionsPage()`).

### AI tab (AI)
- Career goal input (saved to `settings.careerGoal`), placeholder "e.g. Senior front-end, remote".
- Buttons: "Analyze profile" (primary, purple), and "Rewrite headline and About" (secondary). Provider and model shown as a small line ("Groq · openai/gpt-oss-120b · cached 5 min ago") with a "Refresh" link (force).
- Analysis result: summary card (area, seniority, focus), strengths (success bullets), gaps (warning bullets), recommended skills as cards (name, priority pill high/medium/low, type pill, reason) with a "Copy list" button, observations.
- Loading: skeleton + "Asking <provider>…". Errors: friendly message per code with action buttons (Open settings, Try again).
- When no provider: onboarding card listing providers with free tiers (Groq, OpenRouter, Gemini) and button "Set up AI".

### Endorse tab (LOCAL)
- On a profile that is not the Skills page: card explaining the feature + button "Open Skills page".
- On the Skills page: the 1.5 behavior, restyled: summary line, "Endorse all (N)" primary, "Load all" (scroll), stop button and progress bar while running, list rows that flip to Endorsed live. Daily cap line: "Today 12 of 40 · resets at midnight". If `confirmBulk`, a confirm sheet before bulk: "Endorse N skills of Ana? Only endorse skills you can vouch for." Cap reached → button disabled with explanation. Own profile and non-connection notices as today.
- Responsible-use note in small text at the bottom with a link to the README section.

### Header actions
Refresh (re-read profile with `force`), Settings (`chrome.runtime.openOptionsPage()`).

## Options page (tab, max-width 760 px, centered)

Sections as cards:
1. **AI provider**: provider select with label and "free tier" tag; key input (password with show/hide, placeholder from `keyPrefix`), "Get a key" link (`keyUrl`), base URL input only for custom (with Ollama hint `http://localhost:11434/v1`), model select filled by `ls:ai-models` (button "Load models"; the suggested one preselected; free-text fallback input "Other model"), "Test connection" → shows latency and model or the error. Saving a custom endpoint first requests its origin permission. Keys of other providers are kept; switching provider just changes `ai.provider`. Text: "Your key is stored only in this browser and sent only to the provider you choose."
2. **What works without AI**: a two-column table (LOCAL / AI) listing features, so the split is explicit.
3. **Career goal**: textarea.
4. **Endorsements**: daily cap (number 1 to 200), delay min and max (ms, min 300), confirm bulk toggle, today's count, history (last 10 runs: date, profile, endorsed).
5. **Appearance and language**: theme (system/light/dark segmented), language (auto/en/pt-BR).
6. **Data**: "Clear AI cache", "Reset all settings" (confirm), export settings without keys (JSON).
7. Footer: version, links to GitHub, privacy policy, report an issue.
Save is automatic per field (debounced) with a small "Saved" toast.

## Report page

A4-friendly layout, white background in print, theme-aware on screen. Header with logo, profile name, headline, date. Sections: Score + checklist, Keywords matrix, Job match (if any), AI analysis (if any), Rewrite suggestions (if any). Toolbar (hidden in print): "Print or save as PDF" (`window.print()`), "Download Markdown" (build the Markdown in `report.js`, download via Blob), language follows the saved report. Footer line: "Generated by LinkSuite · data read from LinkedIn on <date>".

## i18n

Every visible string in both languages. Portuguese is Brazilian Portuguese, natural, short. No em dash in any string. Check names, fix texts and grade labels:

| id | EN title | PT title | EN fix | PT fix |
|---|---|---|---|---|
| photo | Profile photo | Foto de perfil | Add a clear photo of your face. | Adicione uma foto nítida do rosto. |
| banner | Banner | Capa | Add a banner that shows your field. | Adicione uma capa que mostre sua área. |
| headline | Headline | Título | Go beyond the job title: role, focus and 2 or 3 key skills. | Vá além do cargo: função, foco e 2 ou 3 competências-chave. |
| about | About | Sobre | Write at least 600 characters; 1,500+ is ideal. | Escreva ao menos 600 caracteres; 1.500+ é o ideal. |
| current | Current role | Cargo atual | Add your current position (or "Open to work"). | Adicione seu cargo atual. |
| descriptions | Role descriptions | Descrição dos cargos | Describe each role in 150+ characters with results. | Descreva cada cargo em 150+ caracteres com resultados. |
| experience | Experience | Experiência | List at least 2 positions. | Liste ao menos 2 experiências. |
| skills | Skills | Competências | Add 15 or more relevant skills. | Adicione 15 ou mais competências relevantes. |
| education | Education | Formação | Add your education. | Adicione sua formação. |
| certifications | Certifications | Certificações | Add a certification or course. | Adicione uma certificação ou curso. |
| languages | Languages | Idiomas | Add the languages you speak. | Adicione os idiomas que você fala. |
| projects | Projects or volunteering | Projetos ou voluntariado | Show a project, publication or volunteer work. | Mostre um projeto, publicação ou voluntariado. |
| customUrl | Custom URL | URL personalizada | Edit your public URL to drop the numbers. | Edite sua URL pública para tirar os números. |
| location | Location | Localização | Set your location; recruiters filter by it. | Informe sua localização; recrutadores filtram por ela. |
| industry | Industry | Setor | Set your industry. | Informe seu setor. |

Grades: allstar "All-star" / "All-star", strong "Strong" / "Forte", good "Good" / "Bom", weak "Needs work" / "Precisa de atenção".
Sections: headline Headline/Título, about About/Sobre, experience Experience/Experiência, skills Skills/Competências, education Education/Formação, certifications Certifications/Certificações, languages Languages/Idiomas, projects Projects/Projetos.
