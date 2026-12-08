# Phish Checker design system

The site should feel like a calm, trustworthy security tool with a point of view, not a generic SaaS template. Tokens live in `src/app/globals.css` (`@theme`) and are used as Tailwind classes (`bg-petrol`, `text-muted`, `text-signal`...).

## Colour

| Token | Value | Role |
|---|---|---|
| `paper` | `#f5f2ea` | Page background (warm off-white) |
| `paper-deep` | `#ece7db` | Quiet fills, gauge track |
| `petrol` | `#0e2f3b` | Brand: header, hero, footer, primary button |
| `petrol-2` / `petrol-3` | `#16414f` / `#24596a` | Hover, focus ring, secondary petrol text |
| `mist` | `#b9d3d8` | Secondary text on petrol (8.9:1) |
| `ink` | `#13212a` | Main text on light surfaces |
| `ink-soft` | `#2a3a44` | Body text inside cards |
| `muted` | `#55626a` | Secondary text (5.6:1 on paper) |
| `faint` | `#5f6a70` | Small notes and metadata (5.0:1 on paper) |
| `line` / `line-soft` | `#d8d2c4` / `#e6e1d5` | Borders and dividers |
| `signal` | `#b53a1b` | Warning text and icons on light surfaces (5.2:1) |
| `coral` | `#ef6a4a` | Logo tile, icons on petrol, large shapes only (not small text on light) |
| `signal-soft` | `#fbe6de` | Error and hover tints |
| `highlight` | `#f7d75e` | The highlighter: "scam?", text selection, Suspicious verdict band |

The verdict colours are fixed: High risk `#b42318`, Suspicious `highlight`, Low risk `#1f6b4a` (both dark bands carry white text at 6.4:1 or better). Every text pair must pass WCAG AA (4.5:1, or 3:1 for large text). Check new pairs before shipping.

## Type

- **Schibsted Grotesk** for everything: extra-bold (800) with tight tracking (-0.03em) for headlines, bold for section and card titles, regular for body text.
- **JetBrains Mono** only for real data: the pasted email, URLs, evidence snippets, points and character counts. Never as decoration on labels.
- Body text is at least 16px, and paragraphs stay under about 75 characters wide. Headings use `text-wrap: balance`, paragraphs use `text-wrap: pretty` (set globally).

## Shape and depth

- Corner radii: 14px for main panels, 10–12px for cards and buttons, full pill for example chips and severity badges.
- Shadows are soft, offset and petrol-tinted (`0 30px 60px -30px rgba(14,47,59,.45)`). No hard offset shadows or glow halos.

## Motion

- One authored moment: the highlighter swipe across "scam?" (`.highlighter`, clip-path reveal, 720ms, `--ease-out`).
- Results rise in with a short stagger; the gauge counts up. The scan animation runs while checking.
- Anything pressable uses the `.press` class: `scale(0.97)` on press, 160ms `--ease-out` (`cubic-bezier(0.23, 1, 0.32, 1)`).
- Transitions name their properties; never `transition: all`.
- `prefers-reduced-motion` turns off every movement animation.

## Avoid

These made earlier versions look templated:

- Small all-caps "eyebrow" labels above headings, or "01 / 02" section numbers
- Monospace used just to look technical
- Grids of same-size icon + heading + text cards
- Coloured bars down one side of a card
- Decorative background grids, grain, gradient text, glass blur
- Default blue-on-white SaaS styling, and the Instrument Serif + IBM Plex pairing (both rejected)
