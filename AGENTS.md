# Agent rules: Naive UI in Listify

The cabinet is built with Naive UI. Use existing Naive UI components, props and theme tokens.
Do not hand-roll replacements or invent APIs, class names, CSS variables or props.

## Where to look before writing UI

The Naive UI docs are published for agents. Read them instead of guessing:

- Index of every page: https://www.naiveui.com/llms.txt
- Every page plus every demo source (large): https://www.naiveui.com/llms-full.txt
- Any single page as Markdown: add `.md` to its URL
  - component: https://www.naiveui.com/en-US/components/button.md
  - guide: https://www.naiveui.com/en-US/docs/customize-theme.md
  - Chinese mirror: replace `en-US` with `zh-CN`

Component `.md` pages contain the full API and the source of every demo. Start there, then
match the project's existing usage.

Required workflow:

1. Open the relevant component `.md` page and read its API and demos.
2. Search this repo for an existing use of the component or a similar pattern. Reuse it.
3. Check the installed version: `package.json` pins `naive-ui` `2.36.0`. The website documents
   the latest release, which is newer. Verify an API exists in
   `node_modules/naive-ui/es/<component>/src/*.d.ts` before using it.
   Example: `NFlex` was added in 2.37 and is not available here. Use `NSpace` / `NGrid`.
4. If the look must change, change the shared theme (below) before touching CSS.
5. Run the checks listed at the bottom.

## Imports and components

- Import components explicitly by name from `naive-ui`, one per line for multiple names
  (ESLint enforces `object-curly-newline`):

  ```js
  import {
    NButton,
    NSpace,
    NText
  } from 'naive-ui'
  ```

- There is no global `app.use(naive)` and no auto-import plugin. Do not add one.
- Use the Naive UI component for the job before writing raw HTML:
  - buttons: `NButton`; inputs and selects: `NInput`, `NInputNumber`, `NSelect`, `NCheckbox`,
    `NRadio`, `NSwitch`, `NAutoComplete`, `NDatePicker`
  - forms and validation: `NForm`, `NFormItem`
  - layout: `NSpace`, `NGrid` + `NGridItem` (or `NGi`), `NLayout`, `NLayoutHeader`,
    `NLayoutSider`, `NLayoutContent`, `NLayoutFooter`, `NDivider`, `NCard`
  - text: `NText`, `NP`, `NH1`-`NH6`, `NA`, `NUl`, `NOl`
  - overlays: `NModal`, `NDrawer`, `NTooltip`, `NPopover`, `NDropdown`, `NPopconfirm`
  - feedback: `useMessage`, `useDialog`, `useLoadingBar`; `NSpin`, `NSkeleton`, `NEmpty`, `NAlert`,
    `NProgress`, `NResult`, `NTag`, `NBadge`
  - data: `NDataTable`, `NList`, `NTabs`, `NCollapse`, `NTree`, `NPagination`, `NTimeline`
  - icons: `NIcon` with `phosphor-vue` icons; use `src/utils/render-icon.js` when rendering an
    icon through a Naive prop such as `:render-icon` or dropdown `icon`
- Do not add another UI kit, CSS framework or icon library. Country flags use `flag-icons`.
- Use documented props, slots and events with their real names (`v-model:value`, `v-model:show`,
  `@update:value`, etc.). Never guess a prop or slot; confirm it on the `.md` page and in the
  installed `.d.ts`.
- Use existing wrappers and patterns under `src/components/{base,layout}/ly-*/` and
  `src/features/<feature>/components/ly-*/` when they fit. Follow the existing `LyName.vue` folder
  layout (`ly-name/LyName.vue`).

## Theming and styles

- Do not import `darkTheme`, create themes, or wrap components in your own `NConfigProvider`.
  `src/AppProvider.vue` owns `NConfigProvider` (theme, overrides, breakpoints), `NGlobalStyle` and
  the message/dialog/loading-bar providers.
- All design tokens live in `src/theme.config.js`:
  - `globalOverrides` for tokens shared by both themes
  - `lightThemeOverrides` and `darkThemeOverrides` for theme-specific values
  - add or adjust both light and dark values when the change is colour-related; never edit only one
    theme and leave the other broken
- In JS, read theme values with `useThemeVars()` from `naive-ui` (see `PublicDirectoryPage.vue`,
  `LyMemberCard.vue`). In component CSS, use Naive UI's CSS variables such as
  `var(--n-border-color)`, `var(--n-text-color)`, `var(--n-color-target)`,
  `var(--n-primary-color)`.
- Do not hardcode hex/rgb colours in cabinet components or invent new CSS variables when a Naive
  token or `theme.config.js` override exists. Category colours come from
  `themeStore.categoryColor(tag)`, not from local palettes.
- Prefer component props and `theme-overrides` over CSS. If a one-off style is unavoidable:
  use `<style lang="scss" scoped>`, keep it minimal, and reach into a Naive internal class only
  with `:deep()` and only for layout/sizing. Do not copy library CSS, override global `.n-*`
  selectors, or add `!important`. Existing `:deep()` rules are precedent, not a licence to
  restyle components wholesale.
- Do not mutate Naive internal DOM with `document.querySelector` when a documented method, slot
  or prop exists.
- `src/landing/**` is the standalone marketing page (vanilla Vue + CSS tokens in
  `src/landing/styles/01-tokens.css`). Do not introduce Naive UI components or theme config there,
  and do not add colour literals outside `01-tokens.css` (`npm run check:tokens` enforces it).

## Interaction, state and text

- `useMessage()`, `useDialog()` and `useLoadingBar()` are available inside `setup` because
  `AppProvider.vue` registers their providers. Do not call them outside component setup. There is
  no notification provider or `useNotification` usage; use `useMessage` or add the provider in
  `AppProvider.vue` only if a feature genuinely needs it.
- Use `vue-i18n` (`useI18n()` / `t('key')`) for every user-visible string: labels, placeholders,
  tooltips, button text, empty states, confirmations. No hardcoded English or Russian in
  templates or scripts. Add the key to all catalogs in `src/i18n/locales/*.json` and keep `en.json`
  as the reference. Prefer existing keys (`common.*`, `controls.*`, etc.) before adding new ones.
- Keep data loading/empty/error states explicit with Naive components (`NSpin`, `NSkeleton`,
  `NEmpty`, `NAlert`) instead of custom spinners or blank blocks.
- Confirmation of destructive actions uses `NPopconfirm` or `useDialog` (`dialog.warning` /
  `dialog.error`), matching existing components; success/failure feedback uses `message`.

## Project conventions that still apply

- Vue 3 `<script setup>`, Composition API, Pinia stores under `src/stores/`.
- ESLint rules in `.eslintrc.cjs` are binding: 2-space indent, attribute order, multi-line props
  for two or more names, max 3 attributes per line in single-line templates, multiline closing
  bracket rules.
- Do not edit unrelated files or reformat them. Check `git status` first; landing and locale files
  are often in flux.
- No new dependencies for UI, styling, icons or animation without a concrete need; use installed
  `naive-ui`, `phosphor-vue`, SCSS and existing helpers.

## Checks

Run the checks relevant to your change:

- `npm run check:tokens` — no colour literals outside the landing token palette
- `npm run check:locales` — landing locale catalogs match English keys
- `npx eslint <changed files>` — lint without auto-fixing unrelated files
- `npm run build` — when templates or theme code changed; `prebuild` runs both checks

If the UI changed, verify it in the browser (light and dark) and check the console for Vue
warnings. If an API you need is missing from 2.36, either use the 2.36 equivalent or say so
instead of inventing one.
