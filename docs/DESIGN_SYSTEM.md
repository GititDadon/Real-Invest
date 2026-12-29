# Design system

The shared design values of the site, and how the pages use them. It is drawn
from the four pages that share one look: the Deal Analyzer (ניתוח השקעה),
Compare (השוואה), the analysis history (היסטוריית ניתוחים) and the property
pool (מאגר נכסים). A new page, or a page moving to this look, follows it.

How messages look and are written has its own document:
[MESSAGES_DESIGN.md](MESSAGES_DESIGN.md). This page gives its summary.

## Where the values live

All of them are in one file: [client/tailwind.config.js](../client/tailwind.config.js).

- Its `tokens` object is written to `:root` as CSS variables. The site's CSS
  uses them: `color: var(--text-secondary)`.
- Its Tailwind theme points at the same variables, so a utility gives the same
  value: `tw-text-ink-secondary`.
- Utilities are written with the `tw-` prefix, so an ordinary class name
  (`hidden`, `grid`, `table`) never turns into a Tailwind utility.
- Tailwind's global reset (preflight) is off: `client/src/styles/global.css`
  is the base.
- The theme holds only the palette below. A colour outside it has no utility.

To change a value, change it in `tokens`. The CSS and the utilities both
follow. Do not write a colour, a radius or a shadow directly in a page's CSS
when a token exists for it.

## Colours

| Variable | Utility name | Value | Use |
|---|---|---|---|
| `--primary` | `primary` | `#244B43` | Brand: primary buttons, links, active tab, info messages |
| `--primary-hover` | `primary-hover` | `#1B3933` | A primary button under the pointer |
| `--primary-dark` | `primary-dark` | `#142523` | Text on `--accent`, a property title |
| `--primary-light` | `primary-light` | `#E8F0ED` | Info message background, a field's focus ring |
| `--accent` | `accent` | `#E6D2BC` | Secondary button (beige) |
| `--background` | `background` | `#F6F5F3` | The page |
| `--surface` | `surface` | `#FFFFFF` | Cards, fields |
| `--surface-muted` | `surface-muted` | `#EFEEEB` | A quiet area inside a card |
| `--text-primary` | `ink` | `#17221F` | Titles, values |
| `--text-secondary` | `ink-secondary` | `#596560` | Body text, message text, the line under a heading |
| `--text-muted` | `ink-muted` | `#6B7470` | Help lines, footnotes, a missing value |
| `--text-inverse` | `ink-inverse` | `#FFFFFF` | Text on `--primary` |
| `--border` | `line` | `#E2E5E1` | Card and field borders |
| `--border-hover` | `line-hover` | `#ABBDB5` | A field under the pointer or in focus |
| `--bookmark` | `bookmark` | `#E2BA76` | A saved property's filled bookmark |

### Status and messages

Each kind has a colour (text and icon), a background and a border.

| Kind | Colour | Background | Border | Utility name |
|---|---|---|---|---|
| success | `--success` `#086B50` | `--success-bg` `#E7F2ED` | `--success-border` `#BFDCCD` | `success`, `success-bg`, `success-border` |
| error | `--danger` `#B94040` | `--danger-bg` `#FBECEC` | `--danger-border` `#EDC3C3` | `danger`, `danger-bg`, `danger-border` |
| warning | `--warning` `#956526` | `--warning-bg` `#FAF0E2` | `--warning-border` `#E6CBA2` | `warning`, `warning-bg`, `warning-border` |
| info | `--primary` | `--primary-light` | `--info-border` `#C9DBD3` | `info`, `info-bg`, `info-border` |

Green and red also mean money: a positive cash flow is `--success`, a monthly
mortgage payment or a loss is `--danger`.

## Fonts

| Variable | Utility | Font | Use |
|---|---|---|---|
| `--font-primary` | `tw-font-sans` | Heebo Variable | All text |
| `--font-numbers` | `tw-font-numbers` | Inter Variable | Prices, percentages, figures |

Weights in use: 400, 500, 600, 700, 800.

## Text

### Sizes by role

| Role | Variable | Utility | Size and weight | Colour |
|---|---|---|---|---|
| Page title | `--text-page-title` | `tw-text-page-title` | 28–40px (`clamp(28px, 3.4vw, 40px)`), 800, line height 1.2, letter spacing −0.01em | `--text-primary` |
| Section heading | `--text-section-title` | `tw-text-section-title` | 20px, 800 | `--text-primary` |
| Card or property title | `--text-card-title` | `tw-text-card-title` | 18px, 700 | `--text-primary` or `--primary-dark` |
| Line under a section heading | `--text-help` | `tw-text-help` | 13px | `--text-secondary` |
| Message title | `--text-message-title` | `tw-text-message-title` | 15px, 700 | the kind's colour |
| Message text | `--text-message` | `tw-text-message` | 14px | `--text-secondary` |
| One line (`NoticeLine`), help line, footnote | `--text-help` | `tw-text-help` | 13px | `--text-muted` |
| Note, small label | `--text-note` | `tw-text-note` | 12px | `--text-muted` |
| A missing value ("לא רלוונטי למגרש") | `--text-message` | `tw-text-message` | 14px, 500 | `--text-muted` |
| Body text | `--font-md` | `tw-text-md` | 16px, line height 1.6 | `--text-primary` |

### The scale

`--font-xs` 12px · `--font-sm` 14px · `--font-md` 16px · `--font-lg` 20px ·
`--font-xl` 24px · `--font-2xl` 32px · `--font-3xl` 48px
(utilities `tw-text-xs` … `tw-text-3xl`).

## Spacing

`--space-xs` 4px · `--space-sm` 8px · `--space-md` 16px · `--space-lg` 24px ·
`--space-xl` 32px · `--space-2xl` 48px · `--space-3xl` 64px.

Utilities: `tw-p-md`, `tw-gap-sm` and so on, and Tailwind's own numbers on
4px steps (`tw-p-4` is 16px).

## Corners

| Variable | Utility | Value | Use |
|---|---|---|---|
| `--radius-sm` | `tw-rounded-sm` | 6px | Small tags, skeleton bars |
| `--radius-md` | `tw-rounded-md` (`tw-rounded`) | 10px | Buttons, fields, messages |
| `--radius-lg` | `tw-rounded-lg` | 16px | Cards, the top nav, glass bars |
| `--radius-xl` | `tw-rounded-xl` | 24px | Large panels |
| | `tw-rounded-full` | 9999px | Chips, round icon buttons |

## Shadows

| Variable | Utility | Use |
|---|---|---|
| `--shadow-sm` | `tw-shadow-sm` (`tw-shadow`) | A card at rest |
| `--shadow-md` | `tw-shadow-md` | A card or primary button under the pointer |
| `--shadow-lg` | `tw-shadow-lg` | A dialog, a floating panel |
| `--glass-panel-shadow` | `tw-shadow-glass` | A glass bar |
| `--glass-list-shadow` | `tw-shadow-glass-list` | A list opened from a glass bar |

A field in focus: a `--border-hover` border and a 3px `--primary-light` ring
(`box-shadow: 0 0 0 3px var(--primary-light)`). A field at fault: a
`--danger` border and a 3px `--danger-bg` ring.

## Glass

The filter bars (pool, history, Compare's add bar) and the lists that open
from them are frosted glass.

| Variable | For |
|---|---|
| `--glass-panel-bg`, `--glass-panel-blur`, `--glass-panel-border`, `--glass-panel-shadow` | The bar |
| `--glass-list-bg`, `--glass-list-blur`, `--glass-list-border`, `--glass-list-shadow` | The list that opens from it |
| `--glass-line` | The fine line between the parts of a bar |
| `--glass-hover`, `--glass-active` | A part of a bar under the pointer, and in use |

A bar's glass goes on its `::before`, so a list opening from it can blur the
page behind it too. A `backdrop-filter` on the bar itself would hide the page
from the list's blur.

## Layout

| Variable | Value | Use |
|---|---|---|
| `--content-max-width` | 1600px | The top nav's width on a very wide screen (`tw-max-w-content`) |
| `--sidebar-width` | 260px | The sidebar layout (profile) |
| `--navbar-height` | 72px | The sidebar layout's bar |

The four pages and the dashboard use the top nav (`TopNavLayout`,
`client/src/styles/topnav.css`): a floating bar of clear glass, 48px high,
10px from the top and 16px from the sides, with an underline under the active
page. The dashboard has the same page background as the four pages. Only the
profile keeps the sidebar.

### Narrow screens

The site's CSS uses `max-width`, so the Tailwind screens do too: `tw-md:…`
means "760px or narrower".

| Screen | Up to | Utility prefix |
|---|---|---|
| xl | 1280px | `tw-xl:` |
| lg | 1000px | `tw-lg:` |
| md | 760px | `tw-md:` |
| sm | 640px | `tw-sm:` |
| xs | 400px | `tw-xs:` |

Check every page at 390px wide.

## Motion

`--transition-fast` 150ms · `--transition-normal` 250ms · `--transition-slow`
400ms, all `ease` (utilities `tw-duration-fast` and so on).

## Components

### Page header

The page title (`h1`) in the page-title role, and under it one line in
`--text-muted`. The same on all four pages.

### Section heading

An `h2` in the section-heading role, and under it, when needed, one 13px line
in `--text-secondary`.

### Card

`--surface`, a 1px `--border` border, `--radius-lg` (16px; the analysis
cards use 18px), `--shadow-sm`. No outer white ring. A card that can be
clicked rises 3px and takes `--shadow-md` under the pointer (`.card`,
`.card-interactive` in `client/src/styles/components.css`).

### Buttons

`.btn`, 44px high, `--radius-md`, weight 500 (`components.css`).

| Class | Look |
|---|---|
| `.btn-primary` | `--primary` with white text; `--primary-hover` and `--shadow-md` under the pointer |
| `.btn-secondary` | `--accent` (beige) with `--primary-dark` text |
| `.btn-outline` | Clear with a `--border` border and `--primary` text; `--primary-light` under the pointer |
| `.btn-danger` | `--danger-bg` with `--danger` text |

A disabled button is at 60% opacity. "Try again" is the refresh icon with no
text (see Messages).

### Fields

A 1px `--border` border and `--radius-md`. Under the pointer the
border turns `--border-hover`. In focus: see Shadows. A field at fault gets a
red border and a red `NoticeLine` under it.

### Chips

Fully round corners (999px, `tw-rounded-full`).

### Loading

No spinner when a page loads. The page is drawn as it will look, with grey
bars (`Skeleton`, `client/src/styles/skeleton.css`) in place of the data, and
a light passing over them from right to left every 1.5s. When there is no data
at all (no saved properties, or no property selected), the page keeps this
look, lighter and with a slower, softer light, not clickable and hidden from
screen readers, under a message that says what to do.

A spinner appears only inside a line for something to wait for, e.g. the
analysis page's autosave line.

### Messages

The full rules: [MESSAGES_DESIGN.md](MESSAGES_DESIGN.md).

- **`Notice`**: a message box. An icon in a white 30px circle at the start, an
  optional title (15px, 700, the kind's colour), text (14px,
  `--text-secondary`), and at the end a close X or the refresh icon. A 1px
  border in the kind's border colour, `--radius-md`, padding 12px 14px.
- **`NoticeLine`**: one 13px line, e.g. under a field. `help` (grey, no icon),
  `info` ("i"), `error` ("!"), `success` (✓, fades after 7 seconds),
  `warning` (orange, for something to wait for).
- **`InfoHint`**: a "?" next to a label or value that opens an explanation.
  "!" always means an error.
- **The four kinds**: `info` for what is missing and what to do next;
  `warning` for a decision needed before going on; `error` for something
  that failed; `success` for something that worked (as a line only).
- **Where**: a message sits right by its cause. A page keeps its frame and is
  never swapped for an empty box.
- **Writing**: every sentence ends with a period; a title has none. Numbers in
  digits, except one ("ניתוח אחד"). The same message appears in one place
  only.

## Not yet on the tokens

Values still written directly in the pages' CSS. They will move to tokens in
the next stage, each after approval, since some change a shade or a corner
slightly.

- `#648d80` (a focus outline and a quiet text colour), in 11 places.
- The grey, dark and red of old Tailwind in the pool and `filter-select.css`:
  `#1f2937`, `#374151`, `#4b5563`, `#6b7280`, `#dc2626`, `#fee2e2`, `#0f766e`.
- History's own greens and red: `#1e5f4a`, `#1e6b4f`, `#24745a`, `#c32727`.
- The skeleton grey `#e6eae7`.
- Corners of 8, 9, 11, 12, 14 and 18px.
- Text of 11, 11.5, 12.5 and 13.5px, and sizes in `rem`.
- The pages' widths: Compare 1160px, history 1180px, analysis 1320px.
