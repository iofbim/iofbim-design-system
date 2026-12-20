# iofbim-design-system
I of BIM unified web design system

## TL;DR usage

```tsx
// tailwind.config.ts
import preset from '@iofbim/design-system/tailwind-preset'
export default { presets: [preset as any], content: ['./src/**/*.{ts,tsx,mdx}'] }

// src/app/globals.css
@import '@iofbim/design-system/tokens.css';
@tailwind base; @tailwind components; @tailwind utilities;

// src/app/layout.tsx (Next.js)
import { Montserrat, Raleway } from 'next/font/google'
const sans = Montserrat({ variable: '--font-sans', subsets: ['latin','latin-ext'], display: 'swap' })
const alt  = Raleway({    variable: '--font-sans2', subsets: ['latin','latin-ext'], weight: ['300','500','700'], display: 'swap' })
export default ({ children }: { children: React.ReactNode }) => (
  <html lang="en" className={`${sans.variable} ${alt.variable}`}>
    <body className="bg-customBg text-textDark font-sans antialiased">{children}</body>
  </html>
)

// Optional: use DS root class instead of Tailwind utilities
// <body className="ds-root font-sans"> ...
```

## What this package provides

- **React Components**: Button, Input, Select, Combobox, MultiSelect, Menu, Textarea, Card, Label, Dialog, FloatingAddMenu, Table, TopNav, AppNav, AppSettings, ThemeProvider, ThemeToggle.
- **Tailwind preset**: `@iofbim/design-system/tailwind-preset`
  - Maps CSS variables to Tailwind theme: colors, typography families, radii, spacing.
- **CSS tokens and utilities**: `@iofbim/design-system/tokens.css`
  - Defines color tokens (RGB triplets for alpha support), font variables, radius/spacing tokens.
  - Provides small, framework-agnostic utility classes: buttons, chips, panels, gradients, masks, nav items, and `.ds-root` for default background/text/font.

## Opt-in density and corners

Tool apps that want the compact desktop look add classes on `<html>`:

```tsx
<html className="ds-density-compact ds-corners-quiet …">
```

- `ds-density-compact` renders the app at 75% from 1024px up (CSS `zoom` on `body`); phones stay at 100%. The site TopNav keeps its full size, so it is identical across apps. `--ds-zoom` holds the factor: `100vh`/`100dvh` are not zoomed, so viewport-height layouts use e.g. `h-[calc(100dvh/var(--ds-zoom))]`, and screen-pixel measurements divide by it.
- `ds-density-compact-page` does the same for one page when `<html>` is shared with other pages (e.g. a tool inside the website): put it on any element that page renders; it is detected with `:has()` from server-rendered HTML, so there is no flash at 100%.
- `ds-corners-quiet` gives 8px panels (`--radius-xl`, i.e. `.ds-panel` and Tailwind `rounded-xl`) and 6px buttons, fields and facet rows. Use Tailwind `rounded-md` (6px) for rows and small controls in app code.

Do not re-implement these per app; add options here instead.

## Tool app shell

Every IofBIM tool (IDS, LOIN, IFC Schema, …) uses the same frame so they look alike: same width, same place under the floating TopNav, same bar height and footer. The page never scrolls; panels scroll on their own.

```tsx
<TopNav size="md" className="ds-topnav--floating" … />
<div className="ds-app">
  <header className="ds-app__bar">
    <span className="ds-app__title">Project name</span>
    <nav>
      <a className="ds-app__tab" aria-current="page">Requirements</a>
      <a className="ds-app__tab">Export</a>
    </nav>
    <div className="ml-auto">…actions…</div>
  </header>
  <main className="ds-app__main">
    <div className="h-full overflow-y-auto ds-scroll-quiet">…</div>
  </main>
  <footer className="ds-app__footer">
    <span>Notices…</span>
    <span className="ds-app__version">Version 1.2.0</span>
  </footer>
</div>
```

- `ds-app`: one viewport under the TopNav (`--ds-topnav-bottom`, default 59px on screen, plus 1rem), up to 96rem wide (Tailwind `screen-2xl`) with 1.5rem side padding, 0.75rem gaps. Pages that render it use a 16px root font. Below 640px the TopNav is in the flow and the page scrolls normally.
- `ds-app__bar`: the 3.5rem top bar panel; `ds-app__title` for the document/project name; `ds-app__tab` for tabs (active: `aria-current="page"` or `aria-selected="true"`).
- `ds-app__main`: fills the height between bar and footer (`min-height: 0`); put `ds-scroll-quiet` + `overflow-y-auto` on what should scroll.
- `ds-app__footer`: one line at the bottom; `ds-app__version` is the reserved, right-aligned version slot.
- `ds-scroll-quiet`: scrolls by wheel, trackpad, touch and keyboard without a visible scrollbar.

## Dropdowns (no native popups)

Every app uses one dropdown look, never the browser's or the OS's popup:

- `Select` — drop-in for `<select>`: `<option>`/`<optgroup>` children, `value`/`defaultValue`, `onChange(e)` reading `e.target.value`. Opens a `.ds-menu` list (keyboard, type-ahead). `bare` drops the `ds-input` field look for pills and chips styled by the caller. Setting the button's `value` and firing `change` picks an option, so tests and automation work as with a native select.
- `Combobox` — replaces `<input list>` + `<datalist>`: a text field (`value`, `onValueChange`, `options`) with suggestions in the same list.
- `.ds-menu` / `.ds-menu__item` / `.ds-menu__group` — use these classes for any other popup menu (row "⋯" menus, filter popovers) so they match.

Lists are as wide as their longest option (up to the window; long options wrap) and at most 320px tall, scrolling without a scrollbar.

## Tables

`Table` is the one table of every IofBIM app, with `useTableSelection`, `useTableSort`,
`useTableColumns` and `useTablePan` beside it. The look, the widths, the frozen columns and the
gestures live here; the rows, the comparing and any storage stay in the app.

```tsx
const sort = useTableSort();
const columns = useTableColumns({ value: stored, onChange: setStored });
const rows = useTableSelection({ ids: objects.map((o) => o.id), value, onChange: setValue });

<Table widths={["lg", "sm", "md", "xs"]} pinned={1} label={t("objects.table")}
       columns={columns} selection={rows} frameClassName="min-h-0 flex-1">
  <Table.Head>
    <Table.Row>
      <Table.HeadCell sort={sort} sortKey="name">{t("objects.col.name")}</Table.HeadCell>
      <Table.HeadCell>{t("objects.col.appliesTo")}</Table.HeadCell>
      <Table.HeadCell>{t("objects.col.rule")}</Table.HeadCell>
      <Table.HeadCell align="right">{t("objects.col.count")}</Table.HeadCell>
    </Table.Row>
  </Table.Head>
  <Table.Body>
    {shown.map((object) => (
      <Table.Row key={object.id} id={object.id}>
        <Table.Cell title={object.name}>{object.name}</Table.Cell>
        …
      </Table.Row>
    ))}
    <Table.Empty hidden={shown.length > 0}>{t("objects.none")}</Table.Empty>
  </Table.Body>
</Table>
```

Primitives: `Table.Head`, `Table.Body`, `Table.Foot`, `Table.Row`, `Table.Cell`,
`Table.HeadCell`, `Table.Empty`; `caption` gives the table a visible title of its own. A table writes its own `<tr>`s, so an add row, a details row or a
group heading stays the app's own; a row written by hand rather than with `Table.Row` needs
`<td className="ds-table__spacer" aria-hidden="true" />` as its last cell.

**Widths are declared, not negotiated.** `table-layout: fixed` plus a generated `<colgroup>`: a
column is the width it was given rather than the width of its longest cell, so the same column is
the same width on every row and every screen. The scale is `xs` 4rem, `sm` 8rem, `md` 12rem,
`lg` 18rem, `xl` 24rem (`--ds-col-*`), and a column may declare any CSS length instead. The widths
are **absolute**: they follow the interface-size control like everything else, not the viewport,
because these tables sit in panes whose width has nothing to do with the screen's. Every column is
fixed and an inert spacer column takes whatever is left over, so no real column stretches to fill a
wide pane. A cell that would overflow is clipped — give it a `title`.

**`pinned={n}` freezes the leading n columns** (up to 3, which is what the CSS covers). The offsets
are worked out from the declared widths, so a resized frozen column moves the ones after it with
nothing measured. The header row freezes too, and a frozen column's header cell freezes both ways.
There is no right-hand freeze: a row's actions belong inside the frozen block on a table wide
enough to pan.

**Panning, with no scrollbar in sight.** The scroll box is `.ds-scroll-quiet`, so the browser's own
gestures carry it — Shift+wheel, a trackpad's sideways swipe, a tilt wheel, and the arrow keys on
the focused box — and `useTablePan` adds middle-button drag. A hidden scrollbar must not hide the
scroll, so the frame fades whichever edge still has content and the freeze line casts a shadow once
panned. The middle button is the browser's too: autoscroll on Windows and primary-selection paste
on X11 are suppressed on the table, which is the price of the gesture.

**Row selection.** A click picks a row, Ctrl/Cmd+click adds or removes one, Shift+click extends
from the row last picked, the arrow keys move it, Shift+arrow grows it, Ctrl/Cmd+A takes all and
Escape clears. A press with a modifier calls `preventDefault`, so the browser never starts a text
selection under the row selection — but nothing is `user-select: none`, so an unmodified drag still
selects text and a GUID stays copyable by hand. A press that landed on an input, button, link or
label leaves the selection alone. Pass `value`/`onChange` and the app owns the selection; pass
neither and the hook keeps it. The axis is `row`: column selection is only useful where columns are
data, so it is left out until a screen needs it and would arrive as `axis: "column"`.

**Semantics.** Without a selection the table is an ordinary table inside a focusable, labelled
scroll region — that region is how the arrow keys reach the hidden columns. With a selection (or
`grid`) it is a `role="grid"` with one tab stop on the focused row. A table whose *cells* are acted
on — a paint matrix, say — passes `grid` and keeps its own cell focus and gesture: that behaviour
belongs to the app, because it writes the app's commands.

**Sorting** is split: the header button, the caret and `aria-sort` are here, the comparator is the
app's, because only it knows whether a column is text, a number or an IFC class. A third click
clears the sort, so the rows return to the order the app put them in. Nothing is persisted.

**Resizing** is a free drag on a header's right edge, clamped to 32–768px and snapped to 4px;
ArrowLeft/Right resize from the keyboard and Home, Escape or a double-click drop the override.
`useTableColumns` holds the widths as CSS px keyed by column index and hands them up through
`onChange` — the design system stores nothing, so an app decides whether a width outlives the
session.

**Not in it, deliberately:** virtualization (it fights the sticky header and wants a fixed row
height that detail rows and group headings break), cell ranges, column selection and clipboard
export. Each would arrive when a screen needs it rather than on the chance that one might.

Set `--ds-table-bg` on a table that sits on a surface other than `--color-surface`: the frozen cells
inherit the row's background and it has to be opaque, or the scrolling content shows through them.

## Quick start (in a Next.js + Tailwind app)

1) Install or link the package

If inside this monorepo, apps already reference the package via a workspace file path. In an external app, install from your registry and add to `devDependencies`/`dependencies` as needed.

2) Import the Tailwind preset

Create or update your `tailwind.config.{ts,js}` to include the preset and content globs:

```ts
// tailwind.config.ts
import type { Config } from 'tailwindcss'
import preset from '@iofbim/design-system/tailwind-preset'

const config: Config = {
  presets: [preset as any],
  content: [
    './src/**/*.{ts,tsx,mdx}',
    // Ensure tokens and preset are scanned if locally linked
    '../../packages/iofbim-design-system/**/*.{js,cjs,ts,tsx,css}',
  ],
}
export default config
```

3) Import tokens in your global CSS

```css
/* src/app/globals.css */
@import '@iofbim/design-system/tokens.css';
@tailwind base;
@tailwind components;
@tailwind utilities;
```

4) Provide font variables with next/font (recommended)

The preset reads `--font-sans` and `--font-sans2`. Set them in your layout so Tailwind `font-sans` resolves correctly.

```tsx
// src/app/layout.tsx
import { Montserrat, Raleway } from 'next/font/google'
import './globals.css'

const montserrat = Montserrat({ subsets: ['latin','latin-ext'], variable: '--font-sans', display: 'swap' })
const raleway    = Raleway({    subsets: ['latin','latin-ext'], variable: '--font-sans2', weight: ['300','500','700'], display: 'swap' })

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${montserrat.variable} ${raleway.variable}`}>
      <body className="bg-customBg text-textDark antialiased font-sans">{children}</body>
    </html>
  )
}
```

Optionally, replace the Tailwind background/text utilities with the provided `.ds-root` class:

```tsx
<body className="ds-root font-sans">{children}</body>
```

## Available design tokens (high-level)

- Colors: `customBg`, `prim`, `accent`, `highlight`, `textDark`, `textMid`, `textLight`, `textAccent`
- Radii: `--radius-xl`, `--radius-full` (mapped to `rounded-xl`, `rounded-full`)
- Spacing: `--space-xs|sm|md|lg` (available as `spacing` scale in Tailwind)
- Fonts: `font-sans` → `--font-sans`, `font-alt` → `--font-sans2`, `font-serif` → `--font-serif`

Use via Tailwind utilities, e.g. `bg-customBg`, `text-textDark`, `bg-prim/60`.

## Provided CSS utilities (class names)

- Surfaces: `.ds-panel`
- Chips: `.ds-chip`
- Buttons: `.ds-btn`, `.ds-btn--primary`, `.ds-btn--ghost`
- Gradients: `.ds-gradient`, `.ds-gradient-card`, `.ds-gradient-dark`
- Mask: `.ds-mask-horizontal`
- Tables: `.ds-table-frame`, `.ds-table-scroll`, `.ds-table`, `.ds-table__head`, `.ds-table__row`,
  `.ds-table__td`, `.ds-table__th`, `.ds-table__spacer`, `.ds-table__empty`, `.ds-table__sort`,
  `.ds-table__resizer`, and the `--ds-col-xs|sm|md|lg|xl` width scale (see Tables above)
- Nav item: `.ds-nav-item`
- Root defaults: `.ds-root` (background, text color, smoothing, and font family)
- Native checkboxes and radios: `tokens.css` sets their `accent-color` to `--color-brand`, so their
  tick is Blueprint Teal rather than the browser's own blue, matching `.ds-menu__check`. They keep
  the browser's own control otherwise; no Tailwind forms plugin is involved.

Back-compat aliases are also included: `.nav-item`, `.gradientBG`, `.gradientCardBG`, `.gradientBG2`, `.imageMask`.

## Notes

- Ensure your app’s `content` globs include the design-system package files when linked locally so Tailwind can tree-shake correctly.
- To color the browser UI to match your background, set Next.js `viewport.themeColor = "rgb(var(--color-customBg))"`.
