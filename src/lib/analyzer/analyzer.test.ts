import { describe, expect, it } from "vitest";
import { SAMPLES } from "../samples";
import { defang, registrableDomain } from "./domains";
import { analyzeEmail } from "./index";
import { findLookalike } from "./lookalike";
import { looksLikeHeaders } from "./parse";

const ids = (r: { findings: { id: string }[] }) => r.findings.map((f) => f.id);

// ---------- Phishing samples (should be suspicious or high risk) ----------

const CEO_FRAUD = `Return-Path: <john.carter.ceo@gmail.com>
Authentication-Results: mx.example.com; spf=pass smtp.mailfrom=gmail.com; dkim=pass header.d=gmail.com; dmarc=pass header.from=gmail.com
From: "John Carter (CEO)" <john.carter.ceo@gmail.com>
To: finance@example.com
Subject: Urgent request
Date: Mon, 30 Nov 2026 09:00:00 +0000
Content-Type: text/plain

Hi,

I'm in a meeting all day and can't talk. Can you buy 5 Apple gift cards ($200 each) for a client today? This is urgent.
Please keep this confidential until I announce it. Send me the codes by reply.

John
`;

const INVOICE_FRAUD = `Return-Path: <billing@acme-supplies.co>
Authentication-Results: mx.example.com; spf=pass smtp.mailfrom=acme-supplies.co; dkim=pass header.d=acme-supplies.co; dmarc=pass
From: "Acme Supplies Billing" <billing@acme-supplies.co>
Reply-To: accounts@acmesupplies-payments.com
To: ap@example.com
Subject: Overdue invoice #44812 - new bank details
Date: Fri, 27 Nov 2026 16:20:00 +0000
Content-Type: text/plain

Hello,

Please note our new bank details below. Invoice #44812 is now an overdue invoice and must be paid by wire transfer today.
You can download the invoice here: http://185.234.10.22/invoice/44812.pdf

Regards,
Accounts Team
`;

describe("phishing emails are flagged", () => {
  it("fake Microsoft alert -> high risk", async () => {
    const r = await analyzeEmail(SAMPLES[0].raw);
    expect(r.level).toBe("high");
    expect(ids(r)).toEqual(
      expect.arrayContaining(["dmarc-fail", "spf-fail", "reply-to-mismatch", "display-name-brand", "sender-lookalike", "link-text-mismatch", "urgency", "credential-request", "generic-greeting"]),
    );
  });

  it("fake PayPal -> high risk, brand hidden in subdomain", async () => {
    const r = await analyzeEmail(SAMPLES[1].raw);
    expect(r.level).toBe("high");
    expect(ids(r)).toEqual(expect.arrayContaining(["link-lookalike", "display-name-brand", "link-risky-tld", "threat"]));
  });

  it("fake DHL -> high risk, disguised attachment and shortener", async () => {
    const r = await analyzeEmail(SAMPLES[2].raw);
    expect(r.level).toBe("high");
    expect(ids(r)).toEqual(expect.arrayContaining(["attachment-double-ext", "link-shortener", "sender-lookalike"]));
  });

  it("CEO gift card fraud -> at least suspicious, even though SPF/DKIM pass", async () => {
    const r = await analyzeEmail(CEO_FRAUD);
    expect(r.level).not.toBe("low");
    expect(ids(r)).toEqual(expect.arrayContaining(["payment-change", "secrecy", "urgency"]));
  });

  it("invoice fraud -> high risk", async () => {
    const r = await analyzeEmail(INVOICE_FRAUD);
    expect(r.level).toBe("high");
    expect(ids(r)).toEqual(expect.arrayContaining(["reply-to-mismatch", "payment-change", "link-ip"]));
  });
});

// ---------- Legitimate samples (should be low risk) ----------

const GITHUB = `Return-Path: <noreply@github.com>
Authentication-Results: mx.example.com; spf=pass smtp.mailfrom=github.com; dkim=pass header.d=github.com; dmarc=pass header.from=github.com
From: GitHub <noreply@github.com>
To: dev@example.com
Subject: [octo/repo] Pull request #42 merged
Date: Mon, 30 Nov 2026 12:00:00 +0000
Content-Type: text/plain

Merged #42 into main.

View it on GitHub: https://github.com/octo/repo/pull/42
`;

const AMAZON = `Return-Path: <0100018c-abc@amazonses.com>
Authentication-Results: mx.example.com; spf=pass smtp.mailfrom=amazonses.com; dkim=pass header.d=amazon.com; dmarc=pass header.from=amazon.com
From: "Amazon.com" <shipment-tracking@amazon.com>
To: sam@example.com
Subject: Your Amazon.com order has shipped
Date: Mon, 30 Nov 2026 12:00:00 +0000
Content-Type: text/html

<html><body><p>Hello Sam,</p><p>Your package is on the way and should arrive Thursday.</p>
<p><a href="https://www.amazon.com/gp/your-account/order-details?orderID=111">Track your package</a></p></body></html>
`;

const NEWSLETTER = `Return-Path: <bounces+123@em.newsletter-co.com>
Authentication-Results: mx.example.com; spf=pass smtp.mailfrom=em.newsletter-co.com; dkim=pass header.d=newsletter-co.com; dmarc=pass header.from=newsletter-co.com
From: "Weekly Tech Digest" <hello@newsletter-co.com>
To: reader@example.com
Subject: This week in tech
Date: Mon, 30 Nov 2026 12:00:00 +0000
Content-Type: text/html

<html><body><p>Hi Alex,</p><p>Here are this week's top stories.</p>
<p><a href="https://newsletter-co.com/stories/ai-chips">Read the full story</a></p>
<p><a href="https://newsletter-co.com/unsubscribe">Unsubscribe</a></p></body></html>
`;

const FRIEND = `Return-Path: <maria.lopez@gmail.com>
Authentication-Results: mx.example.com; spf=pass smtp.mailfrom=gmail.com; dkim=pass header.d=gmail.com; dmarc=pass header.from=gmail.com
From: Maria Lopez <maria.lopez@gmail.com>
To: sam@example.com
Subject: Dinner Friday?
Date: Mon, 30 Nov 2026 12:00:00 +0000
Content-Type: text/plain

Hey Sam! Are you free for dinner on Friday? I found a new Thai place near the station.
Let me know :)
Maria
`;

const BODY_ONLY = `Hi team,

The meeting notes from today are in the shared folder. Let's pick this up again on Thursday.

Thanks,
Priya`;

describe("legitimate emails stay low risk", () => {
  for (const [name, raw] of Object.entries({ GITHUB, AMAZON, NEWSLETTER, FRIEND, BODY_ONLY })) {
    it(`${name} -> low`, async () => {
      const r = await analyzeEmail(raw);
      expect(r.level, JSON.stringify(r.findings.map((f) => [f.id, f.evidence]))).toBe("low");
    });
  }

  it("body-only paste is detected and says header checks were skipped", async () => {
    const r = await analyzeEmail(BODY_ONLY);
    expect(r.email.hasHeaders).toBe(false);
    expect(ids(r)).toContain("no-headers");
  });
});

// ---------- Helpers ----------

describe("domain helpers", () => {
  it("finds lookalikes", () => {
    expect(findLookalike("micros0ft.com")?.brand).toBe("microsoft");
    expect(findLookalike("paypa1.com")?.brand).toBe("paypal");
    expect(findLookalike("xn--pypal-4ve.com")?.brand).toBe("paypal"); // pаypal with Cyrillic а
    expect(findLookalike("paypal.com.secure-login.xyz")?.kind).toBe("brand-in-subdomain");
    expect(findLookalike("amazon-billing.net")?.kind).toBe("brand-in-name");
  });

  it("does not flag real or unrelated domains", () => {
    for (const d of ["paypal.com", "www.paypal.com", "login.microsoftonline.com", "pineapple.com", "stream.com", "apply.com", "github.com", "mail.google.com", "appleton.edu", "uptime.com"]) {
      expect(findLookalike(d), d).toBeNull();
    }
  });

  it("registrable domain", () => {
    expect(registrableDomain("a.b.bbc.co.uk")).toBe("bbc.co.uk");
    expect(registrableDomain("login.paypal.com")).toBe("paypal.com");
  });

  it("defangs links", () => {
    expect(defang("https://evil.com/login")).toBe("hxxps://evil[.]com/login");
  });

  it("header detection", () => {
    expect(looksLikeHeaders(GITHUB)).toBe(true);
    expect(looksLikeHeaders(BODY_ONLY)).toBe(false);
  });
});

describe("link extraction", () => {
  it("does not treat a link's visible text as a separate link", async () => {
    const r = await analyzeEmail(SAMPLES[0].raw);
    expect(r.email.links.map((l) => l.href)).toEqual(["http://micros0ft-security.com/owa/login.php?id=8812"]);
  });
});
