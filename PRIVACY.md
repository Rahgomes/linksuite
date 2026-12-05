# Privacy Policy

LinkSuite has no server, no account and no analytics. This policy covers version 2.0.0 and later.

## What the extension reads

Only on LinkedIn, in the tab you are using:

- **The profile you are viewing**, when you open the popup, when you click refresh, or when the side panel is open and you move to another profile: name, headline, About, location, industry, profile language, positions, skills, education, certifications, languages, projects, volunteering, honors, publications, courses, patents, test scores and organizations. LinkSuite requests this from LinkedIn the same way LinkedIn's own profile pages do, with the session already open in your browser. If that fails, it reads what the page shows.
- **On a Skills page** (`/in/<name>/details/skills/`), when the page loads: the profile name, skill names, endorsement counts and endorse buttons, so the endorser is ready when you open the popup. This stays in the memory of that tab and is gone when you leave the page.
- **On a job page** (`linkedin.com/jobs/*`), only when you open LinkSuite there: the job title, company and description shown on the page, so you can compare the job with your profile. It is saved only if you click **Compare with my profile** or **Only save the job**.
- **What you type**: keywords, career goal and job descriptions you paste.

LinkSuite does not read other websites, other tabs or your browsing history.

## Where it is stored

| Data | Where and for how long |
|---|---|
| The open profile | memory of the LinkedIn tab while it is open (refreshed after 10 minutes); never written to disk |
| Settings: keywords, career goal, last job post (with its title and company when it came from a LinkedIn job page), language, theme, endorsement limits, collapsed tips | `chrome.storage.local`, until you change them or remove the extension |
| Your AI provider keys and chosen models | `chrome.storage.local`, until you remove them or the extension |
| AI answers | `chrome.storage.local`, 6 hours (expired answers are deleted), up to 20 |
| Endorsement log: last 100 runs (date, page address, profile name, number endorsed) and daily counters for 30 days | `chrome.storage.local`, until you clear it in Settings or remove the extension |
| Last exported report (the profile data shown in it, score, keywords, job match and AI answers) | `chrome.storage.local`, replaced by the next export |

Everything stays on your computer. Removing the extension deletes all of it.

## What leaves your browser

- **To LinkedIn**: the profile request above and the endorse clicks you start, as if you did them by hand.
- **To the AI provider you chose, only when you click an AI button**: the professional text of the profile (headline, location, industry, About, positions, skills, education, certifications, languages, project titles), your career goal and, for job rewrites, the job post you pasted. The name, profile address and photos are not sent. It goes with **your** API key, directly from your browser to that provider: Groq, OpenRouter, OpenAI, Google Gemini, Anthropic, DeepSeek, Mistral or an endpoint you configured (which can be a model on your own computer). LinkSuite asks your permission to reach that provider the first time. Each provider handles the data under its own privacy policy.

Nothing is sent to the author or to any other service. The extension never loads remote code, fonts or trackers.

## What LinkSuite does not do

- It does not sell, rent or share your data, other than sending it to the AI provider you chose when you click, and does not use it for advertising, credit decisions or any purpose other than the features you see.
- It does not transfer data to the author: there is no server, account, analytics or crash reporting.
- No person at LinkSuite reads your data.

## Chrome Web Store User Data Policy

The use of information received through LinkSuite adheres to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including the Limited Use requirements.

## Your control

- Score, keywords, job match, export and the endorser work without any AI provider.
- Settings → Endorsements: clear the endorsement log.
- Settings → Data: clear the AI cache, reset settings, export settings without keys.
- Remove the extension to delete everything it stored.

## Contact

Open an issue at https://github.com/Rahgomes/linksuite/issues.
