# 012 — Stop the decorative pills from answering the pointer

- **Status**: REVERTED (author request)
- **Commit**: 05849a7
- **Severity**: LOW
- **Category**: Purpose & frequency (1), Accessibility (6)
- **Estimated scope**: 1 file, 2 CSS lines + 7 inline attributes (`index.html`)

## Problem

The hero's category pills are decorative spans — `aria-hidden="true"`, `cursor: default`, no
href, no handler — yet they tint their border on hover:

```css
/* index.html:802-817 — current */
.cat-pill {
  ...
  cursor: default;
  transition: border-color var(--dur) var(--ease), background-color var(--dur) var(--ease);
}
.cat-pill:hover { border-color: var(--c, var(--accent)); }
```

The hover outlines a control that cannot be activated: a pointer user clicks it and nothing
happens, and on touch the tint sticks after a tap. The `background-color` in the transition is
never changed, so half the transition is dead. The per-pill `style="--c:…"` exists only to feed
that hover rule.

## Target

The pills are part of the sentence and stay still. No hover tint, no dead transition, no unused
custom property per pill.

```css
/* target */
.cat-pill {
  ...
  cursor: default;
}
/* no .cat-pill:hover rule */
```

```html
<!-- target: the seven spans keep their text, lose style="--c:…" -->
<span class="cat-pill" aria-hidden="true">Games</span>
```

## Repo conventions to follow

- Decorative markup is inert elsewhere on the page: the eyebrow's dot strip (`index.html:1424`)
  and the app illustrations (`role="img"`) have no hover states.
- The category order and dots still carry the colour key; the pills only repeat the names, and
  the `sr-only` sentence above them (`index.html:1427`) already reads them to screen readers.

## Steps

1. Delete the `transition` and `transition: ...` line inside `.cat-pill` (`index.html:815`).
2. Delete `.cat-pill:hover { … }` (`index.html:817`).
3. Remove `style="--c:#…"` from the seven `.cat-pill` spans in the hero lead
   (`index.html:1428`); leave the `style="--c:…"` on the seven `.cat-strip i` dots
   (`index.html:1424`) untouched.

## Boundaries

- Do NOT remove the pills, their text, or the `aria-hidden`/`sr-only` pair.
- Do NOT turn the pills into links or filters; that is a product decision, not a motion fix.
- Do NOT touch the dot strip or any other `--c` consumer.

## Verification

- **Mechanical**: `npm run build` completes.
- **Feel check**:
  - Hover a pill: the text and border do not change; the pointer stays an arrow.
  - Tap a pill on a touch device: no stuck border after the tap ends.
  - The eyebrow dots keep their colours.
- **Done when**: no rule on the page gives a non-interactive element a hover-only state change.
