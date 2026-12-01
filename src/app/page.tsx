import { Checker } from "@/components/Checker";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-10 text-center">
        <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
          🛡️ Free · No sign-up · Nothing stored
        </p>
        <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
          Is this email a <span className="text-indigo-600 dark:text-indigo-400">phishing</span> scam?
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600 dark:text-slate-400">
          Paste a suspicious email and get a risk score, the red flags explained in plain English, and a safe preview of where its links really go.
        </p>
      </header>

      <Checker />

      <section className="mt-16 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["📨 Sender", "Checks SPF, DKIM and DMARC, and whether the From, Reply-To and bounce addresses match."],
          ["🔗 Links", "Finds lookalike domains, hidden destinations, shorteners, raw IPs and brand-new websites."],
          ["💬 Wording", "Spots urgency, threats, password and payment requests, and generic greetings."],
          ["🗄️ Threat databases", "Looks links up in Google Safe Browsing and VirusTotal, then AI explains the verdict."],
        ].map(([title, text]) => (
          <div key={title} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold text-slate-900 dark:text-white">{title}</h2>
            <p className="mt-1 text-slate-600 dark:text-slate-400">{text}</p>
          </div>
        ))}
      </section>

      <footer className="mt-12 space-y-2 text-center text-xs text-slate-500">
        <p>
          This tool gives a <strong>risk score, not a guarantee</strong>. It can miss brand-new scam sites, emails sent from real hacked accounts, and carefully targeted attacks. When in doubt, contact the company directly using a phone number or website you already trust.
        </p>
        <p>Your email is analyzed in memory and never stored or logged.</p>
      </footer>
    </main>
  );
}
