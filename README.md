<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/banner-dark.svg">
  <img alt="LinkSuite banner: the LinkSuite popup scoring a profile, counting keywords and recommending skills with AI." src="docs/images/banner-light.svg" width="100%">
</picture>

<p align="center">
  <img alt="Manifest V3" src="https://img.shields.io/badge/Chrome_·_Edge_·_Firefox-Manifest_V3-0a66c2?style=flat-square">
  <img alt="Version" src="https://img.shields.io/badge/version-2.0.0-6a4fd6?style=flat-square">
  <img alt="Languages" src="https://img.shields.io/badge/UI-EN_·_PT--BR-2e7d32?style=flat-square">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-1d2226?style=flat-square">
</p>

**LinkSuite** is a browser extension that tells you how a LinkedIn profile reads to a recruiter: a score with a fix list, how often your keywords appear, and how well the profile matches a job post. All of that runs on your computer, without AI. If you want more, plug in the AI model you already use (Groq, OpenAI, Gemini, Claude, OpenRouter, a local model) for a written analysis and headline rewrites.

No build step, no server, no account. Your data stays in your browser, unless you choose to send it to an AI provider.

<p align="center">
  <img alt="Demo: profile score 71 with its levels, keywords counted with local tips and the roles that mention them, a job post compared at 70%, then the AI advisor recommending skills." src="docs/images/demo.gif" width="420">
</p>

## Features

Every feature is marked in the popup: **LOCAL** runs on your computer with no AI and no key; **AI** uses the provider you configure.

| | Feature | Runs |
|---|---|---|
| <img alt="Overview tab with score 71 and the five levels open" src="docs/images/overview.png" width="240"> | **Profile score**<br>A 0 to 100 score from 15 weighted checks (headline, About, role descriptions, skills, education, custom URL...), each with a one-line fix. Levels: Needs work, Good (55), Strong (75), All-star (90) and Champion, reserved for 100 with every check complete. Only pending items expand. | LOCAL |
| <img alt="Profile language card: profile set to Portuguese, text written in English" src="docs/images/language.png" width="240"> | **Profile language**<br>Compares the language your profile is set to on LinkedIn with the language the text is actually written in, and tells you when to add a version in another language. | LOCAL |
| <img alt="Keywords tab with a keyword opened: a tip, counts per section and the roles that mention it" src="docs/images/keywords.png" width="240"> | **Keyword counter**<br>Type the terms you want to be found for. See how many times each appears in headline, About, experience and skills, and highlight them on the page. Open a keyword for a tip ("not in your headline", "only listed in Skills") and the roles that mention it. Knows aliases (React = ReactJS) and technical tokens (C#, .NET, Node.js). | LOCAL |
| <img alt="Job tab with 70% match and missing terms" src="docs/images/job.png" width="240"> | **Job match**<br>Open a job on LinkedIn Jobs and click **Compare with my profile**, or paste any job post. Get a match percentage, the missing terms ranked by "required" and "nice to have" (add one or all of them to Keywords, where a **Job plan** card tracks what is still missing), and the terms you already cover: open one to see where it appears and a tip when it shows up in only one place. | LOCAL |
| <img alt="AI tab with recommended skills, priority and type" src="docs/images/ai.png" width="240"> | **AI advisor**<br>Give a career goal ("senior front-end, remote"). Get area, seniority, strengths, gaps and up to 20 recommended skills with priority and reason. Rewrite headline and About for the goal or for the pasted job. | AI |
| <img alt="Endorse tab with all eight skills endorsed" src="docs/images/endorse.png" width="240"> | **Skill endorser**<br>On a connection's Skills page, endorse one skill or all of them, at a human pace (2 to 5 s between clicks by default), with confirmation and a daily limit. | LOCAL |
| | **Report**<br>Everything above in one page: print to PDF or download Markdown. | LOCAL |
| <img alt="Settings page with AI provider, explanations and recommended endorsement pace" src="docs/images/settings.png" width="240"> | **Settings**<br>AI provider and key with a short explanation, career goal, endorsement pace with recommended values, history you can clear, theme, language and data tools. | LOCAL |

Light and dark themes follow your system, or switch them in the header next to EN/PT. Interface in English and Portuguese.

### Endorsing, step by step

1. Open the Skills page of a connection you know: `linkedin.com/in/<name>/details/skills/`. The toolbar badge turns **ON**.
2. Open LinkSuite and go to **Endorse**. Each skill shows its endorsement count.
3. Click **Endorse** on one skill, or **Endorse all** and confirm.
4. Watch the progress bar. Clicks are spaced 2 to 5 seconds apart, **Stop** works at any time, and the run ends at your daily limit (40 by default).

<p align="center">
  <img alt="Endorse demo: one skill endorsed by hand, then Endorse all confirmed and the other seven endorsed one by one with a progress bar" src="docs/images/demo-endorse.gif" width="360">
</p>

## Install

The store listings are on the way. Until then, install from source in a minute.

| Browser | Popup | Side panel |
|---|---|---|
| Chrome 121+ | yes | yes (116+) |
| Microsoft Edge 121+ | yes | yes, where Edge supports the side panel API |
| Brave, Vivaldi, Arc | yes | when the browser supports the side panel API |
| Opera | yes | no (the panel button is hidden) |
| Firefox 140+ | yes | yes (sidebar) |

All Chromium browsers run the same build. The panel button only appears where the browser supports it.

**Chrome, Edge, Brave, Opera, Vivaldi, Arc**

1. Download this repository (**Code → Download ZIP**) and unzip it, or `git clone https://github.com/Rahgomes/linksuite.git`.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and pick the `linksuite` folder.
4. Pin LinkSuite to the toolbar.

**Firefox** (version 140 or newer)

1. Open `about:debugging#/runtime/this-firefox` and click **Load Temporary Add-on**.
2. Pick `manifest.json` inside the `linksuite` folder.
3. On first use, allow LinkSuite to access linkedin.com when Firefox asks. Firefox makes site access opt-in.

Updating from 1.x keeps your Groq key, language and endorsement history.

## Use

1. Open any LinkedIn profile, yours or someone else's. The toolbar badge shows a dot.
2. Open LinkSuite. The **Overview** tab shows the score and what to fix first.
3. **Keywords**: add the terms you want to rank for. **Job**: paste a job description and click **Compare**, or open a job on LinkedIn Jobs, open LinkSuite there and click **Compare with my profile**.
4. **Export** opens the report, ready to print or save as Markdown.
5. To endorse, open a connection's `linkedin.com/in/<name>/details/skills/` page (badge **ON**) and use the **Endorse** tab.

The popup closes when the page changes. To keep LinkSuite open while you browse LinkedIn, click the panel icon in its header: it moves to the browser's side panel (Chrome 116+, Edge) or sidebar (Firefox) and follows the tab you are on.

### AI setup (optional)

Open **Settings**, choose a provider, paste your key and click **Test connection**. LinkSuite lists the models your key can use and picks a sensible default; if a model is retired, it moves to the next one by itself.

| Provider | Free tier | Get a key |
|---|---|---|
| Groq | yes | [console.groq.com/keys](https://console.groq.com/keys) |
| Google Gemini | yes | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| OpenRouter | `:free` models | [openrouter.ai/keys](https://openrouter.ai/keys) |
| OpenAI | no | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |
| Anthropic Claude | no | [console.anthropic.com](https://console.anthropic.com/settings/keys) |
| DeepSeek, Mistral | no | provider console |
| Custom (OpenAI-compatible, e.g. Ollama or LM Studio) | your own hardware | your URL |

LinkSuite asks for permission to reach a provider the first time you use it; nothing is granted at install except LinkedIn. Custom endpoints ask for that one address when you save them.

## Privacy

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/privacy-dark.svg">
  <img alt="Three panels: data stored only in the browser, LinkedIn read only when you open LinkSuite, AI optional and sent only to the provider you chose with your own key." src="docs/images/privacy-light.svg" width="100%">
</picture>

- The profile is read only when you open the popup, with the same request the profile page makes, and kept in memory for 10 minutes. On a Skills page, the skill list is read when the page loads and stays in that tab.
- Settings, keywords, keys, AI answers (6 hours) and history live in `chrome.storage.local`, on your computer.
- Profile text goes to an AI provider only when you click an AI button, and only to the one you chose, with your key.
- No analytics, no tracking, no remote code, no server of ours. Full policy: [PRIVACY.md](PRIVACY.md).

## Use it responsibly

Endorse people whose skills you can vouch for. Every action starts with your click and runs at a human pace, with a daily limit, but LinkedIn's [User Agreement](https://www.linkedin.com/legal/user-agreement) limits automated activity, and heavy use is at your own risk. LinkSuite is an independent project, not affiliated with or endorsed by LinkedIn.

## How it works

```
manifest.json                 Manifest V3 for Chromium and Firefox
lib/                          shared logic, no DOM: text matching, term dictionary,
                              profile model, score, keywords, job match, settings
content/                      runs on linkedin.com/in/*
  profile-reader.js           profile data (structured request, page fallback)
  highlighter.js              keyword highlight with the CSS Custom Highlight API
  selectors.js, endorser.js   skills page and endorse sequence
background/service-worker.js  AI calls, answer cache, badge, daily counter
ai/                           provider adapters and prompts
popup/  options/  report/     interface; ui/ holds tokens, icons and translations
tests/                        node --test tests/*.test.mjs
```

LinkedIn changes often. Each data source has a fallback, so a change turns a feature into "partial data" instead of an error. The full plan is in [docs/PRD.md](docs/PRD.md).

## Roadmap

- [x] Profile score with a checklist
- [x] Keyword counter with page highlight
- [x] Job match
- [x] Career goal for the AI advisor
- [x] Export the report
- [x] Any AI provider, Firefox support
- [ ] Chrome Web Store and Firefox Add-ons release
- [ ] Score history over time

Ideas and pull requests are welcome.

## Ideas and problems

No developer skills needed. In LinkSuite, at the end of **Overview** or in **Settings**, click **Suggest an improvement** or **Report a problem**: it opens a short form here on GitHub (a free account is enough), in English or Portuguese. The form already carries the LinkSuite version and browser, and nothing from your profile.

## Contributing

1. Fork, create a branch, change the code. Plain JavaScript, no build.
2. Run `node --test tests/*.test.mjs`.
3. Reload the extension and test on a real profile, in English and Portuguese, light and dark.
4. Open a pull request describing what you changed and how you tested it.

Found something that broke after a LinkedIn update? Open an issue with the page language and what you saw.

## License

[MIT](LICENSE) © Ramon Gomes
