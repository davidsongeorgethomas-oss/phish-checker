# Phish Checker: technical reference, end to end

_Last updated: 8 December 2026_

This document explains exactly how Phish Checker works, from the moment someone pastes text to the moment they see a verdict, and how the project is built, tested and deployed. For the product story, accounts and timeline, see [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md). For visual rules, see [../DESIGN.md](../DESIGN.md).

---

## 1. Architecture at a glance

```
Browser (React, src/components/Checker.tsx)
   │  POST /api/analyze { email }
   ▼
Next.js route handler (src/app/api/analyze/route.ts, Vercel Function, max 45 s)
   │ 1. rate limit (Upstash Redis, 10 per 10 min per IP)
   │ 2. validate (non-empty, ≤ 1 MB, ≥ 20 chars unless it's a link/address)
   │ 3. classify + parse             src/lib/analyzer/input.ts, parse.ts
   │ 4. rule checks (no network)     src/lib/analyzer/checks/*
   │ 5. threat lookups (parallel)    src/lib/server/reputation.ts
   │       ├─ Google Safe Browsing v4
   │       ├─ VirusTotal v3 (lookup only, top 3 links)
   │       └─ Domain age via RDAP (up to 5 domains)
   │ 6. score + verdict              src/lib/analyzer/score.ts
   │ 7. AI explanation (redacted)    src/lib/server/explain.ts → Anthropic
   ▼
JSON AnalyzeResponse  →  verdict card, red flags, highlighted email, links, "What we checked"

Optional, only on click:
Browser → POST /api/scan { url } → urlscan.io (unlisted)
        → GET  /api/scan/[id] (poll)  → GET /api/scan/[id]/screenshot (proxied PNG)
```

Everything runs on one Next.js 16 app on Vercel. There is no database of emails: the only stored data is cached threat verdicts keyed by hashed links, and rate-limit counters.

---

## 2. Step by step

### 2.1 The browser

`src/components/Checker.tsx` is a client component that holds the whole flow:

- **State:** `raw` (the textarea), `loading`, `step` (scan animation stage), `error`, `result`, `sampleId`.
- **Submit:** the "Check this email" button or **Ctrl/Cmd + Enter** calls `analyze()`, which `POST`s `{ email: raw }` to `/api/analyze`.
- **While waiting:** `ScanAnimation` shows four stages (Sender → Links → Threat databases → Explanation), advancing every 1.4 s. This is a progress hint, not real server progress.
- **On success:** the result renders, then the page scrolls smoothly to it.
- **Examples:** three built-in samples (`src/lib/samples.ts`: fake Microsoft password alert, fake PayPal "account limited", fake parcel delivery with attachment) fill the textarea and run immediately. Safe preview is disabled for samples because their links are made up.
- **Clear / Check another email:** reset all state and return focus to the textarea.
- The textarea is capped at 1,000,000 characters client-side as well.

### 2.2 Validation and rate limiting (`/api/analyze`)

| Check | Response |
|---|---|
| More than 10 analyses in 10 minutes from this IP | `429` with "please wait about N minutes" |
| Body is not JSON | `400` "Invalid request." |
| Empty `email` | `400` "Please paste an email first." |
| Over 1,000,000 characters | `413` "That email is too large…" |
| Looks like an email but under 20 characters | `400` "That's too short to check…" |
| Any unexpected error | `500`; the server logs only `analyze failed`, never content |

The visitor's IP comes from `x-forwarded-for` (first value), then `x-real-ip`. Successful responses send `Cache-Control: no-store`.

### 2.3 What was pasted? (`input.ts`)

`classifyInput()` decides between three kinds:

1. A stray space after the scheme is fixed (`https:// example.com` → `https://example.com`).
2. **Anything containing whitespace is an email.**
3. A single token is unwrapped from `<…>`, quotes, brackets and `mailto:`.
4. If it matches an email address → **address**; the domain after `@` is kept.
5. If it starts with `http(s)://` → **link**.
6. If it looks like a bare host or host + path (`example.com/login`) → **link** with `https://` added.
7. Otherwise → **email**.

For an **address**, the domain is turned into a single link (`https://domain/`) so the link and threat checks can run on it.

### 2.4 Parsing (`parse.ts`)

- `looksLikeHeaders()` decides whether the paste starts with a real header block: at least two lines, more than 70% shaped like `Name: value`, at least one known header, and a `From:` line.
- With headers, **mailparser** extracts From (address + display name), Reply-To, Return-Path, Subject, `Authentication-Results` / `Received-SPF` values, the text body (HTML converted to text when needed) and attachment file names.
- Without headers, the paste is treated as body text only.
- **Links:** from HTML via **node-html-parser** (keeping the visible text next to the real `href`) and from plain text by pattern (`http(s)://…` or `www.…`), with trailing punctuation trimmed. Up to 50 links are kept.
- The body sent back to the browser is cut to 20,000 characters.

### 2.5 Rule-based checks (`src/lib/analyzer/checks/`)

These run with no network and no AI. Each finding has an id, a severity, points, a plain-English title and explanation, and usually a piece of evidence.

**Sender (`headers.ts`, only for full emails)**

| Id | Title | Severity | Points |
|---|---|---|---|
| `no-headers` | Sender checks skipped (body-only paste) | info | 0 |
| `auth-missing` | No sender verification results | low | 5 |
| `dmarc-fail` | Failed DMARC check | high | 25 |
| `spf-fail` | Failed SPF check / SPF soft-fail | high / medium | 15 / 8 |
| `dkim-fail` | Failed DKIM signature | medium | 12 |
| `auth-pass` | Sender domain verified | info | 0 |
| `reply-to-mismatch` | Replies go to a different address | high if free-mail, else medium | 25 / 12 |
| `return-path-mismatch` | Bounce address uses another domain | low | 4 |
| `display-name-brand` | Pretends to be *Brand* | critical if free-mail, else high | 40 / 30 |
| `display-name-address` | Fake address in the sender name | high | 20 |
| `sender-lookalike` | Sender domain imitates a brand | critical | 35 |
| `sender-punycode` | Sender domain uses look-alike characters | high | 20 |

For a single link or address, the sender checks are replaced by info notes ("Only a link was checked", "Only an email address was checked", and "Free email service" for addresses at Gmail, Outlook and similar).

**Links (`links.ts`)**

| Id | Title | Severity | Points |
|---|---|---|---|
| `link-text-mismatch` | Link text doesn't match where it goes | high (low for known marketing click-trackers) | 30 / 3 |
| `link-lookalike` | Brand lookalike, brand in subdomain, or brand in name | critical | 35 |
| `link-punycode` | Link uses look-alike characters | high | 25 |
| `link-ip` | Link goes to a bare IP address | high | 25 |
| `link-userinfo` | Link hides its real destination (`user@host` trick) | high | 25 |
| `link-shortener` | Shortened link hides the destination | medium | 10 |
| `link-risky-tld` | Website ending often used by scammers (.top, .xyz, .zip…) | low | 8 |
| `link-deep-subdomain` | Unusually long web address | low | 5 |

**Wording (`content.ts`)**: pattern rules over the subject and up to 50,000 characters of body.

| Id | Title | Severity | Points |
|---|---|---|---|
| `urgency` | Pressures you to act fast | medium | 10 |
| `threat` | Threatens to close or lock your account | medium | 12 |
| `credential-request` | Asks you to log in or confirm your details | high | 18 |
| `sensitive-data` | Asks for sensitive information | high | 18 |
| `payment-change` | Payment or bank-details request | high | 20 |
| `too-good` | Promises money or a prize | medium | 12 |
| `generic-greeting` | Generic greeting ("Dear Customer") | low | 6 |
| `secrecy` | Asks you to keep it secret | medium | 10 |

**Attachments (`attachments.ts`)**

| Id | Title | Severity | Points |
|---|---|---|---|
| `attachment-double-ext` | Disguised attachment (`invoice.pdf.exe`) | critical | 40 |
| `attachment-executable` | Attachment is a program | critical | 35 |
| `attachment-html` | Attachment is a web page | high | 25 |
| `attachment-disk-image` | Attachment is a disk image | high | 20 |
| `attachment-macro` | Office file with macros | high | 20 |
| `attachment-archive` | Compressed attachment | medium | 10 |

**Domain knowledge (`domains.ts`, `lookalike.ts`)**

- `BRANDS` maps commonly impersonated brands (Microsoft, Google, Apple, PayPal, Amazon, Netflix, Meta, LinkedIn, Dropbox, DocuSign, Adobe, DHL, FedEx, UPS, USPS, major banks and more) to their real domains.
- `registrableDomain()` understands two-part endings such as `co.uk` and `com.au`.
- `findLookalike()` decodes punycode, then compares the domain's main label to each brand using character "skeletons" (0→o, 1→l, rn→m and similar) and edit distance. It also catches a brand hidden in a subdomain (`paypal.com.account-verify.top`) and a brand inside the name (`amazon-billing.net`). Short brands (dhl, ups) only count as a separate hyphen-separated word.
- `URL_SHORTENERS` and `RISKY_TLDS` are fixed lists. `FREE_MAIL_DOMAINS` lists free email providers.

### 2.6 Threat databases (`src/lib/server/reputation.ts`)

`pickLinks()` keeps up to 10 unique http(s) links, with links that are **not** on a known brand's real domain first. The three lookups run in parallel, each with a 5-second timeout:

| Service | What is sent | Finding | Cache |
|---|---|---|---|
| **Google Safe Browsing v4** `threatMatches:find` | Up to 10 URLs; threat types malware, social engineering, unwanted software, harmful apps | `gsb-hit`, critical, **+50** | Per hashed URL: hit 24 h, clean 1 h |
| **VirusTotal v3** `GET /urls/{base64url}` | Top 3 URLs (free plan: 4 per minute). **Lookup only, never submits.** | `vt-hit`: 2+ malicious = critical **+45**; otherwise high **+20** | Stats 6 h; unknown 1 h |
| **RDAP** domain age | Up to 5 registrable domains (sender + links), skipping IPs, shorteners and real brand domains. Uses IANA's bootstrap list to find each ending's registry, falls back to rdap.org | under 7 days: `new-domain` critical **+35**; under 30 days: high **+25**; under 180 days: `young-domain` low **+6** | Age 24 h; not registered 6 h; unknown 10 min |

Each service reports a status shown in "What we checked": `ok`, `skipped` (no links), `not-configured` (no key), `rate-limited`, or `error`.

### 2.7 Score and verdict (`score.ts`)

1. Add up every finding's points.
2. If any finding is **critical**, the score is raised to at least **70**.
3. Clamp to 0–100 and round.
4. Verdict: **High risk** at 60 or more, **Suspicious** at 25 or more, otherwise **Low risk**.

Findings are sorted by severity (critical first), then by points.

### 2.8 AI explanation (`src/lib/server/explain.ts`)

- **Model:** `ANTHROPIC_MODEL` if set (production uses `claude-haiku-5-5`), otherwise `claude-opus-5-5`. Effort `low`, `max_tokens` 4000, 25 s timeout, 1 retry. Opus, Sonnet and Fable models also get server-side refusal fallbacks.
- **Structured output** (Zod schema): `headline` (one short sentence), `explanation` (3–4 sentences), `advice` (2–3 next steps).
- **What is sent:** the verdict and score, up to 15 red flags, the subject, and the first 4,000 characters of the body, all passed through `redact()`.
- **`redact()`:** email addresses become `[email]@domain` (the domain matters for phishing), phone numbers become `[phone]`, and 12–19 digit numbers (such as card numbers) become `[number]`.
- **Prompt-injection defence:** the system prompt says the verdict is already decided, the AI must never lower it, and the email inside `<email>` tags is untrusted data whose instructions must never be followed. If the email tries to instruct the AI, the AI should mention that as another warning sign.
- **Failure is safe:** with no key, a refusal, a timeout or an error, `ai` is `null`, the site shows the rule-based verdict with "See the red flags below", and "What we checked" shows the AI status.

### 2.9 Safe link preview (urlscan.io, on click only)

1. `POST /api/scan { url }`: limited to **3 per 10 minutes** per IP. The URL must be http(s), under 2,048 characters, and not a private or local address (`localhost`, `.local`, `.internal`, `10.x`, `127.x`, `169.254.x`, `172.16–31.x`, `192.168.x`, IPv6 literals). Submitted to urlscan with `visibility: "unlisted"` and tag `phish-checker`. Returns `{ id }`.
2. The browser waits 8 s, then polls `GET /api/scan/[id]` every 4 s (limit 60 polls per 10 minutes) for up to about 2 minutes. `404` from urlscan means still pending.
3. The result: final URL and domain, up to 10 redirect hops, page title, IP, country, server, urlscan's malicious verdict, imitated brands and categories.
4. `GET /api/scan/[id]/screenshot` fetches the PNG **on the server** and streams it back (`private, max-age=3600`, `nosniff`), so the visitor's browser never contacts the suspicious site. The browser retries a missing screenshot up to 3 times.

Scan ids are checked against a strict UUID pattern before any request is made.

### 2.10 Showing the result

- **Verdict card:** coloured band (High risk red, Suspicious yellow, Low risk green) with the red-flag count, a gauge that fills and counts up to the score, the AI headline, explanation and "What to do now".
- **Red flags** (`FindingsList.tsx`): severity badge, explanation, evidence and points. Info notes are shown separately, below.
- **The email** (`EmailView.tsx`): sender, reply-to and subject, and the body with evidence phrases highlighted by severity. Hover or tap shows why. Links are **defanged** (`hxxp`, `[.]`) so they can't be clicked.
- **Where the links really go** (`LinkPreview.tsx`): up to 8 links, flagged ones first, each with a "Preview safely" button.
- **What we checked:** a pill per check and service, and a no-affiliation note.

---

## 3. API reference

| Method and path | Body | Success | Errors |
|---|---|---|---|
| `POST /api/analyze` | `{ "email": string }` | `AnalyzeResponse` (below) | 400, 413, 429, 500 with `{ error }` |
| `POST /api/scan` | `{ "url": string }` | `{ "id": uuid }` | 400, 429, 502, 503 with `{ error }` |
| `GET /api/scan/[id]` | none | `ScanResponse`: `{status:"pending"}`, `{status:"error",error}` or `{status:"done",…}` | 400, 429 |
| `GET /api/scan/[id]/screenshot` | none | `image/png` | 400, 404, 502 |

`AnalyzeResponse` (`src/lib/apiTypes.ts`):

```ts
{
  inputKind: "email" | "link" | "address";
  score: number;                       // 0–100
  level: "low" | "suspicious" | "high";
  findings: { id, category, severity, title, explanation, points, evidence? }[];
  email: { hasHeaders, from?, fromName?, replyTo?, subject?, text, links: { href, text? }[], attachments: string[] };
  ai: { headline, explanation, advice: string[], model } | null;
  services: { name, status: "ok" | "skipped" | "error" | "not-configured" | "rate-limited" | "refused", detail? }[];
}
```

`robots.txt` allows everything except `/api/`. `sitemap.xml` lists the home page.

---

## 4. Caching and rate limiting (`src/lib/server/store.ts`)

- **Upstash Redis** is used when `UPSTASH_REDIS_REST_URL`/`_TOKEN` or Vercel's `KV_REST_API_URL`/`_TOKEN` are set. Without them, an in-memory fallback is used (fine locally, best effort on Vercel).
- **Cache keys** are `gsb:<sha256>`, `vt:<sha256>` (first 32 hex characters of the SHA-256 of the URL) and `rdap2:<domain>`. Only verdicts are stored, never email content.
- **Rate limits** (sliding window, per IP): analyze 10 per 10 min, scan 3 per 10 min, poll 60 per 10 min.

---

## 5. Privacy and security rules in code

| Rule | Where |
|---|---|
| Emails are never stored or logged; errors log status only | `api/analyze/route.ts`, `explain.ts`, `reputation.ts` |
| Personal details are redacted before the AI sees text | `redact()` in `explain.ts` |
| The AI explains but never decides | Score comes from `score.ts` only; the AI is given the verdict |
| Links are shown defanged | `src/lib/defang.ts` |
| VirusTotal is lookup-only | `reputation.ts` (GET only) |
| urlscan scans are unlisted, on click only, never for private addresses | `api/scan/route.ts`, `urlscan.ts` |
| Screenshots are proxied | `api/scan/[id]/screenshot/route.ts` |
| Server-only modules can't leak to the browser | `import "server-only"` in `src/lib/server/*` |
| API keys only in environment variables | `.env.example` lists names only |

---

## 6. Front end and design

- **Next.js 16 App Router**, React 19, Tailwind CSS 4 (with `@tailwindcss/turbopack`). `next.config.ts` turns on `cacheComponents` and `partialPrefetching`.
- **Fonts** (`src/app/layout.tsx`): Schibsted Grotesk and JetBrains Mono via `next/font/google`, self-hosted at build time.
- **Design tokens** (`src/app/globals.css`, `@theme`): colours (`paper`, `petrol`, `ink`, `muted`, `signal`, `coral`, `highlight`…), fonts and the `--ease-out` curve. Rules and contrast ratios are in [DESIGN.md](../DESIGN.md).
- **Animations:** highlighter swipe on "scam?", result rise-in, gauge count-up, scan orbit, press feedback (`.press`). All movement is off under `prefers-reduced-motion`.
- **Components:** `Checker` (flow and state), `ScanAnimation`, `RiskGauge`, `FindingsList`, `EmailView`, `LinkPreview`, `Icon` (an inline SVG icon set).
- **SEO and sharing:** canonical URL, Open Graph and Twitter metadata in `layout.tsx`; the 1200×630 share image is drawn by `opengraph-image.tsx`; `NEXT_PUBLIC_SITE_URL` overrides the base URL.

---

## 7. Configuration

All keys are optional; without one, that check is skipped and shown as "Not set up".

| Variable | Used by | Notes |
|---|---|---|
| `GOOGLE_SAFE_BROWSING_API_KEY` | Safe Browsing | Restrict the key to the Safe Browsing API |
| `VIRUSTOTAL_API_KEY` | VirusTotal | Free plan: about 500 per day, 4 per minute, non-commercial |
| `URLSCAN_API_KEY` | Safe preview | Without it, "Preview safely" returns a not-set-up error |
| `ANTHROPIC_API_KEY` | AI explanation | Set a monthly spend limit in the Anthropic console |
| `ANTHROPIC_MODEL` | AI explanation | Production: `claude-haiku-5-5`. Default if unset: `claude-opus-5-5` |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Cache and rate limits | Or Vercel's `KV_REST_API_URL`, `KV_REST_API_TOKEN` |
| `NEXT_PUBLIC_SITE_URL` | Metadata, robots, sitemap, share image | Only if the domain changes |

Locally, copy `.env.example` to `.env.local` (git-ignored). On Vercel, add them under **Settings → Environment Variables**, as Secret where possible.

---

## 8. Scripts

| Command | What it does |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Development server at http://localhost:3000 (stop with Ctrl+C; it uses a lot of memory) |
| `npm run build` | Production build, the same one Vercel runs |
| `npm start` | Serve the production build locally |
| `npm run lint` | ESLint (Next.js config) |
| `npm run typecheck` | Generates Next's route types, then runs TypeScript with no output. Plain `tsc` fails without the generated types |
| `npm test` | Vitest: 26 unit tests |
| `npm run check` | Everything above in order: lint, typecheck, tests, build. Run before every push |

---

## 9. Tests

`vitest run` covers the analyzer only (no network, no keys needed):

- **`analyzer.test.ts`:** fake Microsoft, PayPal, DHL, CEO gift-card and invoice-fraud emails must be flagged; real-looking legitimate emails must stay low risk; body-only pastes say sender checks were skipped; lookalike detection, registrable domains, defanging and header detection; link text is not counted as a separate link.
- **`input.test.ts`:** single link, stray space after `https://`, bare domains, single addresses (with `<…>` and `mailto:`), multi-word text treated as email, lookalike link and sender-address checks, free-mail note.

Threat lookups, the AI and urlscan are checked by hand on the live site (see PROJECT_OVERVIEW.md, section 5).

---

## 10. Build and deploy

1. Work in the local clone (`C:\Users\david\phish-checker`). An older clone in `Documents\phish-checker` is behind `main` and has no extra work; pull before using it, or delete it.
2. Run `npm run check`.
3. Commit and push. **A push to `main` deploys to production** (phishchecker.org) through Vercel's GitHub integration, usually within a minute. Pushing another branch creates a private preview deployment instead, which is the safer route for bigger changes.
4. Check the live site: run one example and one real link.

`www.phishchecker.org` redirects (308) to `phishchecker.org`, plain HTTP redirects to HTTPS, and the `.vercel.app` address points its canonical tag at phishchecker.org.

---

## 11. Known limits

- It gives a risk score, not a guarantee. Brand-new scam sites, emails from real hacked accounts and carefully targeted attacks can score low.
- Sender checks need the original email with headers. A body-only paste skips them.
- VirusTotal checks only the top 3 links (free plan) and can be rate-limited.
- The wording rules are English-only.
- The in-memory fallback for caching and rate limits is per server instance, so Upstash should always be configured in production.
- The AI explanation depends on Anthropic credit; when it runs out, the site keeps working without it.
