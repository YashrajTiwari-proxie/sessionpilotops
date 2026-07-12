# NorrSpect AI — Application Design Guidelines

> **Purpose:** General design and engineering guidelines for ALL NorrSpect AI applications. Every agent (AI or human) contributing to a NorrSpect codebase MUST follow these principles. When in doubt, match existing patterns — do not invent new paradigms.

<p align="center">
  <img src="data:image/jpeg;base64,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SKkljIQpMGJf150akoCS1J6DEU5F7EVGCwy4oQmZlk0Wjid4JgGYIqy7kadIubuRZjwDUBCDbsAOPu+FUrOESUTUCdHAFMDnq4BcPxDwTqxFIkQXBFdVo4gCChEQQ0of+obXt5oNywSJSIIm+GMYaAEfEfMmpL2kbkgyOsBw93wxoAjkoJPtXGjvCuH8XjbDIQKCGn3qUz3vSySY+4RsCmCDJxqytQ4XJ/gasGDDEN6y+GjwQI5hvWXw1Y/BA04CrY7dQDhLvgjt8ziTkk6KhjpRQAI2nAUbjZihJsV7iHyrq69tCJBgtCWP0Bn6j5m8pqQsCZggzaIfB4HUeZgf+dHGXfBBckuNHQguN4xdMYhci0ZyfH36FhqATK9Uw0mIlsOJOIGOUhCC0n9TuC4e11mwDPk4DIgifXxl34eZC4kzuIFxvoXzZMQj7DBZehyTy4FTpZ4/YoSgLFkjY62BubORZix6LgCYIo4nm6AFqxI7sfw4Eh6CPB1cBd/k7XGmd0iuN87K6QbiSy4rjMmgqZcOC+3MRLA0ZmNmDYMZ/sIcLoRFpnvINXnKqUi1VJkLqejgLv8AO2uJHXAuF/bK+XEYNQfqGqtEDCJUtg/RAvikUlesi2ydikNPMjiTjTL0lwF3+ZtcaZHICvU2XojK8i9iKjBYJd0ITIyyaK89CARQGYIac0RW+zxxZhvmXQkFgR08Zd+HjwOKG6AiPDZemBJAgoRUNIMPrr6p+aDqAEA7gh87MoB0kkTBGfTwl3wQPBDjguwYz92XrhYhU1IX/I1DCw4hBA2X7SNOvj7viit8zihukIj42XsXhighYkGC0D0Ioxrma5R89XJ3eSthbOODg6GNk+2Xsx2xygiEFjtzc+YA3TBHyvY4xcAHFAcwiPey9qDpQR+2KQNsKJjVgqiOW4BIAyKekcAQIWIIDdv+w3NQAiCkxULPF0cCRCBFCFL9q7du3bt27duxNwikXC/tX//aAAwDAQACAAMAAAAQ88888888888888MMMMMMMMMM088U888w40888U88U80w88sw88U88csMc8swk48U880oso8sU40IU8888so8U8480888U8oo8Us8o0888co488U8o4s888csss8U888w8888sos8U888s088c88M8c8888888888888888888//EABQRAQAAAAAAAAAAAAAAAAAAAHD/2gAIAQMBAT8QKf/EABQRAQAAAAAAAAAAAAAAAAAAAHD/2gAIAQIBAT8QKf/EACcQAQACAQQBAwUBAQEAAAAAAAERIVEAEDFBYSAwcYGRocHwUPFA/9oACAEBAAE/EP8AUGjtZDbsAgISvg6lhrlhrlhrlhrlhrlhrlhrlhrlhrlhrlhrlhrlhrlhrlhrlhrlhrlhrlhrf9L9/pN7OkXJ6Bb/ALUr0C9A5Z0ASrjQfjJbdzNAOWjx0RAIWfk1BLJyPKGE19TS3eUmWwF+S1SkNJOEcmhCFCIjZ/5F6ABnpy+3OT+iCj0o5WOFSh8AY0KEppYD5iDiN9zgCJ769BJsnEfAV/WjniMCLwB8XyGhUaMBIxYO9bV6Ra8ZCqEelKOXRy7lAiAA4A62hv1dyKGVi4CxqKKHdHDGN6QTFbzxI6SQEs8lJSIol/GOfmh8QHq4WHuL0AaoZmD2Fwre2gFQTKyFdtJuJ5EHdiI7w8CGfxrvQg6QZVXlXUw4XlKX2R9d1Jn5YAhxMk8pgNTpjRinbKfhBE5HTmIBHlzLs0vaxuP04wNCEgRRGnXB5nXtobHcrzaKOcphmFDYjUPsL3vy9VcmSR2TrI3WyjgJyET7jaRZf4v3vDkLvWSWYFAITLSJnCEI9I6jl0iIuACXxpPd50BUENiUyBOzeMlzgECiregoVMQ0tssHMuAdmGESk5E9pfZI3HTt+qkvrtEMhsnWV+D9+g+MMlOu0lh4oO5/amIwCevBu9hTjwibhNGOBSh8AY0KEpdfj5iDiP4s4AibRTIFykrKfDY2IglChKsQmXICNoGRPYHggNsiOR2Jlk/i/fqPlUBtsC109VwQAGjoRDhvJ4biaBhkQ2kiV0EgJZ5KSkRRHWAcmtDz4A9XJhpyYX5/17DwwW0RPD/L+tpBj1+fmqAgJO3U8WCPZqe9AnzRFmacrBsacCJaEKRFEedPK6Fsdpecy8z41aNBU1IWI0j7EUwMFtQZy7cmAfsZ92zpEhHJqEsyYm4BJQxk930Xd81NiCI5N10xCULQqVLIBExXpN26+LD2oMp/6+dpsAf5+PaPyey/LZL5AewgQpSwNg7jHDAmBk+s37z4UOxBlP8Ax87TYBfz8e2fWGcDTPFTZgkEo7DVP6UYi0vlNDpIp6RZun/AyO0GUv8AXztNgB/Xx7h8yEHADIicI965poEB/wBUhzQkWF9Bu/qdpbr/AJ5htFmT/j52+KR90Pgq8jHpY25y5tiK6ZT2ItExsodSiAFkBOU7v4a+K7lpkc7ej2tfV9wkQuNwv6E9HJjK4XtZ8+fPnz58+c9SWFEqCopueK/1f//Z" alt="NorrSpect Logo" width="80" />
</p>

---

## 1. Identity

**Brand:** NorrSpect — precision AI measurement tools.

**Product personality:** Scientific instruments that feel calm, not clinical. Tools that disappear so the data speaks. The interface is the lab bench; the user is the scientist.

**Core tension resolved:** Industrial precision (accurate, reliable, data-dense) meets consumer approachability (clean, fast, no manual needed). We lean toward the Apple-meets-Adobe aesthetic: lots of white space, one bold accent color, restrained typography, purposeful motion.

---

## 2. Color System

### The one-accent rule

Every NorrSpect application uses **exactly one accent color**. The accent is a vivid lime green (`#ccfc7e`) used consistently for primary actions, active states, progress bars, focus rings, and brand highlights. There is no secondary brand color.

### Full palette

All colors are defined as CSS custom properties in `:root`. **Never hardcode hex values in CSS — always reference the variables.** The only exception is chart reference lines in JavaScript (mean=red, median=amber) which are allowed to break the one-accent rule for data legibility.

| Variable | Hex | Role |
|---|---|---|
| `--primary` | `#ccfc7e` | Lime — accent fill for primary actions, active states, progress |
| `--primary-h` | `#b8f45a` | Deeper lime — hover state |
| `--primary-dark` | `#3e6b00` | Dark green — text on lime, borders, chart primary lines |
| `--primary-text` | `#182700` | Near-black — body text on lime backgrounds |
| `--primary-soft` | `#f2ffe0` | Very light tint — highlight panels, badge backgrounds |
| `--primary-ring` | `rgba(204,252,126,.38)` | Focus ring, soft border glow |
| `--bg` | `#f0f1f3` | App background (light gray, never pure white) |
| `--surface` | `#ffffff` | Cards, sidebar, header, popups |
| `--surface-2` | `#f7f8fa` | Secondary surfaces (input backgrounds, nav, hover fills) |
| `--border` | `#e6e8ec` | Primary borders (separators, inputs, card gaps) |
| `--border-2` | `#edeef1` | Lighter dividers |
| `--text` | `#111318` | Primary text (near-black) |
| `--text-2` | `#3d424d` | Secondary text |
| `--muted` | `#717785` | Labels, card titles, field labels |
| `--muted-2` | `#9da3ae` | Hints, empty states, placeholder text |
| `--danger` | `#d93636` | Destructive actions only |
| `--danger-h` | `#b82d2d` | Danger hover |
| `--success` | `#1a9e4e` | Success (reserve, use sparingly) |

### Rules

- **One accent.** Lime owns primary actions, active states, toggles, progress bars, badges, focus rings. No exceptions.
- **Red and amber** are used ONLY for chart data reference lines (mean, median). They never appear in UI chrome.
- **Dark mode** is not implemented. Do not add it without explicit instruction.
- **Semantic colors** (danger/success) are used only for their named purpose. Never as decoration.

---

## 3. Typography

### Font

**DM Sans** — loaded from Google Fonts with the `opsz` (optical size) axis for crisp rendering at all sizes.

```html
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;0,9..40,800;1,9..40,400&display=swap" rel="stylesheet" />
```

```css
font-family: "DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
```

Do not import any other font. Do not use system fonts as primary — only as the DM Sans fallback chain.

### Type scale

All sizes are hardcoded px values (no scale variable). Match these exactly:

| Context | Size | Weight | Color | Notes |
|---|---|---|---|---|
| Body | 14px | 400 | `--text` | Default for all text |
| Brand product | 13px | 700 | `--text` | e.g. "Plant Studio" |
| Brand studio | 10px | 400 | `--muted` | e.g. "NorrStudio" |
| Card title | 12px | 500 | `--muted` | Intentionally subdued |
| Section label | 11px | 600 | `--muted-2` | Uppercase, `letter-spacing: 0.07em` |
| Panel label | 10px | 700 | `--muted-2` | Uppercase, `letter-spacing: 0.09em` |
| Field label | 12px | 400 | `--muted` | |
| Field hint | 11px | 400 | `--muted-2` | Helper text under inputs |
| Button | 13px | 500 | inherits | All buttons |
| Stat label | 10px | 500 | `--muted-2` | |
| Stat value | 14px | 600 | `--text` | |
| Hero number | 24px (1.5rem) | 800 | `--primary-dark` | Big result display |
| Toggle label | 12px | 400 | `--muted` | |

### Rules

- `uppercase` is used on section/panel labels only. Everything else is natural case.
- Large hero numbers use negative letter-spacing (`-0.03em`) for tightness.
- Font weights: 400 (body), 500 (buttons/labels), 600 (stat values/section labels), 700 (brand/panel labels), 800 (hero numbers). No weight 900.

---

## 4. Spacing & Layout

### Global structure

Every NorrSpect app follows a three-zone layout:

```
┌──────────────────────────────────────────────────────┐
│ HEADER (56px fixed)                                   │
├──────────┬───────────────────────────────────────────┤
│ SIDEBAR  │  MAIN CONTENT AREA                         │
│ (256px,  │  Grid of cards — one primary full-width,  │
│ collapsi-│  then secondary cards in equal columns    │
│ ble)     │                                            │
└──────────┴───────────────────────────────────────────┘
```

### Key dimensions

| Variable | Value | Purpose |
|---|---|---|
| `--header-h` | 56px | Fixed header |
| `--sidebar-w` | 256px | Sidebar (collapses to 0) |
| `--radius` | 12px | Large (modals, popups) |
| `--radius-sm` | 8px | Medium (inputs, preview boxes) |
| `--radius-xs` | 5px | Small (buttons, badges) |

### Spacing conventions

Fixed pixel spacing (not a scale system). Match these patterns:

| Context | Value |
|---|---|
| Sidebar section padding | `16px 14px` |
| Card header padding | `10px 12px` |
| Settings panel padding | `20px 22px` |
| Field gap (label→input) | `3px` |
| Field gap (between fields) | `13px` |
| Section internal gap | `8px` |
| Button height | 30px (standard) / 32px (full-width) |
| Input height | 30px |
| Toggle | 32×18px |

### Grid separator pattern

Card grids use `gap: 1px` with `background: var(--border)` on the grid container. The gap IS the border — hairline separators without box-shadow. **Never increase this gap.**

### Responsive

- `@media (max-width: 1100px)`: collapse to fewer columns, wrap full-width cards
- `@media (max-width: 720px)`: single column stack
- Use `min(580px, 96vw)` for modals/popups to handle small screens

---

## 5. Component Patterns

### Buttons

Three variants, 30px tall, `border-radius: var(--radius-xs)`:

```html
<button class="btn btn-primary">Primary Action</button>   <!-- lime bg -->
<button class="btn btn-danger">Destructive</button>        <!-- red bg -->
<button class="btn btn-ghost">Secondary</button>           <!-- transparent + border -->
<button class="btn btn-ghost icon-btn" title="Icon"> <svg.../> </button>  <!-- 30×30 square -->
<button class="btn btn-primary full-width">Full Width</button>  <!-- 32px tall -->
```

- Active state: `transform: scale(0.96)` — **never use box-shadow on press**
- SVG icons inside buttons: 13×13px, `stroke="currentColor"`
- Transitions: `background` and `box-shadow` at `180ms`

### Cards

Borderless, white, flex column. The 1px grid gap serves as the separator:

```
┌─────────────────────────┐
│ CARD HEADER (40px min)   │  title left (--muted, 12px), actions right
├─────────────────────────┤
│ CARD BODY (flex: 1)      │  content fills remaining space
└─────────────────────────┘
```

- Card title is intentionally subdued (`--muted`, 12px, weight 500) so the data is the star
- Primary card spans full width: `grid-column: 1 / -1`

### Sidebar sections

```html
<div class="sidebar-section">
  <p class="section-label">SECTION NAME</p>
  <!-- content -->
</div>
<div class="sidebar-divider"></div>
```

- Section label: uppercase, 11px, 600, `--muted-2`, `letter-spacing: 0.07em`
- Divider: `1px solid --border-2`
- Sections stack with `gap: 8px` internally

### Empty states

Every card/panel that can be empty gets a centered overlay:

```html
<div class="empty-state">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">...</svg>
  <span>Descriptive prompt telling the user what to do</span>
</div>
```

- `position: absolute; inset: 0;` centered with flexbox
- `color: --muted-2`, `font-size: 13px`, `pointer-events: none`
- SVG: 36×36, `stroke-width: 1.5`, `color: --border` (very faint)
- **Always tell the user what action fills the empty state** (e.g. "Start a session to build the height distribution")

### Toggles

```html
<label class="toggle">
  <input type="checkbox" /><span class="toggle-track"></span>
</label>
```

- 32×18px track, 14px knob
- Off: `--border` track, white knob left
- On: `--primary` track, white knob right (translated 14px)
- Transition: `180ms` with the standard easing

### Fields

```html
<div class="field">
  <label class="field-label" for="id">Label</label>
  <input type="number" id="id" class="field-input" />
  <span class="field-hint">Helper text</span>
</div>
```

- Label: 12px, `--muted`
- Input: 30px height, `--surface-2` background, `1px --border`, `--radius-sm`
- Hint: 11px, `--muted-2`
- Focus: `border-color: --primary-dark; box-shadow: 0 0 0 3px --primary-ring`

### Badges

Pill-shaped (`border-radius: 999px`), `--primary-soft` bg, `--primary-dark` text, `1px --primary-ring` border.

### Settings popup

Tab-based modal: left nav (148px) + right panel (scrollable). Overlay is `rgba(0,0,0,.45)` with `backdrop-filter: blur(5px)`. Size: `min(580px, 96vw) × min(520px, 92vh)`. Active tab has `2.5px --primary-dark` left border.

### Charts

Chart.js with these conventions:
- **Background:** always white (`#ffffff`)
- **Legend:** hidden by default (show only when multiple datasets need distinguishing)
- **Tooltips:** `rgba(15,23,42,0.88)` bg, `cornerRadius: 8`, `padding: 10`
- **Grid lines:** `rgba(100,116,139,0.14)` — extremely subtle
- **Tick labels:** `--muted-2`, 10px
- **Bar fill:** `rgba(62,107,0,0.30)` default, `rgba(204,252,126,0.88)` highlighted
- **Animation:** `0ms` on init, `700ms easeOutQuart` on data update
- **Custom plugins:** register a background-fill plugin (white) for clean PNG export

---

## 6. Motion

### One duration, one easing

```css
--ease: cubic-bezier(.4, 0, .2, 1);
--dur:  180ms;
```

**Everything uses 180ms with the same cubic-bezier.** Buttons, toggles, tabs, sidebar, popups. Exceptions:

| Context | Duration | Easing |
|---|---|---|
| Default (all UI) | 180ms | `cubic-bezier(.4,0,.2,1)` |
| Chart data update | 700ms | `easeOutQuart` |
| Progress bar fill | 120ms | `linear` |
| Button press scale | 100ms | default |

### Keyframe animations

```css
@keyframes fadeIn  { from { opacity: 0 } to { opacity: 1 } }
@keyframes slideUp { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: translateY(0) } }
```

Used for modal/popup entrances only. **No exit animations** — elements just `display: none`.

### Principles

1. Motion is feedback, not decoration. If it doesn't change state, it doesn't animate.
2. No stagger, no choreography, no sequential reveals.
3. Press feedback is scale (`0.96`), never shadow.

---

## 7. Iconography

**Feather/Lucide-style line icons.** 24×24 viewBox, `fill="none"`, `stroke="currentColor"`, round caps and joins.

| Context | Size | Stroke width |
|---|---|---|
| Button inline | 13×13 | 2 |
| Nav/toggle | 14×14 | 2 |
| Toolbar | 16×16 | 2 |
| Empty state | 36×36 | 1.5 |
| Large toggle | 24×24 | 1.8 |

Rules:
- **Every interactive icon is inside a `<button>`.** Icons are never standalone clickable elements.
- SVGs are inlined directly in HTML. No icon font, no sprite sheet, no external library.
- Icons inherit `currentColor` from their parent button.

---

## 8. Engineering Principles

### Philosophy

**Simple tools for complex tasks.** No microservices, no frameworks, no ORMs, no build steps. These are local appliance-style applications — treat them as such.

### Backend

- **Language:** Python 3.11+
- **Framework:** Flask, single module, one global hardware instance
- **One file, one responsibility.** Keep files under 300 lines for the server, 600 for hardware drivers.
- **Route naming:** `/api/<resource>` for collections, `/api/<resource>/<id>` for items. RESTful verbs.
- **JSON in, JSON out.** `request.get_json(force=True)` for POSTs, `jsonify()` for responses.
- **No database.** Persistence is JSON files with atomic writes (`os.replace` of `.tmp`). If data outgrows JSON, SQLite is the next step — not before.
- **Thread safety:** one `threading.Lock` per shared resource. Hardware worker threads run continuously; HTTP handlers only read snapshots.
- **Hardware guards:** every hardware dependency wrapped in `try/except ImportError`. The app must boot and serve placeholders with no hardware connected.
- **Error handling:** route handlers catch hardware errors and return `{"ok": false, "error": str(e)}`. Worker threads wrap their loop in broad `try/except` and never die.

### Frontend

- **Vanilla JS. No framework. No build step. No bundler. No transpiler.**
- **One HTML file, one JS file, one CSS file.** Period.
- **No modules, no imports.** Everything is top-level script. State is module-scope `let`/`const`.
- **DOM access:** `const $ = id => document.getElementById(id);` — all refs captured at top of file.
- **Event listeners:** attached directly to elements, not delegated.
- **Async:** `async/await` with `try/catch`. No `.then()` chains.
- **Polling:** `setInterval` for periodic fetches. No WebSocket, no SSE.
- **Charts:** Chart.js configured declaratively. Custom plugins for background fill and reference lines.
- **State management:** flat variables, direct DOM manipulation. No virtual DOM, no diffing, no reactivity. This is intentional — the UI is simple enough that direct manipulation is clearer than abstraction.
- **CDN dependencies:** Chart.js, chartjs-plugin-zoom, Hammer.js, Google Fonts. All from `cdn.jsdelivr.net` or Google Fonts. No npm.

### Init pattern

All initialization at the bottom of the JS file:
```javascript
loadDevices();
loadSettings();
initChart();
initUi();
```
Each init function is self-contained and safe on a fresh page load.

---

## 9. Interaction Patterns

### Feedback

- **User-initiated actions** (connect, save, rename): surface success/error via a `.feedback` element that auto-hides after 4.5s.
- **Polling/background fetches:** silently catch errors with `catch (_) {}`. Never show errors for background polling.
- **Long operations:** show a progress bar (lime fill on `--border` track) with a timer label. No spinners.

### Empty states

- Every card, panel, or chart that can be empty MUST have a descriptive empty state.
- The empty state text should tell the user **what action to take** to fill it.
- Use a faint SVG icon (36px, `stroke-width: 1.5`, `color: --border`) above the text.

### Settings

- Grouped into a tabbed modal popup, not inline.
- Each tab is a domain (Camera, Display, Chart, etc.).
- Changes that require hardware restart show a hint ("Camera will restart on Apply").
- A single "Apply" button at the bottom commits all settings. Tag generator and branding panels are exceptions — they act immediately.

### Streams

- MJPEG via `multipart/x-mixed-replace` — the only non-JSON endpoints.
- Camera streams have a pause/resume toggle that clears/sets the `<img src>`.
- When paused, a dark overlay (`rgba(12,13,14,.82)`) with a "Resume" button covers the card.

---

## 10. Do's and Don'ts

### DO

- ✅ Use CSS variables from `:root` for all colors, radii, shadows
- ✅ Match existing component patterns (`.btn`, `.field`, `.toggle`, `.view-card`)
- ✅ Add empty states for any new card/panel that can be empty
- ✅ Use Feather-style SVG icons inlined in HTML
- ✅ Keep routes RESTful
- ✅ Guard all hardware imports with try/except
- ✅ Write JSON persistence atomically (`os.replace`)
- ✅ Use `async/await` for all fetch calls
- ✅ Put heavy processing in worker threads, not HTTP handlers
- ✅ Use lime (`--primary`) for all accent/active/primary states
- ✅ Keep JS flat — no modules, no classes, no framework
- ✅ Animate with `var(--dur) var(--ease)` — 180ms, one curve
- ✅ Use `--muted` / `--muted-2` for labels, never for data values
- ✅ Make card titles subdued so data is the visual star
- ✅ Boot the app with no hardware — always serve a placeholder

### DON'T

- ❌ Hardcode hex colors in CSS (use variables)
- ❌ Add a second accent color — lime is the only brand color
- ❌ Use box-shadow on buttons for press state — use `transform: scale(.96)`
- ❌ Add a build step, bundler, transpiler, or npm dependency to the frontend
- ❌ Use a database — JSON files with atomic writes are the persistence layer
- ❌ Add dark mode without explicit instruction
- ❌ Create multiple JS or CSS files — one of each, period
- ❌ Use a CSS preprocessor (Sass/Less/Tailwind) — hand-written CSS only
- ❌ Import a font other than DM Sans
- ❌ Add exit animations — elements just `display: none`
- ❌ Stagger or choreograph entrance animations
- ❌ Use red/amber outside of chart reference lines
- ❌ Create per-request hardware instances — one global object
- ❌ Let a worker thread die — wrap loops in broad try/except
- ❌ Add authentication, CORS, or rate limiting — these are local appliances
- ❌ Increase the grid gap — `1px` with `background: --border` is the separator
- ❌ Use spinners — use progress bars with timer labels for long operations
- ❌ Show errors for background polling — silently catch them
- ❌ Use a legend on single-dataset charts

---

## 11. Adding a New Feature — Checklist

### Backend
1. Add the method to the hardware class (or a new module if it's a distinct domain)
2. Add the Flask route following `/api/<resource>` pattern
3. If persistence is needed, use `_load_json`/`_save_json` with a new JSON file; add filename to `.gitignore`
4. Guard any new hardware/library imports with try/except
5. Keep the file under its line target (300 server / 600 driver)

### Frontend
6. Add HTML to `index.html` using existing component classes — do not invent new classes
7. Add JS to `app.js`: state vars at top, DOM refs in the ref block, listeners near similar features, init call at bottom
8. Add styles to `style.css` using `:root` variables, matching existing patterns
9. If it's a card: add an empty state overlay
10. If it's a settings panel: add a tab to the settings nav and a panel div
11. If it's a new chart: use Chart.js, white background, subtle grid, `--muted-2` ticks

### Verification
12. `python -m py_compile *.py` — no syntax errors
13. `node --check static/js/app.js` — no syntax errors
14. Test via Flask test client for API routes
15. Verify the page renders and new element IDs are present
16. Check the app still boots with no hardware connected (placeholder flow)

---

## 12. Package Management

- **Python:** `uv` (not pip directly). `uv add <package>`, `uv lock`, `uv sync`.
- **Lockfile:** `uv.lock` is committed. `.venv/` is gitignored.
- **Python version:** pinned via `.python-version` (e.g. `3.11`).
- **Frontend:** no package manager. CDN scripts only. No `package.json`, no `node_modules`.

---

## 13. File Organization

```
project-root/
├── app.py              Flask server (routes, persistence)
├── camera.py           Hardware driver (camera + processing pipeline)
├── taggen.py           Tag generator (if applicable)
├── pyproject.toml      Python deps + metadata
├── uv.lock             Lockfile
├── .python-version     Python pin
├── .gitignore
├── DESIGN.md           This file
├── README.md           Project documentation
├── templates/
│   └── index.html      Single-page HTML shell
├── static/
│   ├── css/
│   │   └── style.css   All styling (one file)
│   ├── js/
│   │   └── app.js      All client logic (one file)
│   └── *.jpg           Branding assets
└── *.json              Runtime persistence (gitignored)
```

Rules:
- One HTML file, one JS file, one CSS file. Do not split.
- Runtime persistence files (`.json`) are gitignored.
- `dataset/` or similar output directories must be gitignored.
- Branding assets go in `static/`, not the project root.