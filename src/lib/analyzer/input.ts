/** What the user pasted: a whole email, a single link, or a single email address. */
export type InputKind = "email" | "link" | "address";

const EMAIL_ADDRESS = /^[^\s@<>()"]+@((?:[a-z0-9-]+\.)+[a-z]{2,})$/i;
const URL_WITH_SCHEME = /^https?:\/\/[^\s]+$/i;
const BARE_HOST = /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d{1,5})?(?:[/?#][^\s]*)?$/i;

/**
 * Work out what was pasted and tidy it up:
 * - "https:// example.com" (stray space after the scheme) becomes "https://example.com"
 * - a bare "example.com/path" becomes "https://example.com/path"
 * Anything with more than one word is treated as an email.
 */
export function classifyInput(raw: string): { kind: InputKind; text: string; addressDomain?: string } {
  const fixed = raw.trim().replace(/\b(https?:\/\/)\s+/gi, "$1");
  if (/\s/.test(fixed)) return { kind: "email", text: raw };

  // Accept a single token wrapped in <...> or quotes, e.g. "<alert@example.com>".
  const token = fixed.replace(/^[<"'(]+|[>"')]+$/g, "").replace(/^mailto:/i, "");

  const addr = token.match(EMAIL_ADDRESS);
  if (addr) return { kind: "address", text: token, addressDomain: addr[1].toLowerCase() };
  if (URL_WITH_SCHEME.test(token)) return { kind: "link", text: token };
  if (BARE_HOST.test(token)) return { kind: "link", text: `https://${token}` };
  return { kind: "email", text: raw };
}
