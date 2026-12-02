import { Checker } from "@/components/Checker";
import { Icon, type IconName } from "@/components/Icon";

const TRUST: { icon: IconName; text: string }[] = [
  { icon: "check", text: "Free, no sign-up" },
  { icon: "lock", text: "Emails are never stored" },
  { icon: "eye", text: "Links previewed safely, never opened on your device" },
];

const SERVICES: { icon: IconName; name: string; what: string }[] = [
  { icon: "shield", name: "Google Safe Browsing", what: "known dangerous websites" },
  { icon: "search", name: "VirusTotal", what: "70+ security vendors" },
  { icon: "eye", name: "urlscan.io", what: "safe link previews" },
  { icon: "sparkles", name: "Claude AI by Anthropic", what: "plain-English explanations" },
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
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
        <nav className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6" aria-label="Main">
          <a href="#top" className="flex items-center gap-2 rounded-md font-semibold tracking-tight text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-700 text-white shadow-sm">
              <Icon name="shield" className="h-5 w-5" />
            </span>
            Phish Checker
          </a>
          <a href="#how-it-works" className="rounded-md px-2 py-1 text-sm font-medium text-slate-600 transition hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600">
            How it works
          </a>
        </nav>
      </header>

      <main id="top" className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 sm:px-6">
        <section className="relative isolate pb-8 pt-12 text-center sm:pb-10 sm:pt-16">
          <div
            aria-hidden
            className="animate-drift pointer-events-none absolute left-1/2 top-4 -z-10 h-72 w-[min(44rem,95vw)] -translate-x-1/2 rounded-full bg-gradient-to-r from-blue-200/60 via-sky-100/70 to-indigo-200/50 blur-3xl"
          />
          <h1 className="animate-rise-in text-balance text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
            Is this email a scam?
          </h1>
          <p className="animate-rise-in mx-auto mt-4 max-w-xl text-pretty text-lg leading-relaxed text-slate-600" style={{ animationDelay: "80ms" }}>
            Paste a suspicious email and get a clear answer in seconds, with every warning sign explained in plain English.
          </p>
          <ul className="animate-rise-in mx-auto mt-6 flex max-w-3xl flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-slate-600" style={{ animationDelay: "160ms" }}>
            {TRUST.map((t) => (
              <li key={t.text} className="flex items-center gap-1.5">
                <Icon name={t.icon} className="h-4 w-4 text-blue-700" />
                {t.text}
              </li>
            ))}
          </ul>
          <div className="animate-rise-in mt-6 flex flex-col items-center gap-2" style={{ animationDelay: "240ms" }}>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Checked with</p>
            <ul className="flex flex-wrap justify-center gap-2" aria-label="Services used to check emails">
              {SERVICES.map((s) => (
                <li
                  key={s.name}
                  title={s.what}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] backdrop-blur"
                >
                  <Icon name={s.icon} className="h-3.5 w-3.5 text-blue-700" />
                  {s.name}
                  <span className="sr-only">: {s.what}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <Checker />

        <section id="how-it-works" className="scroll-mt-20 pt-24">
          <h2 className="text-center text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">How it works</h2>
          <ol className="mt-10 grid gap-6 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="text-center sm:text-left">
                <span className="mx-auto grid h-9 w-9 place-items-center rounded-full bg-blue-50 text-sm font-semibold text-blue-700 ring-1 ring-blue-100 sm:mx-0">
                  {i + 1}
                </span>
                <h3 className="mt-3 font-semibold text-slate-900">{s.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{s.text}</p>
              </li>
            ))}
          </ol>

          <h3 className="mt-16 text-sm font-semibold uppercase tracking-wider text-slate-500">What we check</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {CHECKS.map((c) => (
              <div
                key={c.title}
                className="group flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[transform,box-shadow,border-color] duration-200 hover:border-blue-200 hover:shadow-md motion-safe:hover:-translate-y-0.5"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-50 text-blue-700 ring-1 ring-slate-200 transition-colors duration-200 group-hover:bg-blue-700 group-hover:text-white group-hover:ring-blue-700">
                  <Icon name={c.icon} />
                </span>
                <div>
                  <h4 className="font-semibold text-slate-900">{c.title}</h4>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">{c.text}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-10 flex gap-4 rounded-2xl border border-blue-100 bg-blue-50/60 p-5 text-sm leading-relaxed text-slate-700">
            <Icon name="lock" className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
            <p>
              <strong className="font-semibold text-slate-900">Your privacy.</strong> Emails are analysed in memory and never stored or logged. Email addresses and phone numbers are removed before any text is sent to the AI, and the AI only explains the result. The score always comes from the security checks.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-8 text-center text-sm leading-relaxed text-slate-500 sm:px-6">
          <p className="mx-auto max-w-2xl">
            Phish Checker gives a <strong className="font-semibold text-slate-700">risk score, not a guarantee</strong>. It can miss brand-new scam sites, emails sent from real hacked accounts, and carefully targeted attacks. When in doubt, contact the company directly using a phone number or website you already trust.
          </p>
        </div>
      </footer>
    </>
  );
}
