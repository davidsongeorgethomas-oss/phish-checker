import { Checker } from "@/components/Checker";
import { Icon, type IconName } from "@/components/Icon";

const TRUST: { icon: IconName; text: string }[] = [
  { icon: "check", text: "Free, no sign-up" },
  { icon: "lock", text: "Emails are never stored" },
  { icon: "eye", text: "Links previewed safely, never opened on your device" },
];

const SERVICES: { name: string; what: string }[] = [
  { name: "Google Safe Browsing", what: "known dangerous websites" },
  { name: "VirusTotal", what: "70+ security vendors" },
  { name: "urlscan.io", what: "safe link previews" },
  { name: "Claude by Anthropic", what: "plain-English explanations" },
];

const STEPS = [
  { title: "Paste the email", text: "Copy the suspicious email, or its original source for the most accurate result." },
  { title: "We run the checks", text: "Sender, links, wording and attachments are checked, and links are looked up in threat databases." },
  { title: "You get a clear answer", text: "A risk score, every red flag in plain English, and what to do next." },
];

const CHECKS: { icon: IconName; title: string; text: string }[] = [
  { icon: "mail", title: "Sender", text: "Is the sender who they claim to be? We check SPF, DKIM and DMARC and compare the From, Reply-To and bounce addresses." },
  { icon: "link", title: "Links", text: "Lookalike domains, links that hide their real destination, shorteners, raw IP addresses and risky web addresses." },
  { icon: "chat", title: "Wording", text: "Pressure and fear tactics: urgency, threats, password or payment requests, gift cards and generic greetings." },
  { icon: "search", title: "Threat databases", text: "Every link is looked up in Google Safe Browsing and VirusTotal. AI then explains the result in plain English." },
];

export default function Home() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-petrol/95 text-white backdrop-blur-md">
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8" aria-label="Main">
          <a href="#top" className="flex items-center gap-2.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-highlight">
            <span className="grid h-8 w-8 place-items-center rounded-[7px] bg-coral text-petrol">
              <Icon name="shield" className="h-[18px] w-[18px]" />
            </span>
            <span className="text-[17px] font-bold tracking-[-0.02em]">Phish Checker</span>
          </a>
          <a
            href="#how-it-works"
            className="rounded-sm text-sm font-medium text-mist underline decoration-white/25 underline-offset-[6px] transition-colors hover:text-white hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-highlight"
          >
            How it works
          </a>
        </nav>
      </header>

      <main id="top" className="w-full flex-1">
        {/* ---------- Hero (petrol band; the checker overlaps its lower edge) ---------- */}
        <section className="relative isolate overflow-hidden bg-petrol text-white">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-40 -top-40 -z-10 h-[34rem] w-[34rem] rounded-full bg-petrol-3/40 blur-3xl"
          />
          <div className="mx-auto max-w-6xl px-5 pb-40 pt-16 sm:px-8 sm:pt-24 lg:pb-48">
            <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr] lg:items-end lg:gap-16">
              <div>
                <h1 className="animate-rise-in text-[52px] font-extrabold leading-[0.98] tracking-[-0.035em] sm:text-[76px] lg:text-[88px]">
                  Is this email a <span className="highlighter text-ink">scam?</span>
                </h1>
                <p className="animate-rise-in mt-7 max-w-[34rem] text-lg leading-relaxed text-mist sm:text-xl" style={{ animationDelay: "80ms" }}>
                  Paste a suspicious email and get a clear answer in seconds, with every warning sign explained in plain English.
                </p>
              </div>

              <ul className="animate-rise-in space-y-3.5 text-[15px] lg:pb-2" style={{ animationDelay: "160ms" }}>
                {TRUST.map((t) => (
                  <li key={t.text} className="flex items-start gap-3">
                    <span className="mt-px grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/10 text-highlight">
                      <Icon name={t.icon} className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-white/90">{t.text}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-14 flex flex-col gap-3 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:gap-8">
              <p className="shrink-0 text-sm text-mist">Checked with</p>
              <ul className="flex flex-wrap items-center gap-x-7 gap-y-2" aria-label="Services used to check emails">
                {SERVICES.map((s) => (
                  <li key={s.name} title={s.what} className="text-[15px] font-semibold tracking-[-0.01em] text-white">
                    {s.name}
                    <span className="sr-only">: {s.what}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ---------- Checker ---------- */}
        <section className="relative z-10 mx-auto -mt-28 max-w-6xl px-5 pb-20 sm:px-8 lg:-mt-32">
          <Checker />
        </section>

        {/* ---------- How it works ---------- */}
        <section id="how-it-works" className="scroll-mt-16 border-t border-line">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
            <h2 className="max-w-xl text-4xl font-extrabold leading-[1.02] tracking-[-0.03em] text-ink sm:text-5xl">
              From suspicious email to a clear answer
            </h2>
            <ol className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8">
              {STEPS.map((s, i) => (
                <li key={s.title} className="border-t-2 border-ink pt-5">
                  <span className="font-mono text-sm font-medium text-signal tabular-nums">Step {i + 1}</span>
                  <h3 className="mt-2 text-xl font-bold tracking-[-0.015em] text-ink">{s.title}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{s.text}</p>
                </li>
              ))}
            </ol>

            <div className="mt-28 grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-20">
              <div>
                <h2 className="text-4xl font-extrabold leading-[1.02] tracking-[-0.03em] text-ink sm:text-5xl">What we check</h2>
                <p className="mt-5 max-w-sm leading-relaxed text-muted">
                  The score comes from rule-based security checks. The AI only explains it, and is never allowed to lower the risk.
                </p>
              </div>
              <dl className="divide-y divide-line border-y border-line">
                {CHECKS.map((c) => (
                  <div key={c.title} className="grid gap-2 py-6 sm:grid-cols-[12rem_1fr] sm:gap-8">
                    <dt className="flex items-center gap-3 text-lg font-bold tracking-[-0.015em] text-ink">
                      <Icon name={c.icon} className="h-5 w-5 text-signal" />
                      {c.title}
                    </dt>
                    <dd className="leading-relaxed text-muted">{c.text}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-petrol text-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[1.2fr_1fr] lg:gap-20">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-highlight">
              <Icon name="lock" className="h-4 w-4" />
              Your privacy
            </p>
            <p className="mt-4 text-3xl font-bold leading-[1.15] tracking-[-0.025em] sm:text-4xl">
              Emails are analysed in memory and never stored or logged.
            </p>
            <p className="mt-5 max-w-lg leading-relaxed text-mist">
              Email addresses and phone numbers are removed before any text is sent to the AI, and the AI only explains the result. The score always comes from the security checks.
            </p>
          </div>
          <div className="flex flex-col justify-between gap-10 border-t border-white/10 pt-8 lg:border-l lg:border-t-0 lg:pl-12 lg:pt-1">
            <p className="leading-relaxed text-mist">
              Phish Checker gives a <strong className="font-semibold text-white">risk score, not a guarantee</strong>. It can miss brand-new scam sites, emails sent from real hacked accounts, and carefully targeted attacks. When in doubt, contact the company directly using a phone number or website you already trust.
            </p>
            <div className="flex items-center justify-between border-t border-white/10 pt-5 text-sm text-mist">
              <span className="font-bold tracking-[-0.02em] text-white">Phish Checker</span>
              <span>phishchecker.org</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
