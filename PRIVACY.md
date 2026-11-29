# Privacy Policy

LinkSuite has no server, no account and no analytics. This policy covers version 1.5.0 and later.

## What the extension reads

- On `linkedin.com/in/*/details/skills/` pages: the profile name, the skill names, endorsement counts and whether each skill is already endorsed, read from the page you have open.
- When you click the AI button: the public profile page of that person (headline, location, about, positions), fetched with your own LinkedIn session.

## Where it is stored

Everything stays in `chrome.storage.local` on your computer:

| Data | Kept for |
|---|---|
| Skills of the profile you are viewing | until you open another profile |
| History of your last 100 bulk endorsements | until you remove the extension |
| AI results | 1 hour, up to 20 profiles |
| Your Groq API key and interface language | until you change them or remove the extension |

## What leaves your browser

Only when you click the AI button, the profile data above is sent to the [Groq API](https://groq.com/privacy-policy/) with **your** API key, to generate the skill recommendations. Nothing is sent to the author or to any other service.

## Your control

Remove the key in Settings, or remove the extension to delete all stored data.

## Contact

Open an issue at https://github.com/Rahgomes/linksuite/issues.
