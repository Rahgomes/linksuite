<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/banner-dark.svg">
  <img alt="LinkSuite banner: a Chrome extension popup endorsing four LinkedIn skills and showing three AI skill recommendations." src="docs/images/banner-light.svg" width="100%">
</picture>

<p align="center">
  <img alt="Manifest V3" src="https://img.shields.io/badge/Chrome-Manifest_V3-0a66c2?style=flat-square&logo=googlechrome&logoColor=white">
  <img alt="Version" src="https://img.shields.io/badge/version-1.5.0-6a4fd6?style=flat-square">
  <img alt="Languages" src="https://img.shields.io/badge/UI-EN_·_PT--BR-2e7d32?style=flat-square">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-1d2226?style=flat-square">
</p>

**LinkSuite** is a small Chrome extension that makes two LinkedIn chores fast: endorsing the skills of someone you know, and finding out which skills a profile is missing. No build step, no server, no account. Your data stays in your browser.

<p align="center">
  <img alt="Demo: the popup endorses eight skills one by one, then the AI advisor shows a profile summary, strengths, gaps and recommended skills." src="docs/images/demo.gif" width="420">
</p>

## Features

| | |
|---|---|
| <img alt="Skill Endorser listing eight skills with endorsement counts" src="docs/images/skills.png" width="320"> | **Skill Endorser**<br>Open a connection's *Skills* page and endorse one skill or all of them in one click. Each row turns green as it is endorsed, and you can stop at any time.<br><br>• Human pace: random 0.8 to 2.5 s between clicks<br>• Detects your own profile and non-connections<br>• Loads long, lazy-loaded skill lists with *Scroll Down* |
| <img alt="AI Skills Advisor with profile summary, strengths and recommended skills" src="docs/images/ai-advisor.png" width="320"> | **AI Skills Advisor** ★<br>Reads the profile (headline, about, positions, current skills) and returns:<br><br>• Area, seniority and a suggested focus<br>• Strengths and gaps<br>• Up to 20 recommended skills with priority, type and the reason<br><br>Works for any field, not only tech. Answers in the language of the interface. |

## Install

The Chrome Web Store listing is on the way. Until then, install from source in a minute:

1. Download this repository (**Code → Download ZIP**) and unzip it, or `git clone https://github.com/Rahgomes/linksuite.git`.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the `linksuite` folder.
4. Pin LinkSuite to the toolbar.

Works in Chrome, Edge, Brave and other Chromium browsers.

## Use

1. Open a LinkedIn profile and go to its skills page: `linkedin.com/in/<name>/details/skills/`. The toolbar badge shows **ON**.
2. Open LinkSuite and choose **Skill Endorser**.
3. Click **Endorse All**, or endorse skills one by one.
4. Click **★** for the AI analysis.

### AI setup (once)

The advisor runs on [Groq](https://groq.com), which has a free tier.

1. Create a key at [console.groq.com/keys](https://console.groq.com/keys).
2. In LinkSuite, open **⚙ Settings**, paste the key and save.

The extension tries `openai/gpt-oss-120b` first and falls back to other Groq models if one is retired.

## Privacy

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/privacy-dark.svg">
  <img alt="Three panels: data stored only in the browser, endorsements only on your click, AI analysis sent to Groq with your own key." src="docs/images/privacy-light.svg" width="100%">
</picture>

- Skills, history, AI results (1 hour) and your key live in `chrome.storage.local`, on your computer.
- Profile text goes to Groq only when you click ★, with your own key.
- No analytics, no tracking, no server of ours. Full policy: [PRIVACY.md](PRIVACY.md).

## Use it responsibly

Endorse people whose skills you can vouch for. Every action starts with your click and runs at a human pace, but LinkedIn's [User Agreement](https://www.linkedin.com/legal/user-agreement) limits automated activity, and heavy use is at your own risk. LinkSuite is an independent project, not affiliated with or endorsed by LinkedIn.

## How it works

```
manifest.json               Manifest V3: storage + linkedin.com and api.groq.com only
content/                    runs on /in/* pages
  selectors.js              multi-tier DOM selectors (data attributes, ARIA, text in 5 languages)
  skills-extractor.js       reads skills, counts and endorse buttons
  endorser.js               click sequence with random delays and abort
  navigation-watcher.js     follows LinkedIn's single-page navigation
background/service-worker.js  AI calls, cache, toolbar badge
ai/                         prompt and profile parser for the advisor
popup/                      interface, EN and PT-BR
```

LinkedIn changes its markup often. Selectors try several strategies in order, so most layout changes degrade to a fallback instead of breaking.

## Roadmap

- [ ] Chrome Web Store release
- [ ] Keyword check: how often your target keywords appear in headline, about, experience and skills
- [ ] Profile score with a checklist (photo, banner, about length, featured, skills count)
- [ ] Career goal field for the AI advisor ("senior front-end, remote")
- [ ] Export the AI report

Ideas and pull requests are welcome.

## Contributing

1. Fork, create a branch, change the code. Plain JavaScript, no build.
2. Reload the extension in `chrome://extensions` and test on a real skills page, in English and Portuguese.
3. Open a pull request describing what you changed and how you tested it.

Found a selector that broke after a LinkedIn update? Open an issue with the page language and, if you can, the HTML of one skill row.

## License

[MIT](LICENSE) © Ramon Gomes
