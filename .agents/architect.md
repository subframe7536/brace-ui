# @subf/ui Architecture & Base UI Dependency Graph

Architecture and component dependency reference for **@subf/ui** (`subframe7536/ui`), which mirrors the full [`mui/base-ui`](https://github.com/mui/base-ui) (`@base-ui/react`) component surface on native **SolidJS 2.0 JSX and fine-grained reactivity**.

**Project phase: parity maintenance.** All 41 public modules (39 components + 2 providers) are shipped; the migration waves, status tracker (`status.md`), and execution plan (`plan.md`) are retired. Ongoing work is keeping `src/`, tests, and docs in sync with upstream `ref/base-ui`, closing the residual gaps reported by `pnpm run check:parity` (see [§5](#5-parity-maintenance--tooling)), and Solid 2.0-idiom refactors. Use [`skills/base-ui-parity/SKILL.md`](./skills/base-ui-parity/SKILL.md) for the audit/sync workflow.

For upstream and Solid 2.0 reference inspection, **always check the local git submodules in `ref/`** (`ref/base-ui`, `ref/kobalte`, `ref/moraine`) rather than fetching or cloning from remote.

---

## 1. Architectural Principles

1. **1:1 External Parity with Base UI**: Every public component directory, part name, `index.parts.ts` / `index.ts` export surface, prop signature, default value, `REASONS` / cancelable `eventDetails`, ARIA contract, `data-*` attribute (`*DataAttributes.ts`), CSS custom property (`*CssVars.ts`), and keyboard/pointer/touch behavior mirrors `ref/base-ui/packages/react/src/` (`mui/base-ui`).
2. **100% Native SolidJS 2.0 Internals**: Omit React-only runtime adapters (`merge-props`, `use-render`, `React.cloneElement`, external pub/sub `Store`/`useStore`). Use SolidJS 2.0 signals, memos, `createContextProvider`, `omit()`, native `ref={[...]}`, native `class` (`ClassValue`), explicit `composeHandlers()`, and direct JSX with the shared `<Render>` component (`src/internals/render.tsx`).
3. **Pure Headless (Zero Styling Layer)**: No CSS framework or visual styles in `src/`. Only functional inline styles (Floating UI coordinates, visually-hidden inputs, and Base UI CSS custom properties).
4. **Dual Package Build (`tsdown`)**: Every public subpath (`src/<component>/index.ts`) emits unbundled compiled ESM (`.mjs`), Solid JSX (`.jsx` under the `"solid"` export condition), and `.d.mts` declarations (`tsrs`). `src/internals/*` is strictly private.

---

## 2. Complete Layered Architecture

```text
@subf/ui (target full Base UI surface)
├── Layer 0: Public Types & Providers
│   ├── src/types/                  # Shared Base UI public types (@subf/ui/types)
│   ├── src/direction-provider/     # RTL / LTR direction context (DirectionProvider)
│   └── src/csp-provider/           # Content-Security-Policy nonce context (CSPProvider)
│
├── Layer 1: Private Headless Internals (src/internals/)
│   ├── Rendering & Refs
│   │   ├── render                  # Shared <Render>: dynamic() default tag vs render(props, state), functional class/style + baseClass/baseStyle
│   │   └── element-ref             # createElementRegistrationRef / createElementSetterRef (Solid ref callbacks, no .current)
│   ├── Reactivity & Events
│   │   ├── create-context-provider # SolidJS 2.0 typed context provider helper (object values, optional mode, unified errors)
│   │   ├── direction-context       # Backing context for DirectionProvider / useDirection
│   │   ├── csp-context             # Backing context for CSPProvider (style nonce, disableStyleElements)
│   │   ├── toggle-group-context    # Shared Toggle <-> ToggleGroup context
│   │   ├── controllable-value      # Controlled/uncontrolled triples + cancelable details
│   │   ├── event-details           # BaseUIChangeEventDetails / Generic / Highlight
│   │   ├── reasons                 # Canonical Base UI REASONS constants
│   │   ├── events                  # composeHandlers + event.preventBaseUIHandler()
│   │   ├── event-listener          # Managed DOM event subscriptions
│   │   ├── timeout-manager         # Cancellable timers (delays, press-and-hold, toast)
│   │   ├── highlight-projection    # O(1) pure signal-based highlighted item tracking (Menu/Select/Combobox)
│   │   ├── number-format           # Shared locale-aware Intl.NumberFormat & range formatting
│   │   └── utils / types           # createId, EMPTY_STATE, clamp, callHandler, mergeClass/mergeStyles (Render-internal), BaseUIComponentProps
│   ├── Transition & Animation
│   │   └── transition-status       # data-open/closed/starting-style/ending-style + exit wait
│   ├── Form & Data Primitives
│   │   ├── hidden-input            # Visually-hidden native <input> for form submission
│   │   ├── labelable-provider      # Shared control id / label association
│   │   ├── field-root-context      # Field state (disabled, valid, dirty, touched, filled)
│   │   ├── form-context            # Form validation, errors, field registry coordination
│   │   ├── form-reset              # Native <form> reset event listener (zero-dependency)
│   │   ├── item-equality           # Custom value equality & label/value resolution
│   │   ├── filter                  # Locale-aware Intl.Collator filtering (Combobox/Autocomplete)
│   │   └── typeahead               # Incremental keyboard character-buffer matching
│   ├── Interaction & Navigation
│   │   ├── button-behavior         # Native vs non-native button keyboard/disabled semantics
│   │   ├── composite               # 1D/2D roving tabindex & aria-activedescendant navigation
│   │   └── press-and-hold          # Auto-repeating pointer hold (NumberField, ScrollArrow)
│   └── Overlay Engine (src/internals/overlay/)
│       ├── overlay-stack           # Per-document LIFO stack (nested Escape / outside-press)
│       ├── floating                # @floating-ui/dom autoUpdate + placement + CSS vars + direction/transformOrigin
│       ├── positioner              # useOverlayPositioner, FloatingPortal/Arrow/Backdrop, Overlay{Portal,Positioner}ContextValue (provided per part via <Component>{Portal,Positioner}Context.ts)
│       ├── popup-viewport          # createPopupViewport (morphing [data-previous]/[data-current] containers + popup auto-resize)
│       ├── trigger-switch-transition # createTriggerSwitchTransition (instantType cleared during a detached-trigger move, then `trigger-change`)
│       ├── hover                   # Shared hover open/close delays, safe-polygon corridor & pointer-events mask
│       ├── dismissal               # createOverlayDismissal (Escape/outside-press) & createOverlayChangeEventDetails
│       ├── root-state              # createDetachedOverlayRoot (open, transition, triggers, handles, renderChildren)
│       ├── placement               # Base UI side/align <-> Floating UI placement mapping
│       ├── focus                   # Composed-tree focusable scan, initial/finalFocus, Tab trap
│       ├── outside-press           # composedPath() Shadow DOM + touch-scroll-safe dismissal
│       ├── aria-hide               # Ref-counted aria-hidden="true" outside modal layers
│       ├── scroll-lock             # Ref-counted scrollbar-compensated body scroll lock
│       ├── scroll-into-view        # Active option scroll alignment
│       ├── safe-polygon            # Point-in-polygon diagonal hover corridor checks
│       ├── swipe-math              # Shared directional damping & transform extraction
│       ├── dom                     # Event target, platform & Shadow DOM helpers
│       └── handle                  # Detached trigger handle & reactive payload handoff pattern
│
├── Layer 2: Public Base UI Components (src/<component>/ -> @subf/ui/<component>)
│   ├── Display & Action (5):        Avatar, Button, Meter, Progress, Separator
│   ├── Form & Inputs (15):          Form, Field, Fieldset, Input, Checkbox, CheckboxGroup,
│   │                                Radio, RadioGroup, Switch, Toggle, ToggleGroup,
│   │                                NumberField, Slider, OTPField, PasswordField
│   ├── Disclosure & Layout (5):     Collapsible, Accordion, Tabs, Toolbar, ScrollArea
│   ├── Overlays & Feedback (7):     Dialog, AlertDialog, Drawer, Popover, Tooltip,
│   │                                PreviewCard, Toast
│   └── Menus & Pickers (7):         Select, Menu, ContextMenu, Menubar, NavigationMenu,
│                                    Combobox, Autocomplete
│
├── Layer 3: Docs, Demos & Automation
│   ├── docs/pages/components/<c>/  # index.mdx + demos/*.tsx + generated types.md / types.ts (pnpm run docs:generate)
│   ├── docs/pages/{overview,handbook,utils}/  # Guides + DirectionProvider / CSPProvider pages
│   ├── docs/src/nav.ts             # Sidebar registration (solid-file-router + @subf/unocss)
│   ├── scripts/                    # check-parity.mjs, generate-docs-api.mjs, check-docs-console.mjs
│   ├── e2e/                        # Playwright cross-browser harness & specs (Chromium, Firefox, WebKit; pnpm run test:browser)
│   ├── .github/workflows/          # CI (qa + git diff + test + browser matrix), docs Pages (main + PR previews), Release
│   └── .agents/                    # architect.md (this file), skills/base-ui-parity/
│
└── Reference Submodules (ref/, read-only local checkouts — ignored by oxlint/oxfmt & tsdown)
    ├── ref/base-ui/                # mui/base-ui (packages/react/src/, docs/src/app/(docs)/react/components/)
    ├── ref/kobalte/                # kobaltedev/kobalte v2 (packages/core/src/ Solid 2.0 primitives)
    └── ref/moraine/                # subframe7536/moraine (src/, docs/ companion Solid 2.0 patterns)
```

### 2.1 Local Reference Submodules (`ref/`)

Always inspect these local submodules directly instead of cloning or fetching from remote (if uninitialized on a fresh checkout, run `git submodule update --init --depth 1`):

| Local Path    | Upstream Repository    | Role in `@subf/ui` Development                                                                                                     |
| :------------ | :--------------------- | :--------------------------------------------------------------------------------------------------------------------------------- |
| `ref/base-ui` | `mui/base-ui`          | Canonical API/ARIA/`data-*`/CSS-var/keyboard/test/docs parity target (`ref/base-ui/packages/react/src/`, `ref/base-ui/docs/src/`). |
| `ref/kobalte` | `kobaltedev/kobalte`   | SolidJS 2.0 reactive primitives & DOM edge-case reference (`ref/kobalte/packages/core/src/`, adapted zero-dependency into `src/`). |
| `ref/moraine` | `subframe7536/moraine` | Author's companion SolidJS 2.0 UI library (`ref/moraine/src/`, `ref/moraine/docs/`) for JSX, testing, and docs conventions.        |

---

## 3. Complete Base UI Component Dependency Graph

### 3.1 Cross-Cutting Foundations

```text
DirectionProvider ──► direction-context ──► Tabs, Slider, Toolbar, ToggleGroup, Menu,
                                            Menubar, NavigationMenu, ScrollArea, Select,
                                            Popover, Tooltip, PreviewCard, Combobox

CSPProvider ────────► csp-context ────────► ScrollArea, Slider, NumberField (inline styles)

Form ───────────────► form-context ───────► Field ──► Fieldset
                                              │
                                              ▼ (field-root-context + labelable-provider)
                      Input, Checkbox, CheckboxGroup, RadioGroup, Switch, Select,
                      Slider, NumberField, OTPField, PasswordField, Combobox, Autocomplete
```

### 3.2 Component-to-Component & Shared Engine Dependencies

```text
button-behavior ────► Button, Toggle, Collapsible.Trigger, Dialog.Trigger, Popover.Trigger,
                      Menu.Trigger, Select.Trigger, Tabs.Tab, Toolbar.Button

composite (1D/2D) ──► ToggleGroup, RadioGroup, Tabs, Toolbar, Menu, Menubar,
                      NavigationMenu, Combobox, Autocomplete

transition-status ──► Collapsible, Accordion, Dialog, AlertDialog, Drawer, Popover,
                      Tooltip, PreviewCard, Select, Menu, ContextMenu, Menubar,
                      NavigationMenu, Combobox, Autocomplete, Toast

overlay-engine ─────► Dialog ──┬──► AlertDialog (alertdialog role, pointer dismissal off)
  (stack, focus,               └──► Drawer (swipe gestures, snap points, modal/non-modal)
   outside-press,     Popover, Tooltip (+ Provider delay group), PreviewCard, Toast
   aria-hide,         Select (floating + typeahead + hidden-input + scroll arrows)
   scroll-lock,       Menu ────┬──► ContextMenu (virtual pointer-coordinate anchor)
   floating)                   └──► Menubar (horizontal composite bar + hover switching)
                      NavigationMenu (shared viewport + hover/focus switching)
                      Combobox ───► Autocomplete (free-form input mode + filter)

Group / Parent-Child Component Pairs:
  Checkbox ─────────► CheckboxGroup (shared value[], allValues, parent indeterminate)
  Radio ────────────► RadioGroup (roving focus, shared name/value)
  Toggle ───────────► ToggleGroup (single/multiple pressed state + composite focus)
  Collapsible ──────► Accordion (coordinated single/multiple collapsible panels)
  Input ────────────► NumberField, PasswordField, Combobox, Autocomplete (input semantics)
```

### 3.3 Full Component-to-Primitive Matrix (All 39 Components + 2 Providers)

| Category                | Component / Utility | Direct Component Dependencies       | Core Internal Primitives Required                                                                                                                               |
| :---------------------- | :------------------ | :---------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Providers**           | `CSPProvider`       | —                                   | `create-context-provider`, `csp-context`                                                                                                                        |
| **Providers**           | `DirectionProvider` | —                                   | `create-context-provider`, `direction-context`                                                                                                                  |
| **Display & Action**    | `Avatar`            | —                                   | `create-context-provider`, image load status state                                                                                                              |
| **Display & Action**    | `Button`            | —                                   | `button-behavior` (`nativeButton`, disabled, keyboard activation)                                                                                               |
| **Display & Action**    | `Meter`             | —                                   | `create-context-provider`, `labelable-provider`                                                                                                                 |
| **Display & Action**    | `Progress`          | —                                   | `create-context-provider`, `labelable-provider`                                                                                                                 |
| **Display & Action**    | `Separator`         | —                                   | Pure ARIA `separator` + orientation                                                                                                                             |
| **Form & Inputs**       | `Form`              | —                                   | `form-context`, native constraint validation, `errors` / `onFormSubmit`                                                                                         |
| **Form & Inputs**       | `Field`             | `Form` (optional)                   | `field-root-context`, `labelable-provider`, validity/dirty/touched/filled tracking                                                                              |
| **Form & Inputs**       | `Fieldset`          | `Form` (optional)                   | `create-context-provider`, legend `aria-labelledby`, group `disabled`                                                                                           |
| **Form & Inputs**       | `Input`             | `Field` (optional)                  | `controllable-value`, `field-root-context`                                                                                                                      |
| **Form & Inputs**       | `Checkbox`          | `Field`, `CheckboxGroup` (optional) | `controllable-value`, `hidden-input`, `button-behavior`                                                                                                         |
| **Form & Inputs**       | `CheckboxGroup`     | `Checkbox`, `Field` (optional)      | `controllable-value`, `create-context-provider` (parent/allValues)                                                                                              |
| **Form & Inputs**       | `Radio`             | `RadioGroup`                        | `button-behavior`, `create-context-provider`                                                                                                                    |
| **Form & Inputs**       | `RadioGroup`        | `Radio`, `Field` (optional)         | `controllable-value`, `hidden-input`, `composite`, `direction-context`                                                                                          |
| **Form & Inputs**       | `Switch`            | `Field` (optional)                  | `controllable-value`, `hidden-input`, `button-behavior`                                                                                                         |
| **Form & Inputs**       | `Toggle`            | `ToggleGroup` (optional)            | `controllable-value`, `button-behavior`                                                                                                                         |
| **Form & Inputs**       | `ToggleGroup`       | `Toggle`                            | `controllable-value`, `composite`, `direction-context`                                                                                                          |
| **Form & Inputs**       | `NumberField`       | `Input`, `Field` (optional)         | `controllable-value`, `press-and-hold`, `Intl.NumberFormat`, pointer-lock scrub                                                                                 |
| **Form & Inputs**       | `Slider`            | `Field` (optional)                  | `controllable-value`, `hidden-input`, `direction-context`, pointer drag & step math                                                                             |
| **Form & Inputs**       | `OTPField`          | `Field` (optional)                  | `controllable-value`, `hidden-input`, multi-slot focus/paste/backspace                                                                                          |
| **Form & Inputs**       | `PasswordField`     | `Input`, `Field` (optional)         | `controllable-value`, `button-behavior` (visibility toggle)                                                                                                     |
| **Disclosure & Layout** | `Collapsible`       | —                                   | `controllable-value`, `transition-status`, panel size CSS vars                                                                                                  |
| **Disclosure & Layout** | `Accordion`         | `Collapsible`                       | `controllable-value`, `composite` (header navigation), `direction-context`                                                                                      |
| **Disclosure & Layout** | `Tabs`              | —                                   | `controllable-value`, `composite`, `direction-context`, indicator rect CSS vars                                                                                 |
| **Disclosure & Layout** | `Toolbar`           | `Button`, `Separator` (optional)    | `composite`, `direction-context`                                                                                                                                |
| **Disclosure & Layout** | `ScrollArea`        | `DirectionProvider`, `CSPProvider`  | Scroll metrics, thumb drag, `timeout-manager`, overflow `data-*` hooks                                                                                          |
| **Overlays & Feedback** | `Dialog`            | —                                   | `overlay-stack`, `focus`, `outside-press`, `aria-hide`, `scroll-lock`, `transition-status`, `handle`                                                            |
| **Overlays & Feedback** | `AlertDialog`       | `Dialog` mechanics                  | Same as `Dialog` with `role="alertdialog"` and pointer dismissal disabled                                                                                       |
| **Overlays & Feedback** | `Drawer`            | `Dialog` mechanics                  | Same as `Dialog` + swipe gesture velocity/snap points + `handle`                                                                                                |
| **Overlays & Feedback** | `Popover`           | —                                   | `overlay-stack`, `floating`, `focus`, `outside-press`, `transition-status`, hover/click, `handle`                                                               |
| **Overlays & Feedback** | `Tooltip`           | —                                   | `floating`, `transition-status`, `timeout-manager`, delay group provider, `handle`                                                                              |
| **Overlays & Feedback** | `PreviewCard`       | —                                   | `floating`, `transition-status`, `timeout-manager`, hover/focus trigger, `handle`                                                                               |
| **Overlays & Feedback** | `Toast`             | —                                   | `transition-status`, `timeout-manager`, swipe-to-dismiss, imperative manager queue                                                                              |
| **Menus & Pickers**     | `Select`            | `Field` (optional)                  | `overlay-stack`, `floating`, `outside-press`, `aria-hide`, `scroll-lock`, `transition-status`, `typeahead`, `hidden-input`, `item-equality`, `scroll-into-view` |
| **Menus & Pickers**     | `Menu`              | `Menubar` / `ContextMenu` (opt.)    | `overlay-stack`, `floating`, `composite`, `typeahead`, `outside-press`, `transition-status`, nested submenus, `handle`                                          |
| **Menus & Pickers**     | `ContextMenu`       | `Menu`                              | Virtual anchor at pointer `(clientX, clientY)` + `contextmenu` trigger                                                                                          |
| **Menus & Pickers**     | `Menubar`           | `Menu`                              | Horizontal `composite` bar + hover-switch coordination across child `Menu`s                                                                                     |
| **Menus & Pickers**     | `NavigationMenu`    | —                                   | `floating`, `composite`, `transition-status`, `timeout-manager`, shared viewport & direction                                                                    |
| **Menus & Pickers**     | `Combobox`          | `Input`, `Field` (optional)         | `floating`, `composite`, `filter`, `item-equality`, `transition-status`, `hidden-input`, `scroll-into-view`                                                     |
| **Menus & Pickers**     | `Autocomplete`      | `Combobox`, `Input`, `Field` (opt.) | `Combobox` engine in free-form text mode + inline completion                                                                                                    |

---

## 4. Base UI -> SolidJS 2.0 Mechanism Mapping

| Base UI (`@base-ui/react`)                      | `@subf/ui` (SolidJS 2.0)                                                                                       | Notes & Intentional Boundaries                                                                                                      |
| :---------------------------------------------- | :------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------- |
| `Store` + `useStore` + selectors                | `createSignal`, `createMemo`, `createContextProvider`                                                          | Fine-grained per-property tracking; no external subscription bridge. `store/` is only mirrored for public `<Component>Handle` APIs. |
| `useRenderElement` + `cloneElement`             | Direct JSX or shared `<Render defaultTag render state />` (`src/internals/render.tsx`)                         | Only function `render={(props, state) => ...}` is supported; element (`render={<a />}`) and string-tag render props are omitted.    |
| `mergeProps` / `mergeClass` / `composeRefs`     | `omit()`, native `ref={[props.ref, internalRef]}`, native `class` (`ClassValue`), explicit `composeHandlers()` | No wrapper proxies or `Object.keys` event scanning. `mergeClass` / `mergeStyles` in `internals/utils` are `<Render>`-internal only. |
| `useRef` / `.current` mirrors                   | Plain closure variables, ref callbacks, `internals/element-ref`                                                | React-style `.current` refs and mirror effects are removed; public `*Ref` props take Solid refs.                                    |
| `useControlled`                                 | `createControllableValue` (`src/internals/controllable-value.ts`)                                              | Honors cancelable `eventDetails` (`details.isCanceled` aborts uncontrolled commits).                                                |
| `useTransitionStatus` + `useAnimationsFinished` | `createTransitionStatus` (`src/internals/transition-status.ts`)                                                | Emits `data-open` / `data-closed` / `data-starting-style` / `data-ending-style`; unmount waits for finite `getAnimations()`.        |
| `@floating-ui/react` + popup hooks              | `@floating-ui/dom` + `src/internals/overlay/*`                                                                 | Only runtime dependency. Shared positioning, overlay stack, focus, outside-press, scroll-lock, `aria-hidden`, hover/safe-polygon.   |

Event contract: `composeHandlers(userHandler, internalHandler)` runs the user handler first and skips the internal one after `event.preventBaseUIHandler()`; change callbacks receive `createChangeEventDetails(REASONS.xxx, nativeEvent, triggerEl)` with `cancel()` / `allowPropagation()`.

---

## 5. Parity Maintenance & Tooling

| Command                       | Purpose                                                                                                                                                                                                      |
| :---------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm run check:parity`       | AST diff of `src/` + `docs/` against `ref/base-ui`: migrated modules, missing props/state fields, per-suite test-case coverage, docs example drift. Flags: `-c <component>`, `--all`, `--verbose`, `--json`. |
| `pnpm run docs:generate`      | Regenerates `docs/pages/components/<c>/types.md` + `types.ts` API tables from TypeScript, JSDoc, `*DataAttributes.ts`, and `*CssVars.ts` (never hand-edit them). `docs:validate` checks they are up to date. |
| `pnpm run docs:check-console` | Renders every docs route/demo and fails on console warnings/errors (runs as part of `pnpm run lint` / `qa`).                                                                                                 |
| `pnpm run test:browser`       | Runs the Playwright cross-browser suite in `e2e/` across Chromium, Firefox, and WebKit (IME composition, overlays/focus, accessibility tree, SSR hydration).                                                 |

Live state is whatever these commands report — do not hand-maintain counts in docs. Known standing items:

- **Residual gaps**: `check:parity` currently reports all 41 / 41 upstream Base UI modules migrated with 0 missing props, 0 missing state fields, 0 docs example drift, and 0 test-case gaps.
- **Intentional exclusions**: upstream internal / non-exported `SelectFilterRoot` and `useToastLabelPart`; React-only demo APIs (`Form.action`, `NavigationMenu.Link.render` element form, `useMediaQuery`) are ignored by the checker.
- **Upstream sync**: bump `ref/base-ui` (`git submodule update --remote ref/base-ui`), rerun `check:parity`, then port the diff per component with the `base-ui-parity` skill.
