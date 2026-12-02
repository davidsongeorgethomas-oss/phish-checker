import { describe, expect, it } from "vitest";
import { analyzeEmail } from "./index";
import { classifyInput } from "./input";

describe("classifyInput", () => {
  it("detects a single link", () => {
    expect(classifyInput("https://example.com/login")).toEqual({ kind: "link", text: "https://example.com/login" });
  });

  it("fixes a stray space after https://", () => {
    expect(classifyInput("https:// google.com")).toEqual({ kind: "link", text: "https://google.com" });
  });

  it("adds https:// to a bare domain or domain with a path", () => {
    expect(classifyInput("google.com").text).toBe("https://google.com");
    expect(classifyInput("  paypal-secure.top/verify?id=1 ").text).toBe("https://paypal-secure.top/verify?id=1");
  });

  it("detects a single email address, including <...> and mailto:", () => {
    expect(classifyInput("wosag27054@jobkeeping.com")).toMatchObject({ kind: "address", addressDomain: "jobkeeping.com" });
    expect(classifyInput("<alert@Example.COM>")).toMatchObject({ kind: "address", addressDomain: "example.com" });
    expect(classifyInput("mailto:help@paypal.com")).toMatchObject({ kind: "address", addressDomain: "paypal.com" });
  });

  it("treats anything with more than one word as an email", () => {
    expect(classifyInput("Dear customer, verify at https://x.example.com").kind).toBe("email");
    expect(classifyInput("hello").kind).toBe("email");
  });
});

describe("single link and address checks", () => {
  it("flags a lookalike link pasted on its own", async () => {
    const r = await analyzeEmail("http://paypal.com-secure-login.top/verify");
    expect(r.inputKind).toBe("link");
    expect(r.findings.map((f) => f.id)).toContain("link-only");
    expect(r.level).not.toBe("low");
  });

  it("checks the domain of a lookalike sender address", async () => {
    const r = await analyzeEmail("no-reply@micros0ft-security.com");
    expect(r.inputKind).toBe("address");
    expect(r.findings.map((f) => f.id)).toContain("address-only");
    expect(r.score).toBeGreaterThan(0);
  });

  it("notes free email services for a bare address", async () => {
    const r = await analyzeEmail("john.carter.ceo@gmail.com");
    expect(r.findings.map((f) => f.id)).toEqual(expect.arrayContaining(["address-only", "address-free-mail"]));
  });

  it("does not show the 'message body only' note for a link", async () => {
    const r = await analyzeEmail("https://example.com");
    expect(r.findings.map((f) => f.id)).not.toContain("no-headers");
  });
});
