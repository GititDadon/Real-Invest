# Messages and headings

How every message on a page looks, and the text sizes it shares with the
headings. Approved on 2026-12-26 for the Compare page, where it is in use. It
is meant to become the design for every page: other pages still have their own
styles until they move to it.

The approved mockup, case by case (today vs. proposed), is in
[design/compare-messages-mockup.html](design/compare-messages-mockup.html).
The colours, sizes and other shared values are in
[DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) (source: `client/tailwind.config.js`).

## Components

| Component | File | Use |
|---|---|---|
| `Notice` | `client/src/components/common/Notice.jsx` | A message box |
| `NoticeLine` | same file | One short line, e.g. under a field |
| `InfoHint` | `client/src/components/common/RentHint.jsx` | "?" next to a label or value that opens an explanation |

The styles of `Notice` and `NoticeLine` are in `client/src/styles/notice.css`,
which the component imports. They do not depend on any page's CSS.

```jsx
<Notice tone="error" role="alert" onRetry={reload}>לא הצלחנו לטעון את ניתוח ה־AI.</Notice>
<Notice tone="warning" title="ההשוואה מלאה (3 מתוך 3 נכסים)" extra={choices} onClose={close}>
  בחרו נכס להחלפה:
</Notice>
<NoticeLine tone="success" role="status">הנכס בחיפה נוסף להשוואה.</NoticeLine>
```

## A message: one structure, four kinds

- An icon in a white 30px circle at the start (the right side).
- An optional title: 15px, weight 700, in the kind's colour.
- The text: 14px, `--text-secondary`. Without a title, an error or a warning is
  written in its own colour.
- Actions at the end (the left side):
  - a close X, for a message that can be dismissed;
  - or a refresh icon alone, with no text, vertically centred, for "try again".
    Its accessible name and tooltip are "רענון". It turns once when clicked.
- A 1px border, `--radius-md`, padding 12px 14px.

| Kind | When | Colour | Background | Border | Icon |
|---|---|---|---|---|---|
| `info` | What is missing and what to do next | `--primary` | `--primary-light` | `--info-border` | "i" |
| `warning` | A decision is needed before going on (e.g. the comparison is full, or no property is selected yet) | `--warning` | `--warning-bg` | `--warning-border` | "i" |
| `error` | Something failed | `--danger` | `--danger-bg` | `--danger-border` | "!" |
| `success` | Something worked | `--success` | `--success-bg` | `--success-border` | ✓ |

A success is shown only as a `NoticeLine` under the field it belongs to. It
fades out after 7 seconds.

## One line (`NoticeLine`)

13px. `help`: grey (`--text-muted`), no icon. `info`: grey-green with "i"
(an explanation that is not an error). `error`: red with "!".
`success`: green with ✓. `warning`: orange (`--warning`), with no icon of
its own, for something to wait for: the analysis page's autosave line
("שומרים את הניתוח, אל תסגרו את הדף.") shows a spinner in it.
An action inside a line is an underlined button
(`notice-line-action`), e.g. "ביטול הבחירה" or "ניסיון נוסף".

## Text sizes

| Role | Size and weight | Colour |
|---|---|---|
| Page title | 28–40px, 800 | `--text-primary` |
| Section heading | 20px, 800 | `--text-primary` |
| Line under a section heading | 13px | `--text-secondary` |
| Message title | 15px, 700 | the kind's colour |
| Message text | 14px | `--text-secondary` |
| Help line, footnote | 13px | `--text-muted` |
| A missing value (e.g. "לא רלוונטי למגרש") | 14px, 500 | `--text-muted` |

## Writing rules

- Every sentence ends with a period. A title has none.
- Numbers are written in digits: "עד 3 נכסים". Except one, written as a
  word after the noun, as Hebrew says it: "ניתוח אחד, מוכן לפתיחה.", not
  "ניתוח 1".
- The same message appears in one place only at any moment. A field's
  placeholder is not repeated in a help line under it.
- "!" means an error. An explanation is always "?" (`InfoHint`).
- "Try again" is the refresh icon with no text.
- An error that was left over from another page is not shown.

## Decisions on the Compare page

These are the page-specific choices made while reviewing it:

- **Saved properties failed to load:** a single error notice with the API's
  message. The refresh icon reloads the saved list without reloading the page.
  There is no separate empty-state box.
- **How to search is said once:** in the field's placeholder ("הוספת נכס: חיפוש
  לפי עיר, שכונה או כתובת, או קישור מיד 2"); the field has no visible label.
  The line under the field is empty
  until there is a message: a success, "no match", or "ההשוואה מלאה…". While
  typing, the open list explains what happens (e.g. "לחצו על + כדי להוסיף את
  הנכס מהקישור.").
- **Comparison is full:** a `warning` notice with the properties to swap. While
  it is open, the line under the field is hidden. Changing the field
  closes it.
- **Search with no match:** the same text in the open list (red, "!") and,
  after +, under the field (the list closes).
- **One property:** "הוסיפו נכס נוסף" keeps its dashed green box, with no icon.
  The note in the insights card is an `info` notice.
- **No saved properties:** an `info` line under the add bar ("עוד אין נכסים
  להשוואה. שמרו נכסים מהדשבורד או ממאגר הנכסים, או הדביקו קישור מיד 2.",
  with links to both pages), and below it the page as it looks while it
  loads: lighter, with a slower, softer light, not clickable, hidden from
  screen readers. The Deal Analyzer with no property does the same: all but
  the picker (label, field, + and the line under it) as while it loads.
- **Saved properties, none selected:** the same, but in place of the line a
  `warning` notice with no title: "בחרו נכס מהרשימה, או הדביקו קישור מיד 2
  להשוואה." (as on the Deal Analyzer; approved on 2026-12-28). Compare has no
  dashed box for an empty comparison any more.
- **On entering:** no property is selected (not the one saved last), so the
  page opens with this notice. From the first change it is kept in the tab
  as it was left, with properties or without, also between pages; closing
  the tab or logging out empties it again (approved on 2026-12-28).
- **A plot has no rent:** the table and the chart both show "לא רלוונטי למגרש",
  with a "?" that explains why. The chart is always shown, with no message in
  its place.
- **Nothing to add from the list:** the list opens and says why.
- **Success messages:** "הנכס ב… נוסף להשוואה." and
  "הנכס ב… נוסף במקום הנכס ב…".

## Decisions on the Deal Analyzer (ניתוח השקעה)

Approved on 2026-12-28.

- **No property selected:** a `warning` notice with no title under the picker,
  in place of a line, and below it the page as it looks while it loads (as on
  Compare). With saved properties: "בחרו נכס מהרשימה, או הדביקו קישור מיד 2
  לניתוח." With none: "עוד לא שמרתם נכסים. סמנו נכסים בדשבורד כדי שיופיעו
  כאן, או הדביקו קישור מיד 2 לניתוח.", with a link to the dashboard,
  underlined in the notice's colour.
- **Saved properties failed to load:** a red line with "ניסיון נוסף" (no
  change).

## Decisions on the dashboard

- **One source:** the search field, the opportunity map and the list always
  show the same properties: the search, or the marked tab (by default
  "ערים מועדפות"). "כל הנכסים" is Yad2 without a city (מרכז והשרון).
- **One line under the tabs** says what is shown (`components/dashboard/dashboardStatus.js`).
  Order: an error (red, "ניסיון נוסף"), then a property picked on the map
  ("ביטול הבחירה"), then the source with its notes (AI tags, "מוגבל לארבעה
  מקומות", estimated rent).
- **The search stays in the field** with an X; no separate "active search" row.
  A search that is not understood: a red line under the field.
- **Nothing to show:** the map stays empty with no text; one dashed box in the
  list says why. Properties without price or size get a note under the map.
- **Preferred cities with no listings:** the default tab falls back to
  "כל הנכסים", which is then marked, and the line explains it.
- **A plot:** "שכירות: לא רלוונטי למגרש" with "?", and "לבדיקת העסקה".
- **Where a search looked:** a search without a city says so: "לא צוינה עיר,
  ולכן החיפוש נעשה בערים המועדפות: …" (or במרכז והשרון). A region names the
  four cities checked: "בדרום נבדקו 4 מתוך 13 ערים: …". With no results the
  empty box says it instead of the line.
- **The map:** plots are not drawn (their price per m² is of land), with a
  note under the map. The tooltip and the green size line show only for the
  apartment under the mouse or picked, and stay inside the map's frame. On a
  narrow screen a pick scrolls to its card.
- **Last analysis not loaded:** "לא נטען כרגע" with "ניסיון נוסף", never
  "עדיין אין ניתוחים".
- **AI wording:** no provider or key names. "חיפוש ה־AI לא זמין כרגע, ולכן
  החיפוש נעשה בלי AI." The switch says the text goes to an external AI service.
- **No score ring** on dashboard cards.

## Decisions on the property pool (מאגר נכסים)

Approved on 2026-12-27, after a demo of 10 cases.

- **A save failed (bookmark):** an `error` notice with X above the grid, as on
  the dashboard. An error left from another page is cleared on entering.
- **Saved list not loaded:** an `error` notice titled "הנכסים השמורים לא
  נטענו", the text "לכן לא מוצג אילו נכסים כבר שמרתם.", and the refresh
  icon, which reloads only the saved list.
- **First page failed:** "הנכסים לא נטענו." with the refresh icon.
- **A place Yad2 does not know:** an `error` notice, no action. A typed search
  is told to try a city, neighbourhood or street; a city from the menu: "אין
  ביד 2 נכסים בשם ״…״. בחרו יישוב אחר."
- **No properties:** the dashed green box, centred, not red.
- **The day's searches ran out:** an `error` notice, no refresh. After some
  properties loaded it takes the place of "טען עוד" once the loaded ones are
  shown, and says they stay.
- **"Load more" failed:** "נכסים נוספים לא נטענו." with the refresh icon, in
  place of the button.
- **No messages on sort or reset:** the menus already show the choice.
- **The line above the grid** is a `NoticeLine` (14px) with a period, `info`
  when region 1 is shown in place of the preferred cities.
- **End of the list:** "אין נכסים נוספים." as a help line.
