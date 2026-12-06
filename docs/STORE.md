# Store submission notes

Copy-ready answers for the Chrome Web Store dashboard. Edge Add-ons accepts the same package and the same answers. Firefox notes are at the end.

## Listing

- **Name:** LinkSuite
- **Summary (manifest description, 132 max):** Score your LinkedIn profile, count keywords and compare it with job posts, all locally. Optional AI advice with your own key.
- **Category:** Workflow & Planning (alternative: Tools)
- **Language:** English (the interface also ships in Portuguese)

**Description**

> LinkSuite shows how your LinkedIn profile reads to a recruiter, right on the profile page.
>
> Runs on your computer, no AI and no account needed:
> • Profile score from 0 to 100, with a fix for each gap and five levels up to Champion
> • Keyword counter per section, with tips and page highlight
> • Job match: paste a job post, see the terms you cover and the ones you are missing
> • Profile language check
> • Printable report and Markdown export
>
> Optional AI, with your own key from Groq, Google Gemini, OpenAI, Anthropic, OpenRouter, DeepSeek, Mistral or a local model: a written analysis, recommended skills and headline and About rewrites for a career goal or a job post.
>
> Also includes a skill endorser for connections you know, at a human pace, with confirmation and a daily limit.
>
> Privacy: no server, no analytics. Data stays in your browser and goes to an AI provider only when you click an AI button.
>
> LinkSuite is an independent project and is not affiliated with, endorsed or sponsored by LinkedIn.

Lead with the optimizer in screenshots too; the endorser is the last screenshot, if any.

**Screenshots (1280×800):** `docs/store/1-score.png` to `5-language.png` (generated from the demo harness with a fictional profile).

**Small promo tile (440×280):** `docs/store/promo-440x280.png`.

## Single purpose

> Help the user improve their own LinkedIn profile and job applications: score, keywords, job match and optional AI suggestions, shown for the profile open in the current tab.

## Permission justifications

| Permission | Justification |
|---|---|
| `storage` | Saves the user's settings, keywords, AI key and cached AI answers locally in `chrome.storage.local`. |
| `activeTab` | Reads the address of the current tab when the user opens the popup, to know whether it is a LinkedIn profile. |
| `scripting` | When the user opens LinkSuite on a LinkedIn tab that was open before the extension was installed or updated, or that LinkedIn reached without reloading, it adds the extension's own packaged content scripts to that tab (`chrome.scripting.executeScript` with `files`, never code strings). Avoids asking the user to reload the page. |
| `sidePanel` | Lets the user open LinkSuite in the side panel so it stays open while browsing LinkedIn. |
| Host `https://www.linkedin.com/*` | Content scripts on `linkedin.com/in/*` read the open profile (the same request the profile page makes) and, on the user's click, endorse skills. A small reader on the rest of linkedin.com answers only when the user opens LinkSuite on a job page, to read that job's description for the job match (LinkedIn moves to job pages without reloading, so it cannot be limited to `/jobs/*`). |
| Optional hosts `api.groq.com`, `openrouter.ai`, `api.openai.com`, `generativelanguage.googleapis.com`, `api.anthropic.com`, `api.deepseek.com`, `api.mistral.ai` | Not granted at install. Requested on the user's click for the one AI provider the user chose, then used only when the user clicks an AI button, with the user's own key. |
| Optional hosts `https://*/*`, `http://localhost/*`, `http://127.0.0.1/*` | Not granted at install. Requested at runtime only for the single address the user types as a custom AI endpoint (for example a self-hosted or local model). |

**Remote code:** No. All JavaScript is in the package. No `eval`, no `new Function`, no remote scripts; AI answers are parsed as JSON and rendered as text.

## Privacy practices form

Data collected (handled by the extension, stored locally, never sent to the developer):

| Type | Mark | Why |
|---|---|---|
| Personally identifiable information | Yes | Name and headline of the LinkedIn profile the user opens, kept in memory and in the user's own report. |
| Authentication information | Yes | The user's AI API key, stored locally and sent only to that provider. |
| Website content | Yes | Profile text read from LinkedIn; sent to the user's AI provider only on click. |
| User activity | Yes | Endorsement history (date, profile, count) kept locally. |
| Location | Yes | Location written on the LinkedIn profile, sent to the AI provider on click. |
| Web history | Yes | Addresses of the profiles where the user ran the endorser, in the local endorsement log. |
| Health, financial, personal communications | No | |

Certifications to tick:

- I do not sell or transfer user data to third parties, outside of the approved use cases (the AI provider the user configures is part of the feature the user asked for).
- I do not use or transfer user data for purposes unrelated to my item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL:** https://github.com/Rahgomes/linksuite/blob/main/PRIVACY.md

## Review notes for the reviewer

> To test: open any public LinkedIn profile while signed in, then click the toolbar icon. Score, Keywords and Job work without any key. For AI, Settings → AI provider → Groq (free key at console.groq.com/keys). The endorser only appears on `linkedin.com/in/<name>/details/skills/` of a connection and asks for confirmation before a bulk run.

## Firefox Add-ons (AMO)

- `web-ext lint`: 0 errors. Expected warnings: `background.service_worker`, `sidePanel` (Chromium keys, ignored by Firefox).
- Install prompt on Chrome shows only LinkedIn; AI providers are optional permissions.
- `browser_specific_settings.gecko.data_collection_permissions` is declared in the manifest: `required: ["personallyIdentifyingInfo", "websiteContent", "authenticationInfo", "locationInfo"]`, with `strict_min_version` 140 (the first Firefox with built-in data consent).
- Source code: no build step, so the uploaded package is the source.

## Package

Zip only what the browser needs:

```
zip -r linksuite-2.0.0.zip manifest.json background content lib ai popup options report ui icons LICENSE PRIVACY.md
```
