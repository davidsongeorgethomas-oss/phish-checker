/** Make a URL or domain unclickable for display: https://evil.com -> hxxps://evil[.]com (safe for client code). */
export function defang(value: string): string {
  return value.replace(/^http/i, "hxxp").replace(/\./g, "[.]");
}

/** Defang every URL inside a piece of text. */
export function defangText(text: string): string {
  return text.replace(/\b(?:https?:\/\/|www\.)[^\s<>"']+/gi, (m) => defang(m));
}
