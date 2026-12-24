# brace-ui Architecture & Base UI Dependency Graph

Architecture and component dependency reference for **brace-ui** (`subframe7536/brace-ui`), which mirrors the full [`mui/base-ui`](https://github.com/mui/base-ui) (`@base-ui/react`) component surface on native **SolidJS 2.0 JSX and fine-grained reactivity**.

**Project phase: parity maintenance and foundation hardening.** `brace-ui` ships 52 public modules: 39 Base UI components, 2 providers, and 11 `brace-ui` extensions. The architecture and dependency graph below describe the Solid implementation in `src/`; [§2.1](#21-local-reference-submodules-ref) records the upstream changes for the next sync. Use [`skills/base-ui-parity/SKILL.md`](./skills/base-ui-parity/SKILL.md) for the audit/sync workflow and `pnpm run check:parity` for live gaps.

For upstream and Solid 2.0 reference inspection, **always check the local git submodules in `ref/`** (`ref/base-ui`, `ref/kobalte`) rather than fetching or cloning from remote.

---

## 1. Architectural Principles

1. **Base UI Compatibility Baseline**: For mirrored modules, match upstream part names, exports, props, defaults, `REASONS` / cancelable `eventDetails`, ARIA, DOM attributes, CSS variables, and keyboard/pointer/touch behavior. Extensions cover reusable headless primitives outside the upstream surface.
2. **100% Native SolidJS 2.0 Internals**: Omit React-only runtime adapters (`merge-props`, `use-render`, `React.cloneElement`, external pub/sub `Store`/`useStore`). Use SolidJS 2.0 signals, memos, `createContextProvider`, `omit()`, native `ref={[...]}`, native `class` (`ClassValue`), explicit `composeHandlers()`, and direct JSX with the shared `<Render>` component (`src/internals/render.tsx`).
3. **Pure Headless (Zero Styling Layer)**: No CSS framework or visual styles in `src/`. Only functional inline styles (Floating UI coordinates, visually-hidden inputs, and Base UI CSS custom properties).
4. **Dual Package Build (`tsdown`)**: Every public subpath (`src/<component>/index.ts`) emits unbundled compiled ESM (`.mjs`), Solid JSX (`.jsx` under the `"solid"` export condition), and `.d.mts` declarations (`tsrs`). `src/internals/*` is strictly private.

---

## 2. Complete Layered Architecture

```text
brace-ui (Base UI-compatible surface + headless extensions)
├── Layer 0: Public Types & Providers
│   ├── src/types/                  # Shared Base UI public types (brace-ui/types)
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
│   │   ├── animation-frame         # Cancellable single-slot requestAnimationFrame scheduler (drawer virtual keyboard)
│   │   ├── highlight-projection    # O(1) pure signal-based highlighted item tracking (Menu/Select/Combobox)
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
│   │   └── number-format           # Shared locale-aware Intl.NumberFormat & range formatting
│   ├── Interaction & Navigation
│   │   ├── button-behavior         # Native vs non-native button keyboard/disabled semantics
│   │   ├── collection              # Logical item order / navigation independent of mounted DOM (Combobox, including Autocomplete)
│   │   ├── composite               # 1D/2D roving tabindex & aria-activedescendant navigation
│   │   ├── filter                  # Locale-aware Intl.Collator filtering for pickers and menus
│   │   ├── typeahead               # Incremental keyboard character-buffer matching
│   │   ├── pointer-events          # Virtual clicks, pointer classification & modifier-preserving click forwarding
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
│       ├── focus-guards            # Tab order across trigger / portal boundaries
│       ├── outside-press           # composedPath() Shadow DOM + touch-scroll-safe dismissal
│       ├── policy                  # Modal / trap-focus policy and aria-hide / scroll-lock effects
│       ├── internal-backdrop       # Internal hit surface for modal outside presses
│       ├── aria-hide               # Ref-counted aria-hidden="true" outside modal layers
│       ├── scroll-lock             # Ref-counted scrollbar-compensated body scroll lock
│       ├── scroll-into-view        # Active option scroll alignment
│       ├── safe-polygon            # Point-in-polygon diagonal hover corridor checks
│       ├── swipe-math              # Shared directional damping & transform extraction
│       ├── dom                     # Event target, platform & Shadow DOM helpers
│       └── handle                  # Detached trigger handle & reactive payload handoff pattern
│
├── Layer 2: Public Base UI Components (src/<component>/ -> brace-ui/<component>)
│   ├── Display & Action (5):        Avatar, Button, Meter, Progress, Separator
│   ├── Form & Inputs (15):          Form, Field, Fieldset, Input, Checkbox, CheckboxGroup,
│   │                                Radio, RadioGroup, Switch, Toggle, ToggleGroup,
│   │                                NumberField, Slider, OTPField, PasswordField
│   ├── Disclosure & Layout (5):     Collapsible, Accordion, Tabs, Toolbar, ScrollArea
│   ├── Overlays & Feedback (7):     Dialog, AlertDialog, Drawer, Popover, Tooltip,
│   │                                PreviewCard, Toast
│   ├── Menus & Pickers (7):         Select, Menu, ContextMenu, Menubar, NavigationMenu,
│                                    Combobox, Autocomplete
│   └── brace-ui extensions (11):    Breadcrumbs, Calendar, Carousel, FileField, Pagination,
│                                    Rating, Resizable, SegmentedControl, Stepper, Textarea, Tree
│
├── Layer 3: Docs, Demos & Automation
│   ├── docs/pages/components/<c>/  # index.mdx + demos/*.tsx + generated types.md / types.ts (pnpm run docs:generate)
│   ├── docs/pages/{overview,handbook,utils}/  # Guides + DirectionProvider / CSPProvider pages
│   ├── docs/src/nav.ts             # Sidebar registration (solid-file-router + @subf/unocss)
│   ├── scripts/                    # check-parity.mjs, generate-docs-api.mjs, check-docs-console.mjs
│   ├── e2e/                        # Playwright cross-browser harness & specs (Chromium, Firefox, WebKit; pnpm run test:browser)
│   ├── .github/workflows/          # CI (qa + git diff + changed-file Vitest), docs Pages, Release
│   └── .agents/                    # architect.md (this file), skills/base-ui-parity/
│
└── Reference Submodules (ref/, read-only local checkouts — ignored by oxlint/oxfmt & tsdown)
    ├── ref/base-ui/                # mui/base-ui (packages/react/src/, docs/src/app/(docs)/react/components/)
    └── ref/kobalte/                # kobaltedev/kobalte v2 (packages/core/src/ Solid 2.0 primitives)
```

### 2.1 Local Reference Submodules (`ref/`)

Always inspect these local submodules directly instead of cloning or fetching from remote (if uninitialized on a fresh checkout, run `git submodule update --init --depth 1`):

| Local path    | Role                                                                                       | Previous commit (diff baseline)            | Updated checkout                           |
| :------------ | :----------------------------------------------------------------------------------------- | :----------------------------------------- | :----------------------------------------- |
| `ref/base-ui` | `mui/base-ui` parity reference (`packages/react/src/`, `docs/src/`)                        | `c89b31306bca4e6fd1dd6d48366294bf43b68225` | `510fa2cf34618901b2fde5dc5b084ccf039b8931` |
| `ref/kobalte` | `kobaltedev/kobalte` Solid 2.0 primitive and DOM behavior reference (`packages/core/src/`) | `37c28b78778fc3fe0775e3bb29e9f44e7e27351d` | `668342cd4446b013db72629d0ff2230be561daad` |

The previous commits are the gitlinks recorded before this reference update. Both are available locally. To review the changes without switching either checkout:

```sh
git -C ref/base-ui diff c89b31306bca4e6fd1dd6d48366294bf43b68225..510fa2cf34618901b2fde5dc5b084ccf039b8931 -- packages/react/src docs/src
git -C ref/kobalte diff 37c28b78778fc3fe0775e3bb29e9f44e7e27351d..668342cd4446b013db72629d0ff2230be561daad -- packages/core/src apps/docs
```

The Base UI root export list is unchanged. Local mappings for this revision:

- **Dialog / Drawer / Composite**: `createDialogPopupBehavior` checks the menu positioner context and the nearest composite root. Composite navigation ignores events from portals outside the root. Tabs share layout offsets with the composite scroll helper.
- **Drawer**: `createSwipeDismiss` arbitrates the touch axis and scroll edge for both the viewport and swipe area. Release callbacks return a dismissal direction, `false` to settle, or `undefined` for the threshold fallback.
- **NavigationMenu**: `NavigationMenuPopup` owns size snapshots, transitions and exit sizing for both controlled and trigger-driven switches.
- **Tooltip**: `TooltipTrigger` joins the delay group at the trigger's location. Ungrouped triggers coordinate through document-scoped sessions. The provider owns the cooldown timer.
- **NumberField / Slider**: `internals/decimal.ts` supplies decimal shifts and precision. NumberField parses and validates editing keys using locale details cached by formatter.
- **Combobox / Autocomplete**: `AriaCombobox` tracks the typed query separately from inline completion and reconciles manual highlights by value on refresh.

---

## 3. Component Dependency Graph

### 3.1 Cross-Cutting Foundations

```text
DirectionProvider ──► direction-context ──► Accordion, Calendar, Carousel, Combobox,
                                            Menu, Menubar, NavigationMenu, OTPField,
                                            RadioGroup, Rating, Resizable, ScrollArea,
                                            SegmentedControl, Select, Slider, Stepper,
                                            Tabs, ToggleGroup, Toolbar, Tree
                                            + floating/positioner consumers

CSPProvider ────────► csp-context ────────► PasswordField, ScrollArea, Tabs

Form ───────────────► form-context ───────► Field and participating form controls
Field ──────────────► field-root-context + labelable-provider
                      └──► Input, Textarea, Checkbox, CheckboxGroup, Radio, RadioGroup,
                           Switch, Select, Slider, NumberField, OTPField, PasswordField,
                           Combobox, Autocomplete, Calendar, FileField, Rating,
                           SegmentedControl
Fieldset ───────────► FieldsetRootContext (group disabled state and legend association)
                      └──► Field, CheckboxGroup, RadioGroup, Slider, PasswordField,
                           FileField, Rating, SegmentedControl (consume group disabled state)
```

### 3.2 Component-to-Component & Shared Engine Dependencies

```text
Shared engines → consumers:
  composite          → Accordion, Carousel, Combobox, Menu, Menubar, NavigationMenu,
                        OTPField, RadioGroup, SegmentedControl, Select, Stepper,
                        Tabs, ToggleGroup, Toolbar
  collection          → Combobox (also supplies Autocomplete's collection)
  highlight-projection → Combobox, Menu, Select
  detached overlay root + handles → Dialog, Menu, Popover, PreviewCard, Tooltip
  popup-viewport      → Menu, Popover, PreviewCard, Tooltip
  swipe-math          → Drawer, Toast

Component reuse & coordination (dependency → consumer):
  Dialog             → AlertDialog (role and dismissal policy), Drawer (swipe + snap points)
  Collapsible        → Accordion (panels), Tree (expandable groups)
  Combobox           → Autocomplete (free-form text mode)
  Input              → Field.Control (default input), PasswordField.Input
  CheckboxGroup      → Checkbox (checked values, parent and indeterminate behavior)
  RadioGroup         → Radio (roving focus, name and selection)
  ToggleGroup context → Toggle (pressed state and composite focus)
  Toolbar context    → ToggleGroup, SegmentedControl (toolbar focus coordination)
  Menu              ↔ ContextMenu (pointer-coordinate anchor), Menubar (hover switching)
```

### 3.3 Component-to-Primitive Matrix (52 Public Modules)

Component dependencies list cross-module source references. The shared contexts in §3.1 also connect components that have no direct component import. The last column lists the main specialized primitives or behaviors.

| Category            | Component / Utility | Component Dependencies                | Core Internal Primitives & Behaviors                                                                                 |
| :------------------ | :------------------ | :------------------------------------ | :------------------------------------------------------------------------------------------------------------------- |
| Providers           | `CSPProvider`       | —                                     | `csp-context`                                                                                                        |
| Providers           | `DirectionProvider` | —                                     | `direction-context`                                                                                                  |
| Display & Action    | `Avatar`            | —                                     | Image load status, `timeout-manager`, `transition-status`                                                            |
| Display & Action    | `Button`            | —                                     | `button-behavior` (native/non-native, disabled state, keyboard activation)                                           |
| Display & Action    | `Meter`             | —                                     | `number-format` (value/range formatting)                                                                             |
| Display & Action    | `Progress`          | —                                     | `number-format` (value formatting)                                                                                   |
| Display & Action    | `Separator`         | —                                     | ARIA `separator` and orientation                                                                                     |
| Form & Inputs       | `Form`              | —                                     | `form-context`, field registry, validation and submit events                                                         |
| Form & Inputs       | `Field`             | `Fieldset`, `Input`                   | `field-root-context`, `form-context`, `labelable-provider`, validity/dirty/touched/filled tracking                   |
| Form & Inputs       | `Fieldset`          | —                                     | Group disabled state and legend association                                                                          |
| Form & Inputs       | `Input`             | —                                     | `field-root-context`, `labelable-provider`, `form-reset`                                                             |
| Form & Inputs       | `Checkbox`          | `CheckboxGroup`, `Field`              | `controllable-value`, `hidden-input`, `button-behavior`                                                              |
| Form & Inputs       | `CheckboxGroup`     | `Field`, `Fieldset`                   | `controllable-value`, `item-equality`, parent/all-values coordination                                                |
| Form & Inputs       | `Radio`             | `RadioGroup`, `Field`                 | `button-behavior`, `hidden-input`, `labelable-provider`                                                              |
| Form & Inputs       | `RadioGroup`        | `Field`, `Fieldset`                   | `controllable-value`, `composite`, `direction-context`                                                               |
| Form & Inputs       | `Switch`            | —                                     | `controllable-value`, `hidden-input`, `button-behavior`                                                              |
| Form & Inputs       | `Toggle`            | —                                     | `controllable-value`, `button-behavior`, `toggle-group-context`                                                      |
| Form & Inputs       | `ToggleGroup`       | `Toolbar`                             | `controllable-value`, `composite`, `toggle-group-context`, `direction-context`                                       |
| Form & Inputs       | `NumberField`       | —                                     | `number-format`, `press-and-hold`, `hidden-input`, `form-reset`, pointer-lock scrubbing                              |
| Form & Inputs       | `Slider`            | `Fieldset`                            | `direction-context`, `number-format`, thumb inputs, pointer drag and step math                                       |
| Form & Inputs       | `OTPField`          | `Separator`                           | `composite`, `hidden-input`, multi-slot focus/paste/backspace                                                        |
| Form & Inputs       | `PasswordField`     | `Fieldset`, `Input`                   | `button-behavior`, `csp-context`, visibility state                                                                   |
| Disclosure & Layout | `Collapsible`       | —                                     | `controllable-value`, `transition-status`, panel size CSS vars                                                       |
| Disclosure & Layout | `Accordion`         | `Collapsible`                         | `controllable-value`, `composite`, `direction-context`                                                               |
| Disclosure & Layout | `Tabs`              | —                                     | `composite`, `direction-context`, `csp-context`, indicator rect CSS vars                                             |
| Disclosure & Layout | `Toolbar`           | `Separator`                           | `composite`, `button-behavior`, `direction-context`                                                                  |
| Disclosure & Layout | `ScrollArea`        | —                                     | Scroll metrics, thumb drag, `timeout-manager`, overflow hooks, direction and CSP contexts                            |
| Overlays & Feedback | `Dialog`            | —                                     | Detached `root-state` / `handle`, `overlay-stack`, `dismissal`, `focus`, `policy`, `transition-status`               |
| Overlays & Feedback | `AlertDialog`       | `Dialog`                              | Dialog parts with `role="alertdialog"` and pointer dismissal disabled                                                |
| Overlays & Feedback | `Drawer`            | `Dialog`                              | Dialog mechanics plus `swipe-math` and snap points                                                                   |
| Overlays & Feedback | `Popover`           | —                                     | Detached overlay, `positioner`, `focus-guards`, `policy`, `hover`, `popup-viewport`, `trigger-switch-transition`     |
| Overlays & Feedback | `Tooltip`           | —                                     | Detached overlay, `positioner`, `hover`, `popup-viewport`, provider delay group                                      |
| Overlays & Feedback | `PreviewCard`       | —                                     | Detached overlay, `positioner`, `hover`, `popup-viewport`                                                            |
| Overlays & Feedback | `Toast`             | —                                     | Toast store and transition lifecycle, `timeout-manager`, `swipe-math`, floating anchored toasts                      |
| Menus & Pickers     | `Select`            | `Separator`                           | `floating`, `dismissal`, `focus`, `composite`, `typeahead`, `highlight-projection`, `pointer-events`, `hidden-input` |
| Menus & Pickers     | `Menu`              | `ContextMenu`, `Menubar`, `Separator` | Detached overlay, `floating`, `composite`, `typeahead`, `focus-guards`, `popup-viewport`, nested submenus            |
| Menus & Pickers     | `ContextMenu`       | `Menu`, `Separator`                   | Virtual pointer-coordinate anchor and `contextmenu` trigger                                                          |
| Menus & Pickers     | `Menubar`           | `Menu`                                | `composite` navigation and hover switching among menus                                                               |
| Menus & Pickers     | `NavigationMenu`    | —                                     | `positioner`, `composite`, `hover`, `focus-guards`, shared viewport                                                  |
| Menus & Pickers     | `Combobox`          | `Separator`                           | `collection`, `composite`, `filter`, `highlight-projection`, `floating`, `hidden-input`, `scroll-into-view`          |
| Menus & Pickers     | `Autocomplete`      | `Combobox`, `Separator`               | Combobox engine in free-form text mode with inline completion                                                        |
| Extensions          | `Breadcrumbs`       | —                                     | Navigation/list/link semantics and current-page state                                                                |
| Extensions          | `Calendar`          | —                                     | Date math and calendar grid navigation, `direction-context`, `hidden-input`, `form-reset`                            |
| Extensions          | `Carousel`          | —                                     | Scroll snapping, `composite` indicator navigation, `timeout-manager` autoplay                                        |
| Extensions          | `FileField`         | `Fieldset`                            | Native file input and dropzone, file validation, `field-root-context`, `form-reset`                                  |
| Extensions          | `Pagination`        | —                                     | `controllable-value`, page range and ellipsis calculation, `button-behavior`                                         |
| Extensions          | `Rating`            | `Fieldset`                            | `controllable-value`, keyboard/pointer rating, `direction-context`, `hidden-input`                                   |
| Extensions          | `Resizable`         | —                                     | Panel sizing constraints and pointer/keyboard resize, `direction-context`                                            |
| Extensions          | `SegmentedControl`  | `Field`, `Fieldset`, `Toolbar`        | `composite`, `controllable-value`, `hidden-input`, `form-reset`, selection indicator                                 |
| Extensions          | `Stepper`           | —                                     | `composite`, `controllable-value`, step navigation and status                                                        |
| Extensions          | `Textarea`          | —                                     | Native textarea, `field-root-context`, `labelable-provider`, `form-reset`                                            |
| Extensions          | `Tree`              | `Collapsible`                         | Tree flattening, expansion/selection, `typeahead`, `direction-context`                                               |

---

## 4. Base UI -> SolidJS 2.0 Mechanism Mapping

| Base UI (`@base-ui/react`)                      | `brace-ui` (SolidJS 2.0)                                                                                       | Notes & Intentional Boundaries                                                                                                                                                                        |
| :---------------------------------------------- | :------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Store` + `useStore` + selectors                | `createSignal`, `createMemo`, `createContextProvider`                                                          | Fine-grained per-property tracking; no external subscription bridge. `store/` is only mirrored for public `<Component>Handle` APIs.                                                                   |
| `useRenderElement` + `cloneElement`             | Direct JSX or shared `<Render defaultTag render state />` (`src/internals/render.tsx`)                         | Only function `render={(props, state) => ...}` is supported; element (`render={<a />}`) and string-tag render props are omitted.                                                                      |
| `mergeProps` / `mergeClass` / `composeRefs`     | `omit()`, native `ref={[props.ref, internalRef]}`, native `class` (`ClassValue`), explicit `composeHandlers()` | No wrapper proxies or `Object.keys` event scanning. `mergeClass` / `mergeStyles` in `internals/utils` are `<Render>`-internal only.                                                                   |
| `useRef` / `.current` mirrors                   | Plain closure variables, ref callbacks, `internals/element-ref`                                                | React-style `.current` refs and mirror effects are removed; public `*Ref` props take Solid refs.                                                                                                      |
| `useControlled`                                 | `createControllableValue` (`src/internals/controllable-value.ts`)                                              | Honors cancelable `eventDetails` (`details.isCanceled` aborts uncontrolled commits).                                                                                                                  |
| `useTransitionStatus` + `useAnimationsFinished` | `createTransitionStatus` (`src/internals/transition-status.ts`)                                                | Emits `data-open` / `data-closed` / `data-starting-style` / `data-ending-style`; unmount waits for finite `getAnimations()`.                                                                          |
| Base UI popup utilities                         | `@floating-ui/dom` + `src/internals/overlay/*`                                                                 | `@floating-ui/dom` is the only non-peer runtime dependency. Overlay policy coordinates focus containment, scroll-lock and `aria-hidden`; positioning, dismissal and hover are reusable independently. |

Event contract: `composeHandlers(userHandler, internalHandler)` runs the user handler first and skips the internal one after `event.preventBaseUIHandler()`; change callbacks receive `createChangeEventDetails(REASONS.xxx, nativeEvent, triggerEl)` with `cancel()` / `allowPropagation()`.

---

## 5. Parity Maintenance & Tooling

| Command                       | Purpose                                                                                                                                                                                                                           |
| :---------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm run check:parity`       | AST diff of `src/` + `docs/` against `ref/base-ui`: migrated modules, exports, props/state fields, data attributes, per-suite test-case coverage and docs example drift. Flags: `-c <component>`, `--all`, `--verbose`, `--json`. |
| `pnpm run docs:generate`      | Regenerates `docs/pages/components/<c>/types.md` + `types.ts` API tables from TypeScript, JSDoc, `*DataAttributes.ts`, and `*CssVars.ts` (never hand-edit them). `docs:validate` checks they are up to date.                      |
| `pnpm run docs:check-console` | Renders docs routes/demos and fails on console warnings/errors. Run independently; the release script also runs it.                                                                                                               |
| `pnpm run test:browser`       | Runs the Playwright cross-browser suite in `e2e/` across Chromium, Firefox, and WebKit (IME composition, overlays/focus, accessibility tree, SSR hydration).                                                                      |

Run the checker for live parity status. It covers the upstream modules; the 11 extensions are outside its scope. Use the commit range in §2.1 to review behavioral and shared-internal changes that the AST comparison may miss.

- **Intentional exclusions**: React-only utility modules `merge-props` and `use-render`, `unstable-*` modules, non-exported `SelectFilterRoot` and `useToastLabelPart`, and React-only demo APIs (`Form.action`, `NavigationMenu.Link.render` element form, `useMediaQuery`).
- **Portal tabindex management (not ported)**: upstream `FloatingPortal` sets `tabindex="-1"` on tabbable content of a non-modal portal when focus leaves it and restores it on re-entry, paired with before/after portal guards. brace-ui does not port this. `Popover` (the case with a trigger-adjacent tab order) already renders trigger guards and inside guards (`internals/overlay/focus-guards.tsx`), so Tab from the trigger enters the popup and Tab/Shift+Tab out of it closes it and continues next to the trigger. The tabindex layer would only matter for a popup that stays open after focus leaves, i.e. non-modal `Dialog`, and there it needs a new portal-level guard set in `DialogPortal` plus focus-event bookkeeping shared with the modal, menu, select, combobox, tooltip and preview-card paths. Disabling tabindex without those guards would make the popup unreachable by keyboard, and the regression risk across the shared overlay engine outweighs the benefit for a rarely used mode. Non-modal `Dialog` keeps natural DOM order (portal content follows the page content) and is reachable via `initialFocus`; revisit if a consumer needs trigger-adjacent tab order for non-modal dialogs.
- **Upstream sync**: record the previous gitlink and updated checkout, rerun `check:parity`, and review the local commit range per component with the `base-ui-parity` skill.
