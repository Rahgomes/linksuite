# Privacy Policy

LinkSuite has no server, no account and no analytics. This policy covers version 2.0.0 and later.

## What the extension reads

Only on LinkedIn profile pages (`linkedin.com/in/*`):

- **The profile you are viewing**: name, headline, About, location, industry, positions, skills, education, certifications, languages and projects. LinkSuite asks LinkedIn for it with the same request the profile page itself makes, using the session already open in your browser. If that fails, it reads what the page shows.
- **On a Skills page** (`/in/<name>/details/skills/`): when the page loads, the profile name, skill names, endorsement counts and endorse buttons, so the endorser is ready when you open the popup. This stays in the memory of that tab and is gone when you leave the page.
- **What you type**: keywords, career goal and job descriptions you paste.

Profile data is requested only when you open the popup. Nothing is read from pages you do not open.

## Where it is stored

Everything stays in `chrome.storage.local` on your computer:

| Data | Kept for |
|---|---|
| Profile data of the open profile | in memory for 10 minutes, never written to disk |
| Settings: keywords, career goal, last job post, language, theme, endorsement limits | until you change them or remove the extension |
| Your AI provider keys and chosen models | until you remove them or the extension |
| AI answers | 6 hours (expired answers are deleted), up to 20 |
| Endorsement history (last 100 runs: date, page address, profile name, skills endorsed) and daily counters (30 days) | until you remove the extension |
| Last exported report, with the data of that profile | until the next export |

## What leaves your browser

- **To LinkedIn**: the profile request and the endorse clicks you start, as if you did them by hand.
- **To the AI provider you chose**, only when you click an AI button: the profile data above (without photos), your career goal and, for job rewrites, the job post you pasted. It is sent with **your** API key, directly from your browser to that provider: Groq, OpenRouter, OpenAI, Google Gemini, Anthropic, DeepSeek, Mistral or an endpoint you configured (which can be a model running on your own computer). Each provider handles that data under its own privacy policy.

Nothing is sent to the author or to any other service. The extension never loads remote code, fonts or trackers.

## Your control

- Score, keywords, job match, export and the endorser work without any AI provider.
- Settings → Data: clear the AI cache, reset settings, export settings without keys.
- Remove the extension to delete everything it stored.

## Contact

Open an issue at https://github.com/Rahgomes/linksuite/issues.
