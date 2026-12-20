# Agent Guide (Design System)

Scope: this file applies to the `packages/iofbim-design-system` package and code within this directory.

## Purpose

Expose a Tailwind preset, CSS tokens/utilities **and React components** used by apps in this monorepo.
`dist/index.d.ts` is the authority on what is exported — check it rather than this file.

## Exports

- `@iofbim/design-system/tailwind-preset` – Tailwind theme mapping for colors, fonts, radii, spacing.
- `@iofbim/design-system/tokens.css` – CSS variables (tokens) and utilities (e.g., `.ds-btn`, `.ds-panel`, `.ds-root`, `.ds-table`).
- `@iofbim/design-system` – React components and hooks (Button, Input, Select, Combobox, MultiSelect, Menu, Dialog, FloatingAddMenu, Card, Label, Textarea, Table, TopNav, AppNav, AppSettings, ThemeProvider, ThemeToggle, and the table hooks). Run `npm run build` after changing them; apps consume `dist/`.
- Tests: `npm test` (Vitest + jsdom, beside the source). `npm run typecheck` is `tsc --noEmit`.
  The devDependencies are installed by the consuming monorepo's workspace install (this package is
  always a submodule of one), so `package-lock.json` here is not the install path and is left as is.

## Usage Patterns

- Apps import `tokens.css` in their global stylesheet before Tailwind layers.
- Apps include the preset via `presets: [preset]` in `tailwind.config.{ts,js}`.
- Fonts are normally provided via `next/font` to set `--font-sans` and `--font-sans2`. Defaults exist to avoid invalid CSS, but `next/font` is recommended.
- Background and base text color can be applied via Tailwind utilities (`bg-customBg text-textDark`) or with the `.ds-root` utility class.

## Token Notes

- Colors are RGB triplets so opacity utilities (e.g., `/60`) work with Tailwind.
- Font variables: `--font-sans` (Montserrat) and `--font-sans2` (Raleway) have safe defaults in `tokens.css`. Apps may override with `next/font`.
- Spacing and radii tokens map into Tailwind via the preset.

## Contributing

- If adding tokens, update both `tokens.css` and `tailwind-preset/index.cjs` to keep Tailwind utilities in sync.
- Keep utilities lightweight and framework-agnostic.
- Avoid adding opinionated global CSS; prefer opt-in utilities like `.ds-root`.
- App density and corner styles are shared opt-ins (`.ds-density-compact`, `.ds-corners-quiet`, `--ds-zoom`); apps must not copy them locally.

