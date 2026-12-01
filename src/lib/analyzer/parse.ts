import { simpleParser, type AddressObject } from "mailparser";
import { parse as parseHtml } from "node-html-parser";
import type { EmailLink, ParsedEmail } from "./types";

const MAX_LINKS = 50;
const KNOWN_HEADERS =
  /^(from|received|subject|to|date|return-path|delivered-to|message-id|mime-version|reply-to|authentication-results|dkim-signature|x-[a-z0-9-]+|arc-[a-z-]+|content-type|cc):/im;

/** Does the paste start with an email header block (vs. just a copied body)? */
export function looksLikeHeaders(raw: string): boolean {
  const head = raw.replace(/^\s+/, "").split(/\r?\n\r?\n/)[0] ?? "";
  const lines = head.split(/\r?\n/).filter((l) => l.trim() && !/^\s/.test(l));
  if (lines.length < 2) return false;
  const headerish = lines.filter((l) => /^[A-Za-z0-9-]+:\s?/.test(l)).length;
  return headerish / lines.length > 0.7 && KNOWN_HEADERS.test(head) && /^from:/im.test(head);
}

function firstAddress(obj: AddressObject | AddressObject[] | undefined) {
  const o = Array.isArray(obj) ? obj[0] : obj;
  const v = o?.value?.[0];
  return v ? { address: (v.address ?? "").toLowerCase(), name: v.name ?? "" } : undefined;
}

function cleanUrl(u: string): string {
  return u.replace(/[.,;:!?)\]}>'"]+$/, "");
}

export function extractTextLinks(text: string): EmailLink[] {
  const out: EmailLink[] = [];
  const re = /\b(?:https?:\/\/|www\.)[^\s<>"'`]+/gi;
  for (const m of text.matchAll(re)) {
    let href = cleanUrl(m[0]);
    if (/^www\./i.test(href)) href = "http://" + href;
    out.push({ href });
  }
  return out;
}

export function extractHtmlLinks(html: string): EmailLink[] {
  const root = parseHtml(html);
  const out: EmailLink[] = [];
  for (const a of root.querySelectorAll("a")) {
    const href = (a.getAttribute("href") ?? "").trim();
    if (!/^https?:\/\//i.test(href)) continue;
    const text = a.text.replace(/\s+/g, " ").trim();
    out.push({ href, text: text || undefined });
  }
  return out;
}

function htmlToText(html: string): string {
  return parseHtml(html).structuredText.replace(/\n{3,}/g, "\n\n").trim();
}

function dedupeLinks(links: EmailLink[]): EmailLink[] {
  const seen = new Map<string, EmailLink>();
  for (const l of links) {
    const key = l.href + "|" + (l.text ?? "");
    if (!seen.has(key)) seen.set(key, l);
  }
  // Prefer entries with visible text; drop a bare duplicate if an anchor with text exists.
  const withText = new Set([...seen.values()].filter((l) => l.text).map((l) => l.href));
  // A URL that only appears as the *visible text* of another link isn't a real destination.
  const anchorTexts = new Set([...seen.values()].map((l) => l.text?.trim().toLowerCase()).filter(Boolean));
  return [...seen.values()]
    .filter((l) => l.text || !withText.has(l.href))
    .filter((l) => l.text || !anchorTexts.has(l.href.toLowerCase()))
    .slice(0, MAX_LINKS);
}

export async function parseEmail(raw: string): Promise<ParsedEmail> {
  const trimmed = raw.replace(/^﻿/, "");

  if (!looksLikeHeaders(trimmed)) {
    // Body-only paste: treat as HTML if it looks like markup, otherwise as plain text.
    const isHtml = /<\s*(html|body|div|a|p|table)\b/i.test(trimmed);
    const text = isHtml ? htmlToText(trimmed) : trimmed;
    const links = isHtml
      ? [...extractHtmlLinks(trimmed), ...extractTextLinks(text)]
      : extractTextLinks(text);
    return {
      hasHeaders: false,
      authHeaders: [],
      text,
      links: dedupeLinks(links),
      attachments: [],
    };
  }

  const mail = await simpleParser(trimmed, { skipImageLinks: true, skipTextLinks: true });
  const html = typeof mail.html === "string" ? mail.html : "";
  const text = (mail.text && mail.text.trim()) || (html ? htmlToText(html) : "");

  const authHeaders: string[] = [];
  let returnPath: string | undefined;
  for (const h of mail.headerLines) {
    if (h.key === "authentication-results" || h.key === "arc-authentication-results" || h.key === "received-spf") {
      authHeaders.push(h.line.replace(/\r?\n\s+/g, " "));
    }
    if (h.key === "return-path" && !returnPath) {
      const m = h.line.match(/<([^>]*)>/) ?? h.line.match(/:\s*(\S+@\S+)/);
      returnPath = m?.[1]?.toLowerCase();
    }
  }

  const links = [...(html ? extractHtmlLinks(html) : []), ...extractTextLinks(text)];

  return {
    hasHeaders: true,
    from: firstAddress(mail.from),
    replyTo: firstAddress(mail.replyTo)?.address,
    returnPath,
    subject: mail.subject,
    authHeaders,
    text,
    links: dedupeLinks(links),
    attachments: mail.attachments.map((a) => a.filename ?? "").filter(Boolean),
  };
}
