# 011 — Align the page's hand-typed motion to the shared tokens

- **Status**: DONE
- **Commit**: 05849a7
- **Severity**: LOW
- **Category**: Cohesion & tokens (7)
- **Estimated scope**: 1 file, ~10 lines (`index.html`, inline `<style>`)

## Problem

After plans 001-010 the page still writes the same curves and near-miss durations by hand in
four places. The repo's own scale lives in `public/assets/system.css:90-91` (`--ease`,
`--dur: 180ms`) and `public/assets/motion/motion.css:17-31` (`--m-in` 150, `--m-out` 120,
`--m-panel` 200, `--m-close` 120, `--m-slide` 240, `--m-ease`, `--m-ease-io`, `--m-ease-enter`).

```css
/* index.html:989-990 — current */
.hero-stage .lf-page { ... transition: opacity 220ms var(--m-ease-enter) 60ms, visibility 0s; }
.hero-stage .lf-page[aria-hidden="true"] { ... transition: opacity 140ms linear, visibility 0s 140ms; }
```

```css
/* index.html:529, 532-540 — current */
  transition: background-color 200ms var(--ease), color 200ms var(--ease);
...
#faq .faq details > summary:hover .faq__no { color: var(--ink); }   /* no transition at all */
```

```css
/* index.html:1278 — current */
  transition: opacity 220ms var(--ease);
```

```css
/* index.html:1328-1331 — current */
  transition: opacity 760ms cubic-bezier(.22, 1, .36, 1),
              transform 760ms cubic-bezier(.22, 1, .36, 1),
              filter 760ms cubic-bezier(.22, 1, .36, 1);
```

Consequences: the screen fade uses 220/140ms where the scale says 200/120; the FAQ row fades its
colour at 200ms while the number inside changes instantly; the card light uses a symmetric 220ms
where the repo's convention is asymmetric (120 out / 150 in); and the privacy statement repeats
`--m-ease-enter` three times as a literal.

## Target

```css
/* crossfade: the outgoing screen on the out token, the incoming one on the panel token */
.hero-stage .lf-page { transition: opacity var(--m-panel) var(--m-ease-enter) 60ms, visibility 0s; }
.hero-stage .lf-page[aria-hidden="true"] { transition: opacity var(--m-out) linear, visibility 0s var(--m-out); }

/* FAQ row: number and label move together, at the hover-in speed */
#faq .faq details > summary { transition: color var(--m-in) var(--m-ease); }
#faq .faq__no { transition: color var(--m-in) var(--m-ease); }

/* card light: out on --m-out, in on --m-in */
.card--open::after { transition: opacity var(--m-out) var(--m-ease); }
@media (hover: hover) and (pointer: fine) {
  .card--open:hover::after { opacity: 1; transition-duration: var(--m-in); }
}

/* privacy statement: the token, not the literal */
.mo-la__type.is-reveal .mo-wd {
  transition: opacity 760ms var(--m-ease-enter),
              transform 760ms var(--m-ease-enter),
              filter 760ms var(--m-ease-enter);
  transition-delay: calc(var(--i) * 58ms);
}
```

The long durations stay: 760ms for the privacy statement and 320ms for the FAQ answer are
deliberate explanatory/disclosure motion, not UI state changes. Add one comment beside each
saying so, so the next reader does not "fix" them into the 300ms budget.

## Repo conventions to follow

- Asymmetric hover timing is the rule, not an exception: `public/assets/motion/motion.css:13`
  ("Hover out runs 120ms against 150ms in") and `motion.css:46` for the duration swap.
- Tokens are read in the page's own CSS already (`var(--ease)`, `var(--dur)`), so the
  `--m-*` names are available without any import.

## Steps

1. Crossfade (`index.html:989-990`): swap 220ms → `var(--m-panel)`, 140ms → `var(--m-out)` in
   both the duration and the `visibility` delay.
2. FAQ row (`index.html:529`): drop the unused `background-color` and switch the colour to
   `var(--m-in)`; add the same transition to `.faq__no` (`index.html:532-539`).
3. Card light (`index.html:1278` and `1281-1283`): `var(--m-out)` at rest, `var(--m-in)` in
   the hover rule.
4. Privacy statement (`index.html:1328-1331`): replace the three literal curves with
   `var(--m-ease-enter)` and add the one-line comment about the deliberate 760ms.
5. FAQ answer (`index.html:575-582`): leave 320ms, add the same one-line comment.

## Boundaries

- Do NOT add new custom properties; use the existing names.
- Do NOT shorten the privacy reveal or the FAQ answer to fit the 300ms UI budget.
- Do NOT change any colour, gradient or layout value.
- Do NOT touch the terminal caret (the only remaining `animation`).

## Verification

- **Mechanical**: `npm run build` completes; `grep -n "cubic-bezier" index.html` shows no
  hand-typed copy of the settle curve outside the two aliases in `:root`-level rules.
- **Feel check**:
  - Hover a FAQ row: the number and the label brighten together, not one after the other.
  - Hover a feature card: the edge light comes in a touch slower than it leaves.
  - Switch screens: the timing still reads as plan 004's fade-through.
  - The privacy statement and the FAQ still take their time.
- **Done when**: the page's state-change motion uses the shared tokens and every literal
  duration left is documented as deliberate.
