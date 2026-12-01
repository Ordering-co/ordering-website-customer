# Theming rules

How UI code in this repo gets its look from the theme: stay inside the theme's
tokens, reuse what exists, and know when (and where) to add something new.
Read this before touching any `styles.js`, any primitive in `src/ui/src/styles/`
or `product.schema.json`.

The schema format itself (nodes, types, aliases, `follows`, `derive`,
`inherits`, editor metadata) and its versioning rules are documented by the theme engine
(`@orderingco/ordering-theme-engine`, the version pinned in `package.json`):

- in the installed package, `node_modules/@orderingco/ordering-theme-engine/docs/`, when that version ships its docs;
- otherwise in the engine's repository, [`docs/`](https://github.com/Finitless-com/ordering-theme-engine/tree/master/docs) (`schema-format.md`, `creating-a-schema.md`), at the tag of that version (`v<version>`).

This page is about how the web uses it.

## 1. The theme decides

- Every visual value comes from the theme: colors, spacing, radii, borders,
  shadows, typography, icon and control sizes, opacity, motion, images and
  what is shown. Nothing is hard-coded in a component: no hex, `rgba()`, `px`,
  `ms` or font name written in a `styles.js`.
- The theme always arrives complete and valid: `theme.values` is the site's
  theme completed by the engine's runtime (`complete` of
  `@orderingco/ordering-theme-engine/runtime`, in `src/utils/appTheme.js`) with
  `src/theme.compiled.json`, the schema compiled by `pnpm theme:compile` (its
  defaults with the rule of each value), checked by api-core's own rules:
  - every key of the schema is there; one the theme leaves out is the default;
  - a value the web does not understand is the default, never empty: another
    kind than the default's, an option the schema does not list, an invalid
    color (a color is a hex, `rgb()` / `rgba()` or `transparent`; an alias
    such as `{color.primary}` is not one), or null where the default is not
    null (borders and shadows may be null: none);
  - a number is clamped to the editor's `min` / `max` of its node (on a level
    control, widened to its scale's levels), else to the format's range;
  - a text style, a border and a shadow are checked field by field: an invalid
    or missing field is the default's (a text style without a `family` keeps
    none);
  - a key the schema lacks is dropped. The open blocks are checked by what
    they hold: a platform's overrides (`platforms.mobile_web`) by the rules of
    the component, visibility key or page they change; a group's `scope` by
    the rules of each component it may change, completed from the theme's own
    (already checked) component; a page's `sections` keep the theme's order
    with only that page's sections; a slot's axes are only those its schema
    declares, each a part of its component; an image is an `http(s)` URL of up
    to 2048 bytes or `''` (none: the web then uses the bundle's image); `site`
    settings by their options, `max_length` (in code points) and `pattern`;
    `modes.dark` keeps only colors that name a schema color (the web reads
    `modes.dark.color`: «Dark mode» below).

  Readers rely on it: do not re-check options or ranges, and do not write
  fallbacks that duplicate a default.
- The theme also arrives as CSS: `theme.css` is its view (`toCss` of
  `@orderingco/ordering-theme-engine/css`, built by `src/utils/appTheme.js`
  once per theme, each component the first time it is read), every value
  converted by its type in the schema (a length `'12px'`, a border
  `'1px solid #…'` or `'none'`, a shadow with its sides and drop shadow, a
  text style's declarations, the tokens with Identity applied, each
  component's motion). Paint from the view; read `theme.values` only to
  compute (sums, comparisons, nulls, options).
- Never build a theme by spreading values (`{ ...theme, values: … }`): its
  view keeps the old CSS. Build it with `buildAppTheme` (tests:
  `themeWithValues`, `rebuildTheme`), or read what you need directly. The helpers take no fallback argument
  and read the theme as it is; only what the schema lets be null (a border,
  a shadow, an empty image, a slot's axis, a `platforms.mobile_web`
  override) needs handling.
- What the theme sets is not overridden in the front. If something looks wrong
  with the defaults, fix the default in the schema, not the CSS.
- If no token or component property fits a spot, do not invent a value: say so
  (an exception, with its effect) and ask. A value off the scale is a design
  decision, not a coding one.

### Dark mode

A theme whose `appearance` is not `light` has a second, whole theme in
`theme.dark` (`{ values, css, themeMeta, light }`, built by
`src/utils/appTheme.js`; `light` is the light theme).
`themeForAppearance(theme, 'dark')` returns it, and every helper reads the theme
it is given, so a component needs nothing for dark mode: no mode checks and no
dark values of its own (logos and illustrations, below, are the exception). `ThemeProvider` hands down the dark theme while
`<html data-appearance="dark">` (`useDocumentAppearance`,
`src/ui/hooks/useDocumentAppearance.js`; it only reads the attribute), and
`ThemeCssVariables` writes the catalog on `:root` and again under
`[data-appearance='dark']`. A theme passed to a piece from outside the provider
stays the light one.

Who sets the attribute: the script `#appearance-boot` of `index.html`, before
the first paint, with `color-scheme` and `theme-color`. A theme whose
`appearance` is `light` or `dark` forces it; `both`, or no node, follows the
visitor's saved choice (`localStorage` `ordering-appearance`), else
`prefers-color-scheme`. The app reaches it through `src/utils/appearance.js`:
`getAppearancePreference`, `setAppearancePreference('system'|'light'|'dark')`
and `applyThemeAppearance` (App.js, for a theme that arrives after the boot).
The inactive project page has its own copy of the `both` rule.

The visitor's control is `AppearanceToggle`
(`src/ui/src/components/AppearanceToggle`): system, light or dark in a
`RadioGroup segmented` (`components.tabs`, always its `pill` style: `underline`
and `plain` are transparent and would not read on every footer), in the menu panel
(`SidebarMenu`) and in `Footer`, `bare` included (the landing's own footers). It
renders nothing unless `themeAppearance(theme)` is `both`, reads the choice with
`useAppearancePreference`, and in a server render marks no option.

Its colors (`darkColors`, `src/utils/darkPalette.mjs`):

1. The base colors are derived in OKLCH: neutrals keep their hue at a fixed
   lightness with little chroma; brand, state, rating and favorite colors keep
   hue and chroma, lighter, with at least 3:1 on the surface and `on_*` in
   black or white. A theme whose page is already dark keeps its own colors.
2. `modes.dark.color` replaces any color, derived ones included.
3. The derived colors (`*_pressed`, `*_subtle`, `*_text`) follow the schema's
   `derive` rules over that palette.
4. Components, pages and platform overrides move with their token
   (`remapColors`). The API sends them resolved, so `src/theme.dark-map.json`
   (written by `pnpm theme:compile` from the schema's aliases and the button's
   matrix; checked by `theme:verify`) says which token each one follows. A
   color the theme set apart from it moves only when every token of its role
   (fill, text, line; the property's name says it: a background, `checked` or
   `main` is a fill, a `*_color`, `active` or `inactive` is text, a border,
   `indicator` or `unchecked` is a line) with that value moves to the same color; when they are
   all neutral surfaces it takes `surface`, else `surface_alt`, else
   `background`; a background that is no fill token's color may follow `border`
   or `border_strong`. Otherwise it is kept (two brand colors, or a color of no
   token). Shadows and veils over photos never move.

The theme's own `overlay` gets just enough more alpha, when needed, for
`on_overlay` to read at AA over it on the page (a transparent one stays so); one set in `modes.dark.color` is used as it is. An override of a fill (`primary`…) without its `on_*` keeps the text only while it reads at AA, else takes black or white.

`pnpm design:check` includes the contrast guard
(`scripts/design/contrast-guard.mjs`): the test themes of
`src/ui/src/design-system/preview/themes.js` must pass AA in light and in dark
(4.5:1 for text, `on_*` and `*_text` on `*_subtle`; 3:1 for `primary` on the
page and `border_strong` on the surface). It measures token pairs, not each
component.

**Logos and illustrations.** Images are the same in both modes, so art drawn
for light needs a version for dark or a light surface under it:

- Header and Full Website footer logos use `themeSurfaceLogo` (`src/utils/siteBranding.js`).
  `images.logotype` and `images.isotype` are for light backgrounds. Their `_inverse` versions are for
  dark backgrounds. The slot supplies the suitability, so no extra metadata or client image sampling
  is required. The web classifies the actual bar color by luminance, compositing a transparent bar
  over the page background. The Classic footer uses its inverse surface. If only the other variant exists, its plate is a suitable theme surface at least
  3:1 against the bar. When no theme surface passes, the site name is used where available. A legacy
  store logo with no theme variant keeps the template's existing treatment.
- Standalone screens and overlays read a site logo with `themeModeLogo(theme, 'logotype' | 'isotype')`
  (`src/utils/siteBranding.js`): in dark mode it is `images.<kind>_inverse`;
  without one, the normal logo with `plate: true`. Put `data-logo-plate` on that
  `img`: `themeLogoBoxCss` (or `logoPlateCss`) paints it on the light theme's
  header background, the surface it was drawn for; the contrast guard keeps the
  header's own ink at AA on it. On a surface that stays light in dark mode, pass
  `inverse: false` (the site out of service: `inverse_surface` turns light).
- The logo of a store, a brand or the site (`{ logo, logo_dark }` of the API) goes through `entityLogo(theme, entity, { dark })`:
  `logo` for light backgrounds and as the fallback, `logo_dark` for dark ones, `logo_dark === logo` when the only file is for
  dark. It returns `{ src, plate }`; put `plate` in `data-logo-plate` (`'light'` | `'dark'`) and `logoPlateCss` (an `img`) or
  `logoPlateBackdropCss` (a `background-image`) paints the other file on the surface it was drawn for. `dark` is the theme's
  mode unless the surface is not: a bar reads its real color (`surfaceEntityLogo`, from `themeSurfaceLogo(...).surface`: the
  header of a Single Restaurant store). A read of stores or orders asks for `logo_dark` next to `logo`. The franchise brand has
  its own `site.brand.logo_dark`.
- `images.empty.*` (`EmptyStateImage`) and `images.placeholder.loyalty_level`
  may be transparent: `artPlateCss` puts them on the light theme's `surface`.
- The other placeholders get no surface: the bundled ones show in both modes as
  they are (opaque, but for the colored gift card). A transparent one a store
  uploads is not guaranteed to show in dark.

## 2. Where values live

| Layer | What it is | Example |
|---|---|---|
| `tokens.<group>.<name>` | The shared vocabulary: literal values, same names in every product | `color.surface`, `space.md`, `radius.lg`, `typography.h3` |
| Identity (`tokens.shadow_style`, `border_style`) | Theme-wide choices that move every property that `follows` them | one radius level for every box |
| `tokens.motion_style` | The theme's easing, and whether anything moves | `motion_style.enabled` |
| `components.<c>.base` | The properties of a component; defaults alias tokens | `business_card.base.background = {color.surface}` |
| `variants` / `appearances` / `sizes` / `shapes` / `colors` | Axes of a component; states (`hover`, `pressed`, `disabled`…) only in `variants` and `appearances` | `button` sizes, `tabs` variants |
| `slots` | Another component a component contains, with its axes | `business_card.slots.cta` → `button` |
| `scope` | What changes in other components inside a group | `category_tabs.scope.tabs` |
| `inherits` | A component that takes what the theme sets on its parent | `business_card` inherits `card` |
| `visibility`, `images`, `pages`, `site` | What is shown, the theme's images, page sections, site settings | visibility key `header.cart` |

Token groups and levels (the engine's catalog; the schema sets the defaults):

| Group | Levels |
|---|---|
| `color` | brand (`primary`, `secondary` with `on_*`, `*_subtle`, `*_pressed`, `primary_text`), surfaces (`background`, `surface`, `surface_alt`, `overlay`, `on_overlay`, `inverse_surface`, `on_inverse`), text and lines (`text`, `text_muted`, `text_disabled`, `border`, `border_strong`), states (`success`, `warning`, `danger`, `info` with `on_*`, `*_subtle`, and `*_text` but for `info`), `disabled`, `rating`, `favorite` |
| `font` | `heading`, `body`: the families of the two roles |
| `typography` | `display`, `h1`–`h4` (heading font); `body_lg`, `body`, `label`, `caption`, `button` (body font) |
| `space` | `none`, `xxs`, `xs`, `sm`, `md`, `lg`, `xl`, `xxl`, `xxxl` |
| `radius` | `none`, `xs`, `sm`, `md`, `lg`, `xl`, `xxl`, `full` |
| `size` (control height) | `sm`, `md`, `lg`, `xl` |
| `icon` | `sm`, `md`, `lg` |
| `border` | `thin`, `thick` |
| `shadow` | `none`, `sm`, `md`, `lg`, `xl` |
| `opacity` | `disabled`, `pressed` |
| `motion` | `fast`, `base`, `slow` |
| `layout`, `focus_ring`, `scrollbar` | page gutter and the listing's layout mode, focus ring, scrollbar |

Their values are the schema's defaults (`src/theme.compiled.json`) and a theme
can change them: code refers to the level, never to its number.

## 3. Reading the theme in code

Always through the helpers. Never read `product.schema.json` from app code
(use `src/utils/themeSchema.js`), and never copy a default value into the code.
The helpers read the theme's CSS view and return CSS (`themeSpace` is
`'12px'`); the ones that give a number to compute with say so.

| Need | Helper |
|---|---|
| A component as CSS | `getThemeCss(theme, c)` (its view, the group's inside a `scope`); its phone overrides `getThemeMobileCss(theme, c)`; its values to compute with `getThemeComponent(theme, c)` (`src/utils/themeCss.js`) |
| Theme appearance | `themeAppearance(theme)` (`src/utils/appTheme.js`) reads `components.theme.base.appearance`: `both` (default), `light` or `dark`; the theme of a mode `themeForAppearance(theme, mode)` («Dark mode») |
| A color | `themeColor(theme, 'surface')`; translucency `withAlpha`, `isTransparent` (`src/utils/themeColors.js`) |
| A dark band of a home (footer, catering, offers, heroes of the inner pages) | `inkSurface(theme)`, `onInk(theme)` and `inkLine(theme)` (`src/utils/themeColors.js`): the inverse surface and `on_inverse` in a light theme; in the dark theme the band stays dark one step above the page (`surface_alt`, with `text` and a line on top), not the light inverse. Never `inverse_surface` directly in a band of the home |
| Spacing | `themeSpace(theme, 'md')`; page sides `pageGutter(theme)` (a number) |
| Page width | `pageMaxWidth(theme)` (`src/utils/themeTokens.js`, CSS) reads `components.theme.base.page_width` (`contained` by default, `wide`, `full`) and `page_max_width` (1200 px, the contained maximum; a wide page grows to 1600 px or to it if larger; `full` is `100%`). It is the one column of the home and the inner pages: the header, the footer and its legal row, and the bands of every design center a `max-width` of it inside a band that has `pageGutter` as side padding (`PAGE_WIDTH` in `src/pages/Landing/contentWidth.js` for a styled block, `contentColumn` for the chrome); never a width of their own. In the editor: Theme › Layout › Page width |
| The business listing's layout | `themeLayoutMode(theme)` (`original`, `appointments`) |
| Radius, shadow, border | `themeRadius(theme, level, component?)`, `themeShadow(theme, level, options?)`, `themeDropShadow(theme, level, options?)` (a whole `filter` value), `themeBorderWidth(theme, level, options?)`, `themeBorderStyle(theme)`: they apply Identity (the theme-wide rounding, shadow size and border width and style); `options` is a component name or `{ component, fixed }` (`fixed` keeps the level). A shadow's sides and reach `themeShadowParts(theme, level, options?)`. Bars spanning the width `themeShadowDown` / `themeShadowUp` / `themeShadowToward` |
| Text | `themeText(theme, 'body', options?)`: `options` is a component name or `{ component, props, important, weight }` (`props` limits it to the properties the block declares; `weight` is the weight a block keeps, painted when `props` has `weight`); `headingText(theme, level)`; a component's text `themePartText(theme, c, path, { weight }?)`; `themeFontFamily(theme, role)`; React style objects `themeTextStyle`; one declaration at a time `themeTextParts`; the Google Fonts stylesheets `themeFonts(theme)` (`src/utils/appTheme.js`) |
| Icon, control and other sizes | `themeIconSize(theme, 'md')`, `themeControlHeight(theme, component, size)`, `themeSize(theme, 'xl')` (`tokens.size`) |
| Image, logo, portrait, map or banner box | `themeMedia(theme, 'md')` (`components.media.base`: `3xs` 70 … `5xl` 300; table in `docs/design-system/px-map.md`) |
| Opacity, scrim | `themeOpacity`, `themeScrim` |
| A component's properties | `themePart(theme, 'card', { background: 'base.background', … })` for CSS; `themeValue(theme, c, path)` for a raw value in JS (null where the schema allows it) |
| A value the code composes itself | `cssBorder`, `cssShadow`, `cssText` (the engine's conversions, `src/utils/themeCss.js`) |
| Motion | `themeMotion`, `motionCss`, `stateMotionCss`, `scrollBehavior` (`src/utils/themeMotion.js`; they respect reduced motion); a class's duration and easing `motionTiming(theme, c)` |
| Groups and slots | `scopedTheme(theme, group)`, `themeSlot`, `slotButtonOptions`, `slotButtonProps` (`src/utils/themeGroups.js`) |
| Shown or hidden | `themeVisible(theme, key)` (`src/utils/themeVisibility.js`); page sections `src/utils/themePages.js` |
| Images | `themeImage(theme, key)`; bundled non-theme images `src/utils/bundledImages.js` |
| Site settings | `src/utils/siteSettings.js` |
| Background of the current layer | `layerBackground(theme)` (`src/ui/src/styles/Layer`) |
| Focus ring | `focusRingCss` and friends (`src/ui/src/styles/Focus`) |
| Room a scrolling layer leaves | A modal or sheet body publishes `--layer-protected-zone` (the band its close and handle own, at the top), `--layer-pad-bottom` (its bottom padding, without the keyboard's) and `--layer-end-gap` (`0px`: after the content comes that padding alone). A sticky bar in it reads them with a fallback of 0 or of its usual space (`bottom: calc(-1 * var(--layer-pad-bottom, 0px))`), so it reaches the edge in a layer and is unchanged outside one (`design-system/components/Dialog.jsx`) |

If a helper is missing for a token group, add it next to its siblings in
`src/utils/themeTokens.js` rather than reading `theme.values` inline.

### Design-system pieces (Tailwind)

A base Button keeps its text shape when its children contain a visible label.
A saved slot can request the square icon shape when the action supplies an icon
and an accessible name.

The pieces in `src/ui/src/design-system/components/` are styled with Tailwind
classes, prefixed `ui:`, from the one sheet `src/ui/src/design-system/styles.css`
(a piece imports it; the app's entry never does). They take the theme in two ways:

- **Tokens, by name.** Tailwind's own scales are cleared: the only names are the
  theme's (`ui:p-md`, `ui:rounded-lg`, `ui:h-size-md`, `ui:text-button`,
  `ui:bg-surface-alt`, `ui:text-on-primary`) and shadcn's (`ui:bg-background`,
  `ui:bg-secondary`, `ui:text-primary-foreground`, `ui:border-input`; the focus ring is the app's global one, never a `ring-*`).
  Each reads the `--ot-*` variable of the theme (written on `:root` by
  `ThemeProvider`, so they hold inside portals and when the theme changes).
  `background` and `secondary` are shadcn's (the controls' surface, the neutral
  fill); the web's own are `ui:bg-canvas` and `ui:bg-brand-secondary` with
  `ui:text-on-brand-secondary`. The theme's phone cut is `ui:max-mobile:`.
  The names are generated from the schema (`pnpm theme:css-catalog`).
- **A component's own values, by variable.** What `components.<c>` sets (a size's
  height, its padding, the radius, the colors of an appearance and its states,
  the motion) is not a token: the piece writes it on its own element with
  `componentVars(useTheme(), 'button', { size, color, appearance })`
  (`design-system/lib/componentVars.js`) and its classes read
  `ui:h-(--ui-button-height)`. Read the theme from `useTheme()`, not from the
  app's global one: inside `ComponentScope` it is the group's, and the context
  crosses portals. A state the theme leaves null declares nothing (it is the
  resting look). A class's duration is `ui:duration-(--ui-button-motion-duration)`
  with `ui:motion-safe:`.
- `cn` (`design-system/lib/cn.js`) merges a piece's classes with a caller's;
  `Icon` (`design-system/components/Icon.jsx`) draws the registry's icons at a
  level of `tokens.icon`.

The base `Input` can read `components.search_bar` over `components.input`.
It resolves the base and search values on desktop, then overlays the mobile
values of both components in the same order.
The search field keeps its theme height. On touch screens its associated label
extends the text area's target, and the clear Button has a separate suffix
column. The accessibility floor applies to the targets.

## 4. Reuse or create: the order to follow

Go down this list and stop at the first step that fits.

1. **The component already has the property.** The spot belongs to a
   component of the schema and that component has a property for it: read it
   (`themePart`, `themeValue`). Example: a store card's name color is
   `business_card.base.name_color`, not `themeColor(theme, 'text')`.
2. **A shared primitive already does it.** One purpose, one theme element:
   - selectable lists → `choice` (`src/ui/src/styles/Choice`);
   - containers → `card` (`src/ui/src/styles/Card`);
   - separators → `divider` (`src/ui/src/styles/Divider`: `item`, `section`, `band`, `vertical`);
   - text actions → `link` (`src/ui/src/styles/Link`);
   - the box of a control (background, color, border, shadow, radius, height, text) → `boxCss` (`src/ui/src/styles/Box`);
   - quantities → `stepper`;
   - tab bars → `tabs` (a container that draws a border around a bar sets `--tabs-bar-inset` to its width, and the bar and its tabs shrink by it);
   - account page box and title → `src/ui/src/styles/Page`;
   - chevrons → `ChevronIcon` (`src/ui/src/styles/Chevron`), always decorative: `disclose` (accordions: `accordion` look and motion, down closed, turned open), `list` (a field that opens a list: `input` icon size and gap, turned while open with the `menu` motion), `navigate` (enter or back rows: its container's size, mirrored right to left); `listChevronMaskCss` draws the same glyph on a library's element;
   - buttons, inputs, dialogs and sheets, icons → their base piece in `src/ui/src/design-system/components/` (section 3);
   - selects, switch, badge, chip, alert, toast, tooltip… and every other control with no base piece → their primitive in `src/ui/src/styles/`.

   Do not build a second version of one of these with its own CSS. A control that has a base piece uses the piece; the legacy primitive is only for controls without one, and one visual group never mixes both versions of the same control type.
3. **A token used directly.** Layout glue that should always move with the
   global scale and that nobody needs to change on its own: the gap between
   blocks of a page, the rhythm between form fields (`space.md`), the title to
   content gap (`space.xl`, the same as between sections), the color of a
   plain heading (`color.text`).
4. **A new property on an existing component.** The spot is a distinct visual
   part of a component and a theme author could reasonably want it different
   from the token (a card's cover color, a badge's padding). Add the property
   to that component in the schema, with a default that aliases a token
   (`{space.sm}`, `{color.surface}`), never a literal unless the value is truly
   its own (a range like `business_card.base.header_height` with `min`/`max`).
5. **A new component.** A reusable UI piece with its own look that no
   component covers. A card-like component `inherits` `card`; the components it
   contains go in `slots`; a group that changes its children uses `scope`.

Never create a new **token**. Token names are a fixed catalog shared by every
product and api-core rejects names outside it. A missing level (another space
step, another icon size) is a change to the engine and the editor: raise it
and ask, do not work around it.

### Reuse across components

- Prefer a slot to restyling a contained component: a button inside a card is
  `slots.<name>` pointing to `button` with its size, appearance and color, not
  a custom button.
- Prefer `inherits` to copying a parent's properties: the child declares only
  what it uses, and what the theme sets on the parent applies to it.
- Prefer `scope` to per-place overrides: a group that wants its tabs or
  buttons different says so in its `scope`, and `ComponentScope` /
  `scopedTheme` apply it.
- Two components that should look alike alias the same token in their
  defaults; they do not read each other's properties.

## 5. Picking the right token

Use the token that names the purpose, not the one with the right value today.

**Surfaces**
- `background` is only the page canvas (body, home, listings).
- Cards and anything that floats (modals, popovers, menus, side panels, sheets, dropdowns) are `surface`.
- A bar inside a layer paints `layerBackground(theme)`.
- Bands and quiet fills are `surface_alt`.

**Text and lines**
- Plain text is `text`; secondary text and placeholders are `text_muted`.
- `text_disabled` is for disabled text and for decorative icons; `disabled` is the fill or line of a disabled control (a solid button's background, an outline button's border).
- Separators and card borders are `border`.
- `border_strong` is for form-control borders (input, select, checkbox, radio, switch off) and non-line fills (scrollbar thumb, spinner). The input's default contour reads `border.thin` and `color.border_strong` independently of the overall border width. The saved `components.input.base.border` still decides the contour when present, including an explicit null.
- Loading placeholders (skeletons) are `border` with a `surface_alt` sheen, set once globally (`src/ui/contexts/ThemeContext`); a component does not color its skeletons.

**Color on color**
- `on_*` is text on that color's fill (button, badge, toast).
- `*_text` is that color used as text on the page (errors, amounts, states); it is the legible one. `primary_text` is derived legible over `primary_subtle`, so it reads AA on that fill (the active or selected state of tabs, date_strip, steps, order_card, choice, menu) and on `background` and `surface`; it is not guaranteed on `surface_alt` (a very pale primary can fall short there), so do not paint it on `surface_alt`.
- `on_overlay` is text and icons over photos.
- `overlay` is the scrim behind modals.
- Icons, borders and fills keep the plain color.

**Translucency:** a color is opaque unless its node says `alpha: true` in its editor metadata. Only then can its default be translucent.

**Typography**
- Headings use the heading roles (`headingText`); body copy uses the body roles.
- A real `h2` can carry an `h4` style: the tag follows the document outline, the style follows the theme.
- `line` is a ratio of the size, not px.

**Sizes**
- Icons use `icon` levels.
- Control heights use `size` levels (`themeControlHeight`).
- Radii and shadows use their levels; Identity may replace the level, which the helpers handle.
  - A state (hover, focus, pressed) passes `fixed` to keep its own shadow level.
  - `none` and `full` radii never change.

**Interaction**
- Only what can be clicked or tapped has hover and a pointer cursor, and only with a look that comes from a theme state: button states, link underline, `choice.base.hover`, `menu.base.item_hover`, card hover.
- Everything else stays still (`blockStill`, `buttonStill`): no lift, no shadow change.

**Motion:** durations and easing come from `motion` / `motion_style` and the component's `animated` / `speed`, through the motion helpers.

## 6. Adding to the schema

When step 4 or 5 applies, in the same pull request:

1. Add the node to `product.schema.json` with its `$type` and its default:
   - the default aliases a token (`{color.x}`, `{space.x}`, `{radius.x}`, `{shadow.x}`, `{typography.x}`, `{icon.x}`);
   - a dimension says its `scale`;
   - a shadow, radius or border that should follow Identity says `follows`;
   - a translucent color says `alpha: true`.
2. Add its editor metadata (`$extensions["co.ordering.editor"]`): label key and default text, group, `order`, control, and `min` / `max` / `step` / `unit` for numbers. The editor's rules are checked by `pnpm theme:validate`.
   - The dashboard translates the editor from its own catalog. A new label key (`BUILDER_THEME_PROP_…`) shows its default English text until the dashboard adds it in every language: send the dashboard each new key with its default text.
3. If the node has a version 1 equivalent, add it to `docs/theme-v2/mapa-v1-para-api-core.json` (version 2 path → version 1 path, in the section of its kind). api-core migrates a site's version 1 theme with that map; a node missing from it takes its default on migration. Several version 2 keys of the same kind may share one version 1 path.
4. Bump `version` once the current one is published to production: a published version is immutable (api-core answers 409 `schema.version_exists`). Which number to bump, and how saved themes follow, is in the engine's docs (see the top of this page): `creating-a-schema.md` section 6 and `schema-format.md` sections 13–15.
5. Run `pnpm theme:compile` (it writes `src/theme.compiled.json`: the defaults, the rules the web completes the theme with, `product_type` and `version`), then `pnpm theme:validate` and `pnpm theme:verify`.
6. Read it through a helper (section 3), and cover it in a test.
7. A new design (a value of an option with the `cards` control, or a new such option) brings its loading skeleton in the same pull request ([Loading skeletons](#loading-skeletons-follow-the-selected-design)).
8. Update this page if the change touches anything it describes (section 8).

### Loading skeletons follow the selected design

The loading skeleton of a page with eligible designs has the structure of the design that is selected: the same columns,
bars (categories, search, filters), cover, rows or cards and cart panel, in the same boxes, so nothing jumps when the
content arrives. Every design has its own skeleton; a design is a value of an option with the `cards` control of the
schema (the picker with drawings in the builder).

- Build it with the pieces the content uses (the same styled grid, bar, row, card or tile, the same `Button`, `Tabs` and
  `SearchBar`), not with a copy of their CSS. A control keeps the real one's box and only its content is a placeholder
  (a `Skeleton`, or the control with `visibility: hidden` under a `Skeleton`); a line of text takes the line height of
  the text it stands for (`.react-loading-skeleton { line-height: inherit }`). A skeleton is not focusable and does not
  stick. Colors, radius and space are the theme's (the skeleton color is global, section 5), and it mirrors in RTL.
- It still ends in content, empty or an error with Retry (`useLoadDeadline`); the design only changes how it looks.
- Optional blocks that most stores do not have (the offers banner) draw no placeholder while they load: reserving their
  height would make the page jump when the answer is none.
- Each page's skeletons are in the files listed in `scripts/design/skeletons.json`, and its browser spec draws every value
  of the option from the schema (`designValues`), at 390 and 1440 px: the boxes of the skeleton against those of the
  content, and the layout shift of the swap under 0.1.
- The guard is `tests/design/skeletons.test.mjs` (`pnpm design:test`): it fails when the schema has a design option that
  `scripts/design/skeletons.json` does not know, a value with neither a skeleton nor a reason in `pending`, or an entry
  whose file or spec is gone. A cards option that is not a page's design (a token, a behavior) is `ignored` there with
  its reason. A design left `pending` is a declared debt with its reason, not a pass. A design that has no loading of its
  own (a flow of dialogs over a page that is already loaded, a step that never waits for data) is `exempt` in the same
  entry, with the reason; a page whose designs are all exempt needs no skeleton file nor spec.

### Store list

`components.business_listing_page.base.layout` chooses the design of the results (Screen designs):

- `list` (Comparison list): every store is a compact card with the logo (the only image) and the delivery time, fee and
  rating always in the same column, so stores compare at a glance. The card takes the values of `business_card`
  (background, radius, shadow, space and the hover state's shadow) and, when the card has no border of its own (the
  default: Identity draws none), a fine line of the token `border` at its fixed width; the cards are apart, with no
  separator between them. The whole card is one link (the store's name, stretched over it) with an arrow at its end, and
  hover (the card's hover shadow), pressed (the `pressed` opacity) and keyboard focus are visible. The name is the theme's
  `h4`, not `business_card.base.name`. The heart and Schedule are controls of their own over the link. On a phone, the
  order (recommended, fastest, cheapest delivery, top rated) and the shortcuts (open now, free delivery, up to 30 min, 4.5
  or more, and the store types) over the cards; from 1000 px the same cards with their rating, time and fee in columns
  under a head of sortable columns, and the filters in a column beside them, with how many stores each type has (the
  page's own filters, price and brands, are in that column too). Order, shortcuts and types work on the stores already
  loaded. The featured stores of the first page go first, marked with `visibility.business_card.featured` (a featured
  store that arrives with a later page stays below, in the API's order), and the page's featured carousel is not drawn
  (no store shows twice). A pickup shows the pickup time and no fee. A figure a store has not is not painted; a fee of 0
  is "Free delivery". Each card has the favorite heart beside its name, outside the link. The lines the list draws (its
  controls' bar, the fine line of a card, the skeleton) are the token `border` at its fixed width; the frame of a logo
  follows Identity, as in the grid and the showcase.
- `grid` (Refined grid): every store as a card with its cover (the card's `header_height`, lower than the listing's) and
  its logo over the cover's edge; a store without a cover has its logo large in the cover's place, never a generic photo.
  The featured stores go first, marked with `visibility.business_card.featured`, and the page's featured carousel is not
  drawn. A card says its time and fee ("25 min", "Free delivery", "Delivery $5.00"; a pickup, its time and no fee; a
  figure the store has not is not painted) and a closed one, with no veil over the photo, says when it opens and offers
  Schedule; with `closed_stores: last` the closed stores are their own group at the end, "Opens later" (when no store
  loaded is open they are the list, never only "Show more"). Order and shortcuts work on the stores already loaded,
  as in `list`; the types ask the API.
- `showcase` (Featured showcase; the default): the featured stores of the first page (the store's own boolean `featured`) are cards at
  the top with their cover and three dishes with photo and price, each a link that opens the store at that dish
  (`site.product_url_template`); at most three cards on a phone and four on a desktop, where they sit two to a row with a low cover (a card that is alone, or the odd one, takes the row with its cover beside it). The other featured stores stay in
  the list, in the API's order, with their label, so the first page has ordinary stores too; a closed featured store takes
  a card only when open ones are missing, and then offers Schedule. The ordinary stores are rows with a thumbnail and ask
  for no dishes: only the cards on screen request theirs (`/business/{id}/products`, a dozen products with the fields of
  a dish, once per store while the page is open, and asked again later if the request failed). The cards are those of the
  default view: ordering, filtering or searching can take a card away or move it, and never makes another store ask for
  dishes. Without featured stores it is a plain list. A phone shows 8 stores a
  page and a desktop 12. The badge of its featured stores (cards and featured rows) is
  `components.business_listing_page.base.showcase_featured_badge`.

A missing or unrecognized value is `list`: the schema's `$value` and `businessListingLayout` change together. The call
center (`isCustomerMode`) is always the grid. The three designs read the same props (the contract is documented at the
top of `OriginalBusinessesListing/index.js`) and share:

- `closed_stores`: `last` puts closed results after open results (in `list`, folded in a strip that opens, with their
  opening hour, once there is no more to load) and groups them in Showcase; `mixed` keeps the search order. A closed
  store says when it opens and offers Schedule (the preorder flow); an open one says nothing about being open.
- `filters` presents the existing shortcuts inline or in a Sheet (on a desktop, `list` has them in its column). Below
  1200 px the controls are gathered: with the filters inline the page's own filters (price, brands…) are the last chips of
  the design's row of chips (the page draws no row of them), and with the Sheet its button sits beside the search.
- The store types are the design's chips (in `list` from 1000 px, a group of its column), so the page's own section of
  types (`categories`) is not drawn above them. They are the section's own: the API's types for the address and order type
  (`/business_types`, not only the types of the stores loaded), and choosing one filters against the API through the
  list controller (`businessTypeSelected`), so it covers every page; the chip that is chosen is the controller's. The
  controls stay on screen while a type loads or none of the stores has it (with "Clear filters"). The page's section stays
  in a list too short for controls and in the call center, and a theme that hides `categories` hides the chips too.
- The figures a store card shows follow `visibility.business_card.*` in the three designs as in the legacy card: logo,
  `time`, `fee`, `distance` (with its unit, when the store has one), `reviews`, `favorite` and `closing_soon` ("N minutes
  to close" of an open store in its last half hour, not for a scheduled order). `offer` and `featured` as above.
- A closed store says when it opens (with its zone when it is not the visitor's) and offers Schedule. Touching the name of
  a closed store opens the store (to see its menu and schedule an order there), and Schedule opens the schedule flow: both
  stay, by design.
- The counts of the controls are of the stores loaded: "Open now: N" and the number of stores of each type (in the column of
  `list`) are said only when every store is loaded (no more pages, no type chosen: a type is an API filter); the count of
  stores is the API's total.
- The design's own order and shortcuts, and the type chosen, keep the controls on screen while any is chosen, though the
  list shrinks to three stores or fewer.
- A click or a tap on the search box only focuses it, so the page searches as the visitor types; Enter goes to the search
  page. Headed groups ("Featured", "All Businesses", "Opens later") sit one heading level under the list's title and the
  names of the stores one under their group (never past h4).
- "Show more" instead of an endless scroll, with a page of 20 (`list`) or 12 (`grid`, `showcase`; the showcase shows 8 of
  them on a phone and reveals the rest before asking for another page); the call center keeps its scroll and its 25.
- A list of three stores or fewer in all hides the search box and the filters, unless someone is searching or filtering.
- From three letters, the search also finds stores by their dishes (`/search`, the search page's endpoint;
  `useDishSearch`), and every design says which dish matched (the showcase's card puts it first).

`base.showcase_featured_badge` controls the badge of the featured stores in Showcase results, cards and rows. The other
designs' cards use `visibility.business_card.featured`. A category layout of `auto` uses tiles in Showcase and pills elsewhere. Each
explicit `business_types.base.layout` choice takes precedence.

### Store page

Screen designs uses `components.store_page.base.template` to choose between four designs:

- `menu_index_no_cart` (Direct menu, no cart column; the default): a short cover, the name and one line about the
  store, and a bar that sticks under the header with the search and the categories as `line` tabs. The dishes are rows
  (photo at the end, a "+" in its corner); the featured ones a row of tiles. From 1000 px the categories are a list
  beside the menu, the menu takes the width a cart column would have, and the cart is the header's drawer
  (its icon opens it) and a product add opens it, on a desktop and a tablet, and leaves it open if it already was; the
  icon's count swells for a moment (not with reduced motion). On a phone, which has no drawer, it is the direct menu,
  cart bar included, and an add opens nothing. A theme that hides the header's cart
  (`visibility.header.cart`) keeps the column, since the drawer would have no icon.
- `menu_index` (Direct menu): the same direct menu with the store's own cart in a column beside it from 1000 px (the
  phone's cart bar is not shown there). A product add does not open the header's drawer: the column or the bar
  answers. The other designs, with no cart on the page, open it on an add (on a desktop and a tablet).
- `showcase` (Visual showcase): a large cover with the name over a gradient of the theme's scrim, sticky chips with
  the search first (a chip that opens into the field) and a grid of large photos (two columns on a phone, four from
  1000 px; the featured ones a row on a phone, four columns from 1000 px, like the categories).
- `classic` (Cover and tabs): a low full-width cover (the veil of `business_header.base.overlay` as a soft gradient,
  when the store is closed or `overlay_when` is `always`), the name with the favorite and one line (status, address
  and an "Info" link), and a bar that sticks under the header with the search and the categories as `line` tabs
  (the search above the tabs on a phone, at the start of the same row from 1000 px). The dishes are cards of
  `components.product_card` in the columns of `components.product_section` (text at the start, photo at the end with
  the "+"; two columns up to 1100 px, three from there with the theme's default); the featured ones are the first section. No Sort By and no cart beside the menu. The heart: in all four designs the store's favorite is the heart beside its name and a product's is the one of its detail; no card paints a heart of its own.
- In the four designs the store's rating is a line beside its name (`★ 4.7 · 128 ratings`, in the header's details) that opens the reviews; the block of reviews of `pages.business` over the menu is not painted there unless the header hides the rating (`business.header.reviews` off). The legacy header keeps its reviews button.

A missing or unrecognized value is `menu_index_no_cart`. The kiosk keeps its own layout whatever the template says. A store
with `front_layout=groceries` (with `use_parent_category` on or off) is painted as a `food` store: the template above,
without the Groceries side list of parent categories or its grid. The field is not rewritten in the API; it is just not
read to choose the layout.

The four designs share what the page adds: the closed-store notice (a `components.alert` warning with the
next opening and a button that opens the preorder picker; once a moment is chosen, a success alert with it and
"Change"), the product search (`SearchBar` over the store's own `handleChangeSearch`, which narrows the menu), the
"+" (the product goes straight to the cart when it has no options, the store's one-click setting aside; otherwise it
opens its window) and the cart bar on a phone. Their cover heights are levels of `components.media`.

### Home page

The home page of a Full Website (`pages.landing`, route `/`; one store or a franchise: the marketplace's is its own) has
three designs, chosen in Screen designs › Home page with `components.landing.base.template`:

- `menu` (The menu first, the default): the menu opens the page, with the order one tap away.
- `classic` (Refined showcase): the page as it was before the designs, with dishes, hours and a way to order on every screen.
- `magazine` (Restaurant magazine): the name at full width and the menu as a printed card.

A missing or unrecognized value is `menu` (`landingTemplate(theme)`, `src/utils/siteSettings.js`). Each design is a
folder of `src/pages/Landing/templates/` with one map of sections per site type; which block each section key paints in each
design is in `docs/FULL_WEBSITE.md`. A component has no part named after a design, so a design's own settings are in
`components.landing.base`, prefixed with its name, and the editor shows them only with their design (`visible_if` on
`template`). The three sizes that are different on a phone have their value in `components.landing.platforms.mobile_web`;
the code reads the phone's value from the theme (`getThemeMobileCss`), it never derives it from the desktop's.

| Setting (`components.landing.base.…`) | Type, default (phone) | Editor label key | What it does |
|---|---|---|---|
| `template` | `classic`, `menu`, `magazine`; `menu` | `BUILDER_THEME_SCREENS_LANDING_TEMPLATE` | The design of the page. Each card has its own drawing (`Landing:<value>`). |
| `order_bar` | on | `BUILDER_THEME_LANDING_ORDER_BAR` | The bar fixed at the bottom of a phone, with the store's state and the button to order; it takes the place of the bottom navigation on this page (`landingOrderBar(theme)`). All designs. |
| `show_name_with_logo` | on | `BUILDER_THEME_LANDING_SHOW_NAME_WITH_LOGO` | Shows the name beside the logo in the `classic` and `menu` headers. On phones, only `classic` shows the name beside the logo. Without a logo, both designs show the name. |
| `classic_title_size` | 80 px (44 px) | `BUILDER_THEME_LANDING_CLASSIC_TITLE_SIZE` | The size of the name in `classic`. |
| `classic_section_space` | 104 px (64 px) | `BUILDER_THEME_LANDING_CLASSIC_SECTION_SPACE` | The space around each section in `classic`. |
| `menu_title_size` | 64 px (40 px) | `BUILDER_THEME_LANDING_MENU_TITLE_SIZE` | The size of the name in `menu`. |
| `menu_hero_media` | `menu_board`, `header_photo`; `menu_board` | `BUILDER_THEME_LANDING_MENU_HERO_MEDIA` | What `menu` puts beside the name: a board with dishes and their prices, or the store's header photo. |
| `hero_style` | `image`, `carousel`, `video`; `image` | `BUILDER_THEME_LANDING_HERO_STYLE` | All designs. Image follows the template's existing behavior. The other styles use the theme's hero media in the template's photo slot. |
| `hero_video_url` | string, empty | `BUILDER_THEME_LANDING_HERO_VIDEO_URL` | Direct HTTP(S) link to a video file, up to 1000 characters. Shown in the editor for Video. |
| `menu_dishes_per_category` | 6 (3 to 12) | `BUILDER_THEME_LANDING_MENU_DISHES_PER_CATEGORY` | The dishes each category of the menu shows before "See all". |
| `magazine_display_size` | 180 px | `BUILDER_THEME_LANDING_MAGAZINE_DISPLAY_SIZE` | The largest size of the name in `magazine`; it shrinks with the width so the name always fits. |
| `magazine_letter_spacing` | 3 (0 to 10) | `BUILDER_THEME_LANDING_MAGAZINE_LETTER_SPACING` | How tightly the big titles of `magazine` are set, as a percentage of the text size drawn closer (3 is `-0.03em`). It is a number from 0 because a number property cannot be negative. |
| `magazine_dish_ticker` | on | `BUILDER_THEME_LANDING_MAGAZINE_DISH_TICKER` | The strip of dish names that slides across the top of `magazine`; still with reduced motion. |

In **Images › Home page hero**, `images.landing_hero_slide_1` through `images.landing_hero_slide_6`
(`BUILDER_THEME_LANDING_HERO_SLIDE_1` through `_SLIDE_6`) hold the ordered list of carousel images.
Empty slots and duplicate URLs are skipped. `images.landing_hero_video_poster`
(`BUILDER_THEME_LANDING_HERO_VIDEO_POSTER`) holds the first frame to show in Video. These are ordinary
HTTP(S) theme image fields, empty by default. The store's `header` supplies a missing poster.
A carousel without images or a video without a usable URL follows Image.
See [the Full Website hero](FULL_WEBSITE.md#designs-of-the-home-page) for playback and server rendering.

`pages.landing.sections` also lists `menu` ("The menu", the whole
menu as a printed card) and `deals` ("Meal deals", a band of combos), visible by default after `featured`: a section a design
does not paint is ignored without a gap, and a site that saved its list before they existed receives them at their place.
It also lists `faq` ("Frequently asked questions", before `app`), which every design and the marketplace paint with
`FaqList` (`src/ui/src/components/Faq`) from the theme's tokens: it has no component of its own.
The page's other texts and the hours read as the store keeps them: see `docs/FULL_WEBSITE.md`.

### Order page

`components.order_details.base.template` chooses the design of the order's page after an order is placed (Screen
designs, Order page). All three say the same thing: the status in plain words (received, being prepared, on its way or
ready, delivered or picked up; an order that did not go through says so and draws no steps), four named steps with the
time each one happened, the estimated time as a clock and its minutes, what comes next, and who the order is for.

- `receipt` (Status and receipt, the default): a band of the status' color with the estimated time, the steps as a
  timeline, where to pick it up or the driver (with the map when the store has one), the actions with a name, and
  beside them the customer's details and the receipt with its photos. It needs no map and no driver.
- `live` (Live tracking): the map on top (a column that sticks beside the sheet from 900 px) and a sheet over it with the
  time, the title, thin steps, the driver (a pickup that is ready shows the name to say at the counter), the customer's
  details and the order folded in a row. Without a map the sheet is a card in a centered column.
- `classic` (Classic cards): the cards of `pages.order_details`, with the status in plain words, the steps as four
  segments of `components.progress` (`progress_size`), `13:00 · in 13 min` and the next step, and buttons with text.

A missing or unrecognized value is `receipt`. A reservation, a gift card and a custom order (a declared value) have no
steps and keep the classic cards as they were; a tracking-only site keeps its own page (`order_tracking`). The
`receipt` and `live` designs read the page's sections as visibility only (the map, the driver, the address, the
rewards); their order is the design's. What `visibility.confirmation.*` hides stays hidden in the three (the customer's
phone, email and address, the driver's name, photo, phone and plate, the store's phone and messages, help, directions,
the estimate, the steps and the product images).

The customer's details are the name (whole: it is what is said at the counter), the phone and email in part (the last
four digits of the phone, the first letter and the domain of the email: the page of a guest's order opens from a link
that can be shared), the delivery address and its notes or the pickup point and the name it is picked up under, how it
was paid and the order's notes. A detail the order does not have is not shown. The invitation to create an account
is a card in the page, never a layer that opens over the order; with `components.account_invite.base.flow` =
`in_window` and everything the sign-up asks already given, it asks only for a password.

### Checkout page

`components.checkout.base.template` chooses the design of `/checkout` and `/multi-checkout` (Screen designs, Checkout).
In development, `?checkout_template=classic|single_page|steps` forces a design to compare them without publishing a
theme (the production build drops it). All three ask for the same things (when, who the order is for, how to pay) with
the same controller, payment and place order logic (`CheckoutUI` keeps the state and hands each design one `view`,
documented in `src/ui/src/components/Checkout/checkoutView.js`); what changes is how many screens it takes. The place
order button always carries the amount (`Place Order · $24.50`; `Continue to payment · $24.50` while the details are
pending) and keeps `data-doc-control="checkout-place-order"`; the name and phone the store will ask for are shown as the
customer types them (the whole name, composed as the order's page composes it).

- `classic` (Two steps, the default): the checkout in two named steps, your details and payment, with the state of each
  in the progress row (a bar of the theme's `border` color until reached, `primary` while in work, `success` once
  done). Payment waits for the details and says so, with what is still needed. One context card holds where the order
  goes and its time with Change (a closed store asks for the time there). On a phone the order is folded at the top
  with its photos, the items and the total. The guest form has its labels above, says what is wrong with a field
  when the customer leaves it and asks the name, last name, phone and, last, the email.
- `single_page` (One page): no steps. When and where (the time card with Change), who the order is for and payment are
  blocks of one sheet, edited where they are, the payment never locked; the tip follows, and the order is the summary
  card beside the sheet. The button with its amount is always in view (the summary card, or a bar fixed at the bottom
  up to 768 px). When something is missing, a line names it and goes to its block. For a guest, one click on the button
  saves the details typed in the page and then places the order, through the same guards as any click.
- `steps` (Guided steps): one question per screen (When, Who is it for, How are you paying), four named steps and a
  review with Change on every line. The total and the way on stay fixed at the bottom.

On `/multi-checkout`, `single_page` draws a block per store (logo, name, order type and time, and its own lines and
subtotal, open by default), the customer once with who the order is for as it is typed, one payment and the button with
the total of every cart (a fixed bar on a phone, sticky beside the order on a wide screen, with what is missing under
it). The time and the order type are one option of the order (`options.moment`, `options.type`), so every store shows
the same and there is one Change. `classic` and `steps` keep today's multi-checkout, with the amount on the button.
The guest form of the multi-checkout asks the same way in the three designs (name, last name, phone and, last, the
email, with the labels above and a field saying what is wrong when it is left): it is intentional, not one design's.

The amount on the button is what is charged, the cart's `balance` (the total less what a wallet or a coupon covers),
never below 0; a free order shows none. A store is closed when the cart says so (`valid_schedule`).

A missing or unrecognized value is `classic`.

### Profile page

`components.profile.base.template` chooses the design of `/profile` (Screen designs, Profile). Both edit the same
details with the same form, validation and controller; what changes is how the account is laid out. In development,
`?profile_template=classic|record` forces a design to compare them without publishing a theme (the production build
drops it). Both put the account's tabs (`ProfileOptions`: My account, Notifications, Language, Saved places, My
students, My addresses, My orders) over the page, always shown and scrolling sideways on a phone; each tab is a link, and
the views the side menu hides (`menu.notifications`, `menu.language`, `menu.addresses`) are not tabs either. The name of
each field is above it, with "Required to order" or "(optional)" (the validation fields of the order type being
ordered, else the project's), the name's group says how the store will see it as it is typed (the whole name, as
written), the phone is sent as E.164, and a field offers what the keyboard fills in (`given-name`, `family-name`,
`email`, a new password for the password).

- `record` (Account sheet, the default): the whole account on one page. On top, the customer's photo (its camera and
  Upload or Remove photo, `pages.profile` `profile_photo`), name, email and phone as the store sees them, and a strip with
  what is missing to order and a button that opens that row. Then the rows (Personal details, Security, Preferences,
  Places, Session): each detail shows its value and changes in place, one row open at a time with its own Save and
  Cancel; asking for another row while one holds a change says so (Save or Discard). The language is a row that opens to
  its list, the notifications are switches that save when changed (a row with a change makes them wait), saved places
  and students are links with their summary, and Logout is the last row. A wide screen adds an index of the sections.
- `classic` (One form): the profile of before, refined: the photo card beside one card with the form in groups (name,
  contact, password), the password as a row until it is changed, one Save changes that says when there is nothing to save
  (a bar stuck to the bottom of a phone while there is something), Discard, and the same photo with Remove photo.

The views `?view=notifications`, `language`, `savedPlaces` and `students` are the same in both; the language view always
draws the choice (the list, or a line when the site has one language), never the account's form. The address list in
`savedPlaces` loads only when it is opened. A missing or unrecognized value is `record`. Nothing is migrated: a theme that
saved nothing sees the default.

### Address list page

`components.address_list.base.template` chooses the design of `/profile/addresses` and of Saved places in the profile
(Screen designs, Addresses): `classic` (List, the default) and `map_list` (Map and list: a map beside the list with a
pin per address, add and edit in the same column; without a Google Maps key it shows the list only). Both add, edit and
delete addresses the same way. `components.address_list.base.layout` (a window or a page of its own) still says where the
list opens, and the header's window keeps its compact list. In development,
`?address_list_template=classic|map_list` forces a design. A missing or unrecognized value is `classic`.

### Access page

`components.auth_page.base.template` chooses how customers sign in and create an account (Screen designs, Access):
`page` (Access page, the default) and `classic` (Window: sign in and sign up open over the page that asked for them).
`useAuthEntry` (`src/ui/src/components/AuthPage/authAccess.js`) is what every entry point asks: with `page` it sends the
customer to `/acceso`, with `classic` it opens its window as before. `/acceso` works with either value, so a link from an
email or from another page (`/acceso?correo=…&volver=…`) never breaks. The page is one step at a time and each step is in
the URL (`?paso=`: none for the email, `contrasena`, `telefono`, `telefono-contrasena`, `codigo`, `registro`, `recuperar`), so the browser's Back goes between them. `?volver=` is where to go afterwards, always through
`safeReturnPath` (an internal path only; its query and hash are kept) and `?correo=` fills the email. It uses the same
controllers as the windows and `components.auth_form` for its controls, follows `visibility.auth.*` and `site` settings,
and shows the store and the order the customer comes from beside the step (a strip over it on a phone). It has no header,
footer or bottom navigation of its own. In development, `?auth_template=classic|page` forces a design. A missing or
unrecognized value is `page`.

### Favorites page

`components.favorites.base.template` chooses the design of `/favorite` (Screen designs, Favorites). Both show the same
favorites with the same controllers: stores as rows like the store list's, dishes as a grid with photo, store and price
(a dish opens its store at that dish; only a dish sold by several stores asks which), orders to repeat with their number,
status, Order again and Review, and, on an appointments site, professionals. Removing a favorite keeps the row, dimmed,
with "Removed · Undo" until the customer leaves the page; no dialog asks first (a professional is removed at once, with no
Undo). The stores are the rows of the store list design, with the same figures: nothing is painted for a time or a fee the
store has not, and a free delivery says so. An empty page offers "Explore stores"; an
error offers "Retry" and shows no technical text; without an address no distance is shown. A customer who is not
signed in sees the page with a "Log in to see your favorites" state and a Login button that opens the site's login
window, not a redirect (the kiosk keeps redirecting). Nothing is shown for a
kind the theme hides: stores need `visibility.business_card.favorite`, dishes `visibility.product.favorite` and orders
`visibility.orders.favorite`, and a kind with nothing saved is not shown either. `pages.favorites` still decides whether
the `tabs` section appears (the tabs in `classic`, the index in `sections`).

- `sections` (Everything at hand, the default): one page with a section per kind, each with its count: Orders to repeat,
  Stores (open first) and Dishes, "See all N dishes" opens the rest in place. On a wide screen an index of the sections
  sits beside the page; with a single section there is none.
- `classic` (Tabs): today's tabs, made real: a tablist with a count in each, moved with the arrow keys, Home and End, no
  tab for an empty kind, the chosen one in the URL (`?tab=`); with a single kind there are no tabs.

In development, `?favorites_template=classic|sections` forces a design. A missing or unrecognized value is `sections`.
Nothing is migrated: a theme that saved nothing sees the default.

### Business search page

`components.business_search.base.template` chooses the design of the results of `/business_search` (Screen designs,
Search): `dishes` (Dishes and stores, the default: a grid of dishes to compare across stores, the stores as rows, and
chips All, Dishes and Stores) and `classic` (Stores with dishes: each store once, with the dishes that match underneath).
Both search the same stores and dishes, keep the sections of `pages.business_search` in the theme's order and are asked
for the delivery address in place, keeping the typed term, when there is none. In development,
`?business_search_template=classic|dishes` forces a design. A missing or unrecognized value is `dishes`.

### Search fields

Every search field of the website (a store's products, the store lists and the search page, Help, My orders, Promotions,
cities, addresses, the cart's stores, the store selector, professionals and reviews) is `SearchField`
(`src/ui/src/components/SearchScreen`), and what it opens is one choice of the theme, not one per field:
`components.search_bar.base.layout` on computers and `components.search_bar.platforms.mobile_web.layout` on a phone
(Screen designs, Search fields). `searchLayout(theme)` reads it (`theme.platform` is `mobile_web` below 576 px, the cut of
every phone value):

- `grouped` (the phone's default): the full screen with the suggestions in groups with a title (three each), «Cancel» at
  the side of the field and «See results (n)» above the keyboard.
- `list`: the full screen with an arrow to go back and one list under the field: «Search “text”» first (the main action,
  as Enter) and up to six suggestions without group titles, each with an arrow that copies it into the field; no results
  button.
- `dropdown` (computers only, their default): the field stays on the page, editable, and the suggestions open in a listbox under it
  (`SearchDropdown`, the combobox pattern: `aria-expanded`, `aria-activedescendant`, arrows, Enter applies the row or the
  typed text and closes it, Escape closes it, one X). The focus never leaves the field and a blur closes the menu.

The phone's node only offers `grouped` and `list`: the engine drops any other value there, and `searchLayout` answers
`grouped` for a value its screen does not know; on computers a missing or unknown value is `dropdown`. The three share the data, the recent searches of the field's scope, the
states (loading, nothing matches, error with Retry) and the apply logic (`useSearchSession`).

A search opened by a trigger that is not a field (an icon button, a chip: the store page's search button) mounts
`SearchScreen` itself, which reads the theme when it gets no `variant`, so it follows the setting too. The dropdown hangs
from a field of the page and such a trigger has none, so there it is the simple list (`screenLayout`; on computers, where
the dropdown is the default, that is the normal case for these triggers), except where the page can show a field instead: the showcase store page's chips bar draws the search as a field (`SearchField`) when the
layout is the dropdown. A new place that opens the screen directly does not pass a `variant`.

The search of a store's products is the exception to «See results»: the store gives the screen its `results`
(`productSearchProps` in `RenderProductsLayout/productSearch.js`) and every product that matches is shown inside it
(`ProductResults`), filtered with each letter from the menu already in memory, with no limit and no request (the cards out of
view are not laid out: `content-visibility`). The simple list is a card for each product (photo, name, category, price, «+»);
the grouped screen groups them by category under a title with its count. A product, or its «+», goes to the store's own
window (`onProductClick` / `onProductAdd`, the same as in the menu) over the screen, which stays open; once the cart has
something, the screen shows a bar with its units and total and the store's «View cart» (`onViewCart`). There is no
«See results» nor «Search “text”» row here, Enter only keeps the term in the recents, and closing the screen leaves the menu
as it was. On the dropdown, the page's menu is filtered while typing (once the typing pauses) and the menu keeps six rows to
jump to a product. A product is found once: by id, and by name and price when a store repeats a dish under another id (its
featured copies); the copy in the dish's own category stays. The highlighted part of a result is `primary_text` over
`primary_subtle`, a pair the contrast guard holds at 4.5:1. The other searches (stores, Help, orders, addresses…) keep their
«See results» / «Search “text”» because their suggestions are partial.

In development, `?search_layout=grouped|list|dropdown` forces a layout without publishing a theme on both platforms, and
`?search_layout_phone=` and `?search_layout_desktop=` force each one (they win over the general one; a phone refuses the
dropdown). The app reads the URL at boot (`SearchScreen/forcedLayout.js`, imported by `src/index.js`) and keeps what it says in
`sessionStorage`, so it survives a redirect and the navigation of the site; an empty value
(`?search_layout=`) removes it. The production build drops it all.

### Help page

`components.help.base.template` chooses the design of `/help` (Screen designs, Help): `center` (Help center, the default) and
`topics` (Topic list). Both show the same three topics (pages of the site's CMS: `helpOrder`, `helpAccountAndPayment`,
`helpOrderingGuide`), the customer's last order with View order and Message the store (the messages page, where each order
has its chat), and the site's contact. The text of a topic is the CMS page cleaned by `cleanCmsHtml` (the owner's `<style>`,
inline styles, classes and unsafe links are dropped; the text reads the theme's letter and colors in a column of about 70
characters). A topic that does not load says so with Retry; one the CMS does not have says it has no information yet.
`/help` opens without a session: the topics and the contact are there, and the center adds a line to log in to see the order.

- `center`: "How can we help?" with a search over the three topics, done in the browser (the phrase is marked; no results lead
  to the contact), the customer's last order, the topics as an accordion (closed by default; the anchors
  `/help#order`, `#account` and `#guide` open one) and the contact. On a wide screen an index beside the page marks where the
  customer is. `/help/:topic` leads to its anchor.
- `topics`: a row for each topic with its icon and a line that says what is inside; a topic opens on its own page
  (`/help/order`, `/help/account`, `/help/guide`) with crumbs, so Back returns to the list, and ends with "Didn't solve
  your question?" (the contact, and Message the store about the order for the order topic) and the other topics.

The sections of `pages.help` (`help_topics`, `last_order`, `contact`) are shown, hidden and ordered by the theme in both;
`components.help_topic` paints the rows (`topics`) or the buttons of the accordion (`center`). The contact is
`components.help.base.contact_phone`, `contact_email` and `contact_hours` (plain text, empty by default; the engine allows no
extra field in `pages.<page>`, so they live in the component): the section is not drawn when the three are empty. In
development, `?help_template=topics|center` forces a design. A missing or unrecognized value is `center`. Nothing is
migrated: a theme that saved nothing sees the default.

### Saved cards page

`components.saved_cards.base.template` chooses the design of `/profile/cards` (Screen designs, Saved cards): `list`
(Clear list, the default) and `wallet`. Both add a card with the gateway's own form, remove it after a confirmation that
names the card, and say where the cards are kept; a card shows its brand drawn, "•••• 1881" and, only when the gateway
sends them, its expiry and the marks Default, Expires soon and Expired (Braintree sends what its plugin saved in
`type_data`, Stripe `exp_month`, `exp_year` and `default`). Nothing is guessed, and "use as default" is not offered.
- `list`: the card of the theme for each row with its Remove in words; the confirmation is a window that says what changes
  and that it cannot be undone, and a failed removal is told in the same window with Retry.
- `wallet`: each card drawn as a card (the default one in the primary color, an expired one struck), a notice on top when
  one expired, the card in view in a card of its own beside the wallet (a sheet on a phone), where the removal is
  confirmed, and "Add card" as the last, blank card.

The states are the same in both: loading, empty with Add card, an error with Retry (`useSavedCardsGateway` tells a failed
request, which can be retried, from a store with no gateway to save cards, which cannot) and "this store does not save
cards". In development, `?saved_cards_template=list|wallet` forces a design. A missing or unrecognized value is `list`.

### Sessions page

`components.sessions.base.template` chooses the design of `/sessions` (Screen designs, Sessions): `device` (This device
and the others, the default) and `list`. Both sign out one session, the others or all (the section `bulk_actions` of
`pages.sessions` shows or hides the group actions in both), name the device in every confirmation and say what happens
(it will have to sign in again; signing out this device leaves the account). A session is named by the device api-core
saved from the User-Agent (`device`: type, system and browser, as an object or its JSON: "iPhone · Safari"); without it,
by its day ("Session from 21 Nov"), and always with when it expires in the language's own words
(`Intl.RelativeTimeFormat`). This device goes first. A list that fails to load is an error with Retry (the page asks
again by mounting the controller anew), not an empty list; an account without session control (`session_strategy` not
`jwt_session`) is told what turning it on does.
- `list`: a card per session, Sign out in words, "Sign out the other sessions" as the main action under the list and
  "Sign out everywhere, this device included" apart and discreet; every confirmation is a window.
- `device`: this device in a card of its own with Sign out here (and, folded, signing out everywhere), the other devices
  below grouped by when they signed in, each confirmed in its own row; signing out this device, the others or all asks in
  a window. "Do not recognize a device?" sits beside them (below on a phone).

In development, `?sessions_template=list|device` forces a design. A missing or unrecognized value is `device`.

### My orders page

`components.orders_page.base.template` chooses the design of `/profile/orders` (Screen designs, My orders). Both show what
is going, what was ordered, how to order it again and how to review it; both follow `pages.orders` (`tabs`,
`upcoming_orders`, `active_orders`, `past_orders`: shown, hidden and ordered) and the `orders.*` visibility keys. In
development, `?orders_page_template=classic|timeline` forces a design (the production build drops it). A missing or
unrecognized value is `timeline`. The orders embedded in the store search ("Previously ordered", `hideOrders`) are neither
design: they keep their own two tabs (`orders.business_tab`, `orders.products_tab`).

- `timeline` (Now and history, the default): no tabs. **Now** holds the orders in progress, each with its status in
  words, the estimated time and the four steps of the order page (`buildOrderView`), and the scheduled ones; with new
  messages it offers a shortcut to the messages. **Order again** (`ReorderAgain`, `MyOrders/reorderAgain.js`) is a row of
  the dishes of orders that ended well, each with Add (the store's product window) and See all (`?view=dishes`). The
  **History** is receipts by month with a search by store or dish (on what is loaded), filters by store with their
  counts, Reorder on each row and, on a wide screen, a preview of the picked order. Now holds `upcoming_orders` and
  `active_orders` in the order the theme gives them; the History is `past_orders`; the `tabs` section and the keys
  `orders.products_tab` and `orders.business_tab` hide Order again and the filters.
- `classic` (Tabs and cards): the groups of before (Upcoming, Active, Past orders) in the theme's order, with the refined
  card: store logo and name, what was ordered, the status as a label in the customer's words, the estimated time, the
  steps of an order that goes, and the next action named (Track order, Reorder, Review); the whole card opens the order.
  Tabs (`components.orders_page.slots.tabs`) are real ones (counts, arrows, Home and End, the choice in `?tab=`) and only
  exist when there is more than one thing to show: Orders and, in an appointments site, Professionals when there are any.

Behind both there is the SDK's order list (`OrderList` of ordering-components): `timeline` asks for every status in pages
of 30 and loads the next three on its own, so the counts, the dishes and the stores are those of what is loaded, and Load
more orders asks for the rest. The gift cards are not part of My orders: where their tab was there is a link to
`/wallets` (shown when the site has the wallet and gift cards and the theme does not hide `orders.gift_cards_tab`).

### Messages page

`components.messages_page.base.template` chooses the design of `/messages` (Screen designs, Messages). Both are the same page
(`MessagesListing/layouts/Inbox.js`): the conversations in two sections, In Progress and Finished (with the chat of an
ended order read-only, a View order and a Get help), the chat, and the SDK's list of orders behind them. On a wide screen
(1024 px and up) the list and the chat are side by side and the newest conversation with something unread opens by
itself, once; on a phone the list is the page, the chat opens full screen with a way back, and nothing opens until the
customer chooses. `visibility.messages.sort_tabs` (off by default) is a Sort by menu, `visibility.messages.card_details`
(off by default) the store and driver under each row of `classic`, and `visibility.messages.quick_messages` (on by
default; a theme that saved it hidden keeps it hidden) the quick replies of the chat. In development,
`?messages_page_template=classic|context` forces a design. A missing or unrecognized value is `context`.

- `context` (Chat with the order, the default): one row for each person. An order with a driver has a row for the driver
  and another for the store when the theme offers writing to the driver (`visibility.messages.participants`, whose default
  does not change) **or** the order has both a store and a driver assigned, the rule of the order's own chat. The
  list cannot tell whether the store or the driver wrote the unread messages (the SDK gives one count for the order), so
  an order with two people shows a dot on both rows, and an order with one shows its count. Over the chat the order's
  state is pinned (status, time and steps, which can be folded); the chat points to the other person of the order
  ("Also in this order"); on a wide screen a third column shows the order with View order and Reorder (the orders page's
  own steps: a cart of the store asks first). The Finished section folds.
- `classic` (Inbox): one row for each order with the time of its last message and its unread count (the SDK gives no
  text for the last message); the store and the
  driver are two choices inside the chat (a tab bar) when the theme offers the driver (`messages.participants`).

### Wallet page

`components.wallets.base.template` chooses the design of `/wallets` (Screen designs, Wallet). It is one page for cash,
points and gift cards, and the account menu has one link to it. Both designs show the same things (only the wallets the
project enables): the balance in money with how it is used, the points with what they are worth when the plan of the
wallet gives `redemption_rate` and the theme shows it (`visibility checkout.wallet.points_equivalence`, off by default,
the key the checkout's wallet reads) (the level's progress bar is not drawn: the plan exposes no minimum nor next-level
threshold to the web), the movements by month ten at a time with the loyalty level the theme shows
(`visibility wallets.loyalty_level`), and the gift cards (redeem with code and password in the page, buy one to give, and
the ones the customer bought with Send and Resend). A notice, "Gift cards are now in your wallet", closes for good
(`localStorage`). Both follow the order and visibility of the sections of `pages.wallets` (`balance`, `transactions`,
`gift_card_hero`, `gift_card_redeem`, `gift_card_purchase`).

- `single_page` (All in one page, the default): the balance cards are a radiogroup that chooses the movements below; the
  gift cards are a column beside them on a wide screen and under them on a phone (the redeem folds on a phone).
- `classic` (Tabs): a real tablist, always visible with two wallets and with the amount in each tab; one wallet has no
  tabs. The gift cards are a view of their own, with a link from the wallet and a way back.

The URL is the state: `?wallet=cash|credit_point` chooses the wallet in both; `?wallet=gift_card` scrolls to the gift
cards in `single_page` (the block has the anchor `#gift-cards`) and opens their view in `classic`. In development,
`?wallets_template=classic|single_page` forces a design. A missing or unrecognized value is `single_page`. Nothing is
migrated: a theme that saved nothing sees the default.

### Promotions page

`components.promotions.base.template` chooses the design of `/promotions` (Screen designs, Promotions): `coupon`
(Coupons, the default) and `classic` (Offer cards). Both list the same offers and follow the order and visibility of
the sections of `pages.promotions`. In development, `?promotions_template=classic|coupon` forces a design. A missing or
unrecognized value is `coupon`. Nothing is migrated: a theme that saved nothing sees the default.

### Verification page

`components.user_verification.base.template` chooses the design of `/verify` (Screen designs, Verification): `checklist`
(the default) and `classic` (Code boxes). Both verify the same email and phone with the same controller and codes (one
thing at a time, the email first), send the code by SMS or, when the site has WhatsApp, by WhatsApp (a two-option
radio group and one Send code button), wait 60 seconds before the same code can be sent again (`RESEND_WAIT_SECONDS`),
say when the code expires (`components.timer`), show every error in the page with what to do (a failed send says Retry
and keeps the digits; no window opens and no text of the API shows), read the destination in full (Change only for a
guest) and offer Logout on the page. In development, `?user_verification_template=classic|checklist` forces a design. A
missing or unrecognized value is `checklist`. Nothing is migrated: a theme that saved nothing sees the default. Each
design is loaded on demand.

- `checklist`: a context panel (the store of the order in the cart, else the site; its logo or its initial) beside the
  list of what the site asks for, one row per thing to verify with its state (`components.steps` marks, `components.card`
  boxes); only the current row is open, with one code field of slots (`InputCodeField`: it takes a paste and the keyboard's
  one-time code) and its errors inside. When everything is verified the page stays to say so, with Back to your order.
- `classic`: today's single column (52ch, the 420 px it was), with a box for each digit (`InputCode`), a title per channel,
  "Step 1 of 2" when the site asks for both, and "Not your account? Logout". When everything is verified it goes on at once.

Both go back to the page the customer was going to: the redirects to `/verify` (`VerifyRedirect`) carry it in
`location.state.from`, and `VerifyRoute` keeps the page mounted once the customer verified on it. A visit with no origin
goes to the site's home (`fallbackTo`).

### New password page

`components.reset_password.base.template` chooses the design of `/password/reset` (Screen designs, New password):
`link_check` (the default) and `classic`. Both save the same new password with the same controller. The key sits in
`components.reset_password.base`, beside the banner's `background`, `color` and `text`. `link_check` asks the API whether
the link of the email is valid when the page opens, and says so before anything is typed when it expired; if that check
fails for any reason it behaves as `classic` (the link is tried when the password is sent). It does not paint the banner
of `components.reset_password` nor the sections of `pages.reset_password`: they stay saved and show again with `classic`.
In development, `?reset_password_template=classic|link_check` forces a design. A missing or unrecognized value is
`link_check`. Nothing is migrated: a theme that saved nothing sees the default.

### Home page

`components.home_hero.base.template` chooses the design of the Marketplace's home (`/` of a marketplace, `/home` and,
with a full website, `/order`; Screen designs, Ordering home). It lives in `components.home_hero` because the home and the
marketing page's banner (`MarketplaceHero`, `pages.landing`) both read that component: the choice reaches the banner
of both. In development, `?home_template=hero|nearby|explore` forces a design to compare them without publishing a
theme (the production build drops it). The three start an order from the same address (a search sheet that suggests,
offers the current location and, with a session, the saved addresses) and keep `login_account`,
`custom_order_banner`, `promo_banners`, the order and visibility of `pages.home` and the redirect of a single store.
The header's order capsule (address and Delivery / Pickup) is not shown on the home: the three designs carry those
controls.

- `hero` (Banner, the default): the banner with the photo (`images.home_hero`), a veil that keeps the title legible, the
  address field and a button that says what it does, centered (`components.home_hero.base.title_align` and
  `content_align`, `center` by default; only this banner reads them). Under it, the store types: the `business_types`
  section of `pages.home`. That section is painted only with this design: in `nearby` and `explore` it has no effect
  (they carry their own store types), so hiding it there changes nothing. A visibility that follows the design is left
  for implementation notes.
- `nearby` (Stores nearby): a compact band of the theme's color with the title, the address as a search
  bar and Delivery / Pickup; under it, the stores near the visitor, each one the same card as the Comparison list's (`storeCardCss` in
  `src/ui/src/styles/Card/storeCard.js`: the values of `business_card`, one link with an arrow at its end) with its logo, name,
  times and delivery fee marked "approx." until there is an address, the count of open stores, a filter by type, Order again for
  a customer with a session and "See all stores" to `/search`. Touching a store without an exact address opens the
  address sheet and then enters it. The area comes from, in order: the order's address; the browser's location only
  if the visitor already allowed it (it is never asked for); the approximate location the Worker injects
  (`window.__GEO__`: country, city, latitude, longitude, region from Cloudflare). The approximate coordinates only
  ask for stores; they are never saved as an address. A franchise's site lists the franchise's stores and shows no
  store types (the types control does not take a franchise); `hero` and `explore` do the same.
  With four or more stores near the visitor (or a type chosen) that is the whole page. With fewer, the page also shows
  the site's face (a strip with the banner's photo `images.home_hero` / `home_hero_mobile`, the site's name and
  description, painted with the banner's own veil and title color; `visibility.home.hero.title` hides it) and, under
  the near stores, the rest of the project's stores asked for the project's default location
  (`location_default_latitude/longitude`), grouped by city and marked "Outside your area". With none near, a notice
  takes the place of the list: it names where the visitor was put (an address, or the connection's guess, which may be
  wrong), offers an address and, only if the site offers it, pickup. Touching a store outside the area opens a window
  with "Enter your address" (the store is entered once the order holds it) and "See the menu" (the store's page opens
  with no address; one is asked for when something is added). The types filter is not drawn for fewer than four stores.
- `explore` (Explore): large store types with their photo and dishes of the featured stores; each type
  opens the filtered list.

`site.home_title` is an optional heading above the home content (`site.home_html`); empty shows none. The content's
HTML is kept as it is (its links to `/search` with a city included), but its letter and width are normalized to the
theme's: its text, line and font follow the theme's body and headings over any size or font the HTML carries, and it
reads at a reading width. That is a product decision (a content written at 36 px must not take over the page).

A missing or unrecognized value is `nearby`; a theme that saved other `home_hero` values keeps them.

### Product window

`components.product_modal.base.layout` selects the product window in Screen designs. The default, `card`,
puts the gallery above one column of choices and shows group tabs from four visible option groups.
`showcase` puts the full-height gallery beside the independently scrolling choices on wide screens.
Both use the gallery ratio and height cap when the gallery is a band. `sheet` keeps its gallery beside
the options on wide screens, and `steps` keeps its side panel and accordion. Explicit saved layouts
are used as configured. The editor shows `header_background` for `sheet` and `steps` and shows the tabs
scope for `card` and `showcase`. The latter use the navigation slot's size and draw the tabs as the
`line` layout of `Tabs`: a scrolling row of text edge to edge with a hairline under it, the underline
variant's colors, an indicator that slides to the current section (the slot's variant does not change
it), no arrow (the row fades out at its end), and the count of choices made in each group beside its name.

All four layouts read `actions_sticky`, `comment_height`, `slots.add` and `visibility.product.add_price`.
The comment starts collapsed. Pending required choices are listed above the cart action in both
`jump` and `guide`. `components.product_option.slots.required.variant` defaults to `neutral` and uses
the stored variant until validation fails for that group. The failure uses the theme's `badge.danger`.

While the product loads (its options, or the product a link opens) the window draws the loading skeleton of its
layout (`ProductForm/ProductSkeleton.js`), inside the window's own container: the photo's frame and ratio, the
heading with the price, the option navigation (`card`, `showcase`, `sheet`), the groups with their rows (the accordion's
headers in `steps`) and the action bar with the stepper and the add button. The form draws its photo from the first
render of the product, not from an effect, so the swap does not move the window. The skeleton assumes a photo and a
description (unless the theme hides it) and reserves no ingredients; a product without them moves what is under its
heading by that much.

### Site modals

`site.modals.m1`, `m2` and `m3` are up to three modals the owner schedules (a site setting, not part of the theme; the engine has no lists of objects, so the slots are fixed and `m1` wins over `m2` over `m3`). Each has the same nodes: `enabled`, `template` (`none`, `app`, `offer`, `announcement`), `variant` (`a`, `b`), the content (`image`, `eyebrow`, `title`, `text`, `cta_label`, `cta_target`, `cta_url`, `code`), when it opens (`trigger`: on arrival, after `delay_seconds`, after `scroll_percent`, or leaving through the top on a desktop) and who sees it (`page_home`, `page_store`, `page_other`, `devices`, `only_without_app`, `frequency`, `starts_on`, `ends_on`). The text is plain, in one language: the engine has no per-language strings, and only the fixed words of the window (close, copy code) are translated.

The rules live in `src/utils/siteModals.js`: a slot is eligible when it is on with a template, inside its dates (the visitor's calendar day, `ends_on` inclusive), device and page, has not been seen (the key holds slot, template and a hash of the content, so a new modal in the same slot comes back) and, for the `app` template, the site has an app id (`smartBanner`). Never in `/checkout`, `/multi-checkout`, `/multi-cart`, `/orders` or `/multi-orders`, over the cookie notice or over another open dialog. `src/components/SiteModalLayer` decides when, `src/ui/src/components/SiteModal` is the window (it paints from the theme's tokens, a sheet on a phone and a dialog on a desktop), and the layer reports `modal_view`, `modal_click` and `modal_close` to `dataLayer`, `gtag` and `fbq` when the site loads them. The editor's generic form hides the slots (their groups are `hidden`); the Dashboard shows them in its own panel by the `site.modals.` prefix.

### Project settings the web follows

The settings of a project (api-core `configs.key`) belong to the project; the schema only declares which of them this web follows. The block is `site.$extensions["co.ordering.settings"]` of `product.schema.json` (the engine keeps any namespace of a group and reads none of it). The dashboard reads it from the schema the product serves and shows it as «Applies in».

```json
{ "version": 1, "settings": [
  { "key": "guest_checkout_enabled", "support": "full" },
  { "key": "order_types_allowed", "support": "partial",
    "note_key": "SETTING_SUPPORT_NOTE_WEB_SEAT_DELIVERY", "note": "Seat delivery is never offered, even if you allow it." }
] }
```

- `version` is `1`, the format of the block.
- `key` matches `^[a-z0-9_]+$` and is listed once. A key that is not listed claims nothing; the dashboard shows it as «Not declared».
- `support` is `full`, `partial` or `none`. `partial` and `none` need a `note` (English, one sentence for the store owner, at most 140 characters); `full` has none. `note_key` (`^[A-Z0-9_]+$`) is optional: the dashboard shows `t(note_key, note)`, so a new one needs its text added to the dashboard's catalog.
- List a setting as `full` only when every place of the web that could apply it does. If one case ignores it (an order type, a map, a button), it is `partial` and the note says which.
- Keep it true: when you change how the web reads a setting, or start or stop reading one, update the block in the same pull request (and `version` of the schema, section 6). `src/utils/__tests__/settingsSupportDeclaration.test.js` checks the contract and that every declared key appears in the web's code; it cannot check that a `note` is still accurate.
- Publish this setting with the schema when deploying the Website.

### Screens each kind of site has

Screen designs shows only the screens the site paints. The block is `site.$extensions["co.ordering.applies_when"]` of `product.schema.json` (the engine rejects a new key on an editor group, so it keeps the conditions in a namespace of `site`, as it does for the project settings above). The dashboard evaluates it with no list of its own:

```json
{ "version": 1, "groups": {
  "screens.landing": { "site.mode": ["single_store", "franchise"], "site.experience": ["full_website"], "site.tracking_only": [false] }
} }
```

- The franchise home layout has its own group, `screens.franchise_home`, for franchise sites with Full Website and ordering. The selector layout is in `screens.store_selector` for franchise sites with ordering in either website experience.
- A key is `<section>.<group>` of the editor. A group it does not name (or a schema without the block) is shown always.
- Each condition is a site setting (`site.mode`, `site.experience`, `site.tracking_only`) and the values it may have; all of them must hold. A site without a saved value has the setting's default.
- Hiding a group keeps its values and their reset: it only leaves the card out of the editor (its values do not come back to the component's Base, and an error on one of them is listed above the editor instead of opening it).
- What each screen needs is what the web paints, so change the block in the same pull request as the routing or page that changes it: the ordering home (`home`) and the store list (`business_listing`) exist only in a marketplace and a franchise (`MenuHomeRoutes` sends a single store to its store; `/search` redirects it); the Full Website home page (`landing`) has designs only for one store and a franchise (`landingSections`) and never in tracking-only; a tracking-only site paints only the header and its own order page, which ignores `components.order_details.base.template`.

## 7. Don'ts

- No hex, `rgb()`/`rgba()`, `px`, `rem`, `ms` or font names in component styles.
  A literal is only acceptable when it is not a design value (`0`, `100%`,
  layout percentages), is covered by the general 44×44 px touch-area floor or is a recorded, approved exception.
- No colors computed from other colors in a component (`darken`, `lighten`,
  `mix`): derived colors are declared in the schema (`derive`) and served
  ready. A color that does not come from the theme (a business's ribbon)
  goes through the engine's color functions
  (`@orderingco/ordering-theme-engine/colors`: `isLight`, `onColor`,
  `legible`, `shade`, `mix`, `rgbOf`), the same the theme is derived with.
- No reading `theme.values.tokens…` or `theme.values.components…` inline when a
  helper exists.
- No converting a theme value to CSS in a component (`${value}px`, a shadow or
  text built from its values): the view has it.
- No second implementation of a primitive (section 4.2).
- No per-component copy of a token's value "to be safe".
- No hover, lift or cursor on something that cannot be clicked or tapped.
- No new token names; no schema key without its default, editor metadata and
  the rest of section 6.

Some existing code still breaks these rules (literal colors, shadows and
durations in a few `styles.js`). Do not copy it; when you
touch that code, move it to the theme, or report it as an exception if no token
fits.

## 8. Keeping this page true

This page describes the rules and the theme **as they are now**. It must match
`product.schema.json` and the helpers at all times.

- **Same pull request:** a change that touches what this page describes updates it in that pull request. That covers:
  - the schema: token groups or levels, a component's parts, `follows`, `inherits`, `slots`, `scope`;
  - a helper, or a shared primitive in `src/ui/src/styles/`;
  - a rule about which token fits which purpose.
- **Rewrite in place:**
  - edit the sentence that changed, so the page reads as if it had always said the new thing;
  - delete what no longer exists.
- **Not a changelog:**
  - no dates, versions or "was / now / previously / new" notes;
  - no lists of past changes or decisions.

  History lives in git and in the commits.
- **Specific rules only:** add a rule only if it applies across the codebase. A decision about one screen goes in that screen's code or in the docs of `docs/theme-v2/`, not here.
- **Point, don't copy:** prefer pointing to the source over copying values:
  - level names, not their numbers;
  - the helper's file, not its body.

  What is not copied cannot go stale.
