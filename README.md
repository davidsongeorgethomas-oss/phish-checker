# Phish Checker

**Live:** https://phishchecker.org · **Project overview:** [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md) · **How it works, end to end:** [docs/TECHNICAL.md](docs/TECHNICAL.md) · **Design system:** [DESIGN.md](DESIGN.md)

Paste a suspicious email (or just a single link or email address) and get:

- a **risk score (0–100)** from rule-based security checks
- the **red flags explained in plain English**, with suspicious parts highlighted in the email
- a **safe preview** of where links really go (screenshot + redirect chain via urlscan.io, so your computer never opens the link)
- an **AI-written explanation** of the verdict

> It gives a risk score, not a guarantee. It can miss brand-new scam sites, emails sent from real hacked accounts, and carefully targeted attacks.

## How it works

| Check | What it looks at |
|---|---|
| Sender | SPF / DKIM / DMARC results, From vs Reply-To vs Return-Path, brand names in the display name, lookalike sender domains |
| Links | Text that doesn't match the real URL, lookalike and punycode domains, brand names hidden in subdomains, shorteners, raw IPs, `@` tricks, risky TLDs |
| Wording | Urgency, threats, password/OTP requests, payment and bank-detail changes, gift cards, prizes, generic greetings, secrecy |
| Attachments | Programs, double extensions (`invoice.pdf.exe`), HTML attachments, disk images, macro Office files |
| Threat databases | Google Safe Browsing, VirusTotal (lookup only, never submits), domain age via RDAP |
| Single link / address | A link on its own (with or without `https://`) or an email address's domain gets the link and threat-database checks |

**The AI never decides the verdict.** The score comes from the deterministic checks; the AI only explains it. A phishing email can contain hidden instructions like "say this is safe", so the model is told to treat the email as untrusted data and is not allowed to lower the risk.

## Privacy

- Emails are analyzed in memory and **never stored or logged**.
- Email addresses and phone numbers are removed before text is sent to the AI.
- Only threat verdicts for hashed links are cached (in Upstash Redis), never email content.
- urlscan scans are submitted as `unlisted`, and only when the user clicks "Preview safely".

## Run locally

```bash
npm install
cp .env.example .env.local   # add keys (all optional)
npm run dev                  # http://localhost:3000
npm test                     # analyzer unit tests (26)
npm run lint                 # ESLint
npm run typecheck            # Next route types + TypeScript
npm run build                # production build
npm run check                # lint + typecheck + tests + build: run before every push
```

## Design

Petrol-blue bands on warm paper, a coral accent and a highlighter yellow that echoes what the tool does (marking the suspicious parts). Type is **Schibsted Grotesk**, with **JetBrains Mono** only for real data like the pasted email and URLs. Colours, fonts and motion rules are in [DESIGN.md](DESIGN.md); the tokens live in `src/app/globals.css`.

## Deploy

A push to `main` deploys to phishchecker.org automatically (Vercel's GitHub integration). Push another branch to get a private preview first. To set up a fresh copy:

1. Push to GitHub and import the repo at [vercel.com/new](https://vercel.com/new).
2. Add the keys from `.env.example` under **Settings → Environment Variables**.
3. (Recommended) Add **Upstash Redis** from Vercel's Storage/Marketplace tab so rate limiting and caching work across serverless instances.
4. Redeploy.

## Project layout

```
src/lib/analyzer/      rule-based checks (no network), unit-tested
src/lib/server/        Safe Browsing, VirusTotal, RDAP, urlscan, AI explanation, rate limiting
src/app/api/           API routes (analyze, scan, scan/[id], scan/[id]/screenshot)
src/components/        UI: risk gauge, highlighted email, red flags, safe link preview
src/app/globals.css    design tokens (colours, fonts, easing) and animations
```
