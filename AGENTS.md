# AGENTS.md

Definitive engineering guidelines for coding agents working on **brace-ui** (`subframe7536/brace-ui`) — a SolidJS 2.0 native headless primitive library and the foundation of [Moraine](https://github.com/subframe7536/moraine).

**Project scope:** [Base UI](https://base-ui.com) is the compatibility baseline for component APIs, accessibility, keyboard interactions, DOM contracts, `data-*` attributes, file structure, and default behavior—not the upper bound of functionality. Extend the public API only for reusable primitive-level behavior that cannot reasonably be composed using existing public APIs. Downstream convenience alone does not justify additional props. Preserve Base UI defaults where practical, document intentional deviations, and avoid Moraine-specific abstractions.

Current stage: **pre-1.0, parity maintenance & foundation hardening**. All 41 upstream public modules (39 components + 2 providers) are shipped. Work focuses on keeping `src/`, tests, and docs in sync with upstream `ref/base-ui`, fixing SolidJS 2.0 reactivity/SSR/overlay/form foundations, adding well-scoped generic capabilities, and closing residual gaps reported by `pnpm run check:parity`. Keep strict `mui/base-ui` structural & export parity for side-by-side auditing, paired with pure SolidJS 2.0 native JSX & reactivity internally.

Always inspect upstream through the local read-only submodules in `ref/` (`ref/base-ui`, `ref/kobalte`, `ref/moraine`) — never clone or fetch remotely. Run `git submodule update --init --depth 1` if they are uninitialized.

> **DO NOT USE SUBAGENT UNLESS EXPLICIT REQUIRED**

## Essential Commands

Use `pnpm` for package management and script execution.

- `pnpm run test` — Run Vitest unit & interaction tests once (`vitest run`).
- `pnpm run test:browser` — Run Playwright cross-browser suite (`e2e/`) across Chromium, Firefox, and WebKit.
- `pnpm run qa` — Run `lint` + `format` + `typecheck` (writes fixes; CI then checks `git diff --exit-code`).
  - `pnpm run lint` — `oxlint --fix --max-warnings 0` plus `docs:check-console` (every docs route/demo must render with zero console warnings/errors).
  - `pnpm run format` — `oxfmt` (writes formatting).
  - `pnpm run typecheck` — `tsrs --noEmit --fast`.
- `pnpm run build` — Build ESM + `.jsx` + `.d.mts` bundles via `tsdown`.
- `pnpm run check:parity` — AST parity report against `ref/base-ui` (props, `State` fields, per-suite test-case coverage, docs JSX tree, default export name and Tailwind class drift). Flags: `-c <component>`, `--verbose`, `--all`, `--json`.
- `pnpm run docs:check-console` — Check runtime waring in docs.
- `pnpm run docs:generate` / `pnpm run docs:validate` — Regenerate / verify the generated API reference (`docs/pages/components/<c>/types.md` + `types.ts`).
- `pnpm run docs:dev` / `pnpm run docs:build` — Docs dev server / prerendered build.

Before committing or opening a PR, always verify `pnpm run test && pnpm run qa && pnpm run build` pass cleanly. When a change touches public props, JSDoc, `State`, `*DataAttributes.ts`, `*CssVars.ts`, tests, or demos, also run `pnpm run docs:generate` and `pnpm run check:parity`.

## Commit Convention

Follow Conventional Commits: `<type>(<scope>): <description>`.

- Types: `feat`, `fix`, `refactor`, `docs`, `test`, `style`, `perf`, `build`, `ci`, `chore`, `revert`.
- Scope: affected component or layer (`internals`, `overlay`, `dialog`, `select`, `types`, `docs`, `ci`, etc.).
- Imperative English description, lowercase, no trailing period.

## Base UI File Structure & Export Parity Rules (Mandatory for Review)

**`src/` MUST mirror `mui/base-ui/packages/react/src/` 1:1** so reviewers can diff any component directly against upstream Base UI:

```text
src/                              <── mirrors mui/base-ui/packages/react/src/
├── index.ts                      <── `export * from './<component>'` + `export type * from './types'`
├── types/
│   └── index.ts                  <── public Base UI types (`brace-ui/types`)
├── internals/                    <── private SolidJS 2.0 primitives (NOT exported); full map in .agents/architect.md
│   ├── render.tsx                <── shared <Render> (function `render` prop, functional class/style)
│   ├── element-ref.ts            <── ref-callback registration helpers (no React-style `.current`)
│   ├── create-context-provider.tsx, controllable-value.ts, transition-status.ts
│   ├── events.ts, event-details.ts, reasons.ts, event-listener.ts
│   ├── composite.ts, button-behavior.ts, typeahead.ts, highlight-projection.ts
│   ├── field-root-context.ts, form-context.ts, labelable-provider.tsx, form-reset.ts, hidden-input.tsx
│   ├── types.ts, utils.ts, ...
│   └── overlay/                  <── headless overlay engine (`@floating-ui/dom`, stack, focus, dismissal, hover, aria-hide, scroll-lock)
├── <component>/                  <── e.g. `dialog/`, `select/` (`brace-ui/<component>`)
│   ├── index.ts                  <── namespace export + `export type *` + `*DataAttributes` / `*CssVariables`
│   ├── index.parts.ts            <── `export { <Component><Part> as <Part> } from './<part>/<Component><Part>'`
│   ├── store/<Component>Handle.ts <── only for public `createHandle` / `Handle` (detached triggers)
│   ├── root/
│   │   ├── <Component>Root.tsx
│   │   ├── <Component>RootContext.ts
│   │   └── <Component>Root.test.tsx
│   └── <part>/                   <── kebab-case directory per part (e.g. `trigger/`, `item-indicator/`)
│       ├── <Component><Part>.tsx             <── PascalCase component + merged `export namespace <Component><Part>`
│       ├── <Component><Part>.test.tsx        <── colocated tests for this part
│       ├── <Component><Part>DataAttributes.ts <── present when the part emits `data-*` attributes
│       └── <Component><Part>CssVars.ts        <── present when the part emits CSS custom properties
└── test-util/                    <── Solid 2 microtask-flushing `@solidjs/testing-library` wrapper
```

### Strict Rules for Every Component Directory

1. **One kebab-case folder per part, PascalCase filenames:**
   - Every part lives in `src/<component>/<part>/<Component><Part>.tsx` (e.g. `src/select/item-indicator/SelectItemIndicator.tsx`, `src/dialog/popup/DialogPopup.tsx`).
   - Context files sit alongside their owning part in PascalCase: `root/<Component>RootContext.ts`, `item/<Component>ItemContext.ts`, `group/<Component>GroupContext.ts`.
   - Never flatten component parts into `src/<component>/<component>-<part>.tsx`.
2. **Exact `index.parts.ts` format:**
   - Export each part aliased to its short name: `export { DialogPopup as Popup } from './popup/DialogPopup'`.
   - Do not export types, contexts, or helpers from `index.parts.ts`.
3. **Exact `index.ts` export surface (no flat runtime component exports):**
   - Namespace export: `export * as Dialog from './index.parts'`.
   - Type re-exports for every part: `export type * from './root/DialogRoot'`, etc.
   - Attribute & CSS var namespace exports matching upstream names:
     - `export * as <Component><Part>DataAttributes from './<part>/<Component><Part>DataAttributes'`
     - `export * as <Component><Part>CssVariables from './<part>/<Component><Part>CssVars'`
   - **Never** re-export flat runtime components (like `export { DialogRoot }`) from `src/<component>/index.ts`; consumers always import `Dialog.Root` (matching `@base-ui/react`).
4. **Merged TypeScript `namespace` on every part file:**
   - Every `<Component><Part>.tsx` MUST declare a merged `export namespace <Component><Part>` exporting `Props`, `State`, and (on `Root`) `Actions`, `ChangeEventReason`, `ChangeEventDetails` so `Dialog.Root.Props`, `Select.Popup.State`, etc. work identically to `@base-ui/react`.
5. **Root `src/index.ts` and `package.json` `exports`:**
   - `src/index.ts` only re-exports public components (`export * from './dialog'`) and `export type * from './types'`.
   - **Never** export `src/internals/*` from `src/index.ts` or `package.json` `exports`.
   - Every component must have a matching subpath entry in both `package.json` (`"./<component>"`) and `tsdown.config.ts`.
6. **Do NOT mirror React-only files from Base UI:**
   - Omit React pub/sub stores (`DialogStore.ts`, `select/store.ts`), `merge-props/`, `use-render/`, and wrapper helpers like `renderBaseUIElement`, `mergeStyle`, or `composeRefs` — use SolidJS 2.0 native JSX, signals/memos/context, `omit`, `ref={[...]}`, and `class` (`ClassValue`) directly.
   - Exception: keep `store/<Component>Handle.ts` when implementing the public `createHandle` / `Handle` API (Dialog, Menu, Popover, PreviewCard, Tooltip; AlertDialog and Drawer wrap it in their own `handle.ts`). `mergeClass` / `mergeStyles` in `internals/utils.ts` are private to `<Render>` and must not be used in parts.
7. **Preserve ALL comments and test cases (Mandatory):**
   - **Comments & JSDoc:** Preserve and migrate all JSDoc comments on components, props, `State` interfaces, `*DataAttributes.ts`, `*CssVars.ts`, and non-obvious inline behavioral comments from upstream `mui/base-ui` (adapting only React-specific wording to Solid 2.0). Never strip existing JSDoc or explanatory comments during refactoring or porting.
   - **Test cases:** Preserve all existing unit/interaction tests and migrate corresponding colocated test suites (`<Component><Part>.test.tsx`) from upstream `mui/base-ui` whenever porting or modifying a component. Never delete or weaken test assertions to make a refactor pass.

Agent working references (keep up to date on every architectural change):

- **[.agents/architect.md](./.agents/architect.md)** — System architecture, layered directory layout, internal/cross-component dependency graph, Base UI -> SolidJS 2.0 mechanism mapping, and parity maintenance tooling / standing exclusions (update when internals, dependency edges, or mappings change).
- **[.agents/skills/base-ui-parity/SKILL.md](./.agents/skills/base-ui-parity/SKILL.md)** — End-to-end Base UI 1:1 parity sync & update workflow.
- **`pnpm run check:parity`** — Live parity tracker against `ref/base-ui` (replaces the retired `.agents/status.md`; do not hand-maintain status counts).

## Non-Negotiable Architecture Rules

### 1. Pure Headless — Zero Styling Layer

- Never add UnoCSS, Tailwind, CSS-in-JS, or `*.recipe.ts` files.
- Only functional inline styles are permitted (Floating UI positioning, visually-hidden `<input>`, CSS custom properties like `--nested-dialogs`, `--anchor-width`, `--anchor-height`, `--available-width`, `--available-height`, `--transform-origin`).

### 2. SolidJS 2.0 Native JSX & Reactivity Only

- **Do not port** Base UI's React runtime adapters: no custom `Store` / `useStore`, no React `useRender` / `cloneElement`, no `renderBaseUIElement`, no `mergeClass` / `mergeStyle` / `composeRefs` wrappers.
- **Direct JSX in every part:** Render native JSX elements directly (`<button>`, `<div>`, `<h2>`, `<p>`, `<span>`), using `omit(props, ...)` to strip consumed props and letting the Solid compiler emit fine-grained attribute updates.
- **Native `ref` & `class` composition:** Use Solid 2.0's native `ref={[props.ref, internalRef]}` array flattening and native `class`, no more React's `.current`.
- **Explicit event chaining:** Use `composeHandlers(props.onClick, internalHandler)` directly on the specific JSX event props a part handles — never scan `Object.keys` dynamically.
- **Function-only `render` props via `<Render>`:** `render={(props, state) => ...}` is the only supported form (no element `render={<a />}`, no string tags). Route it through the shared `<Render>` component (`src/internals/render.tsx`), which mounts the callback once via `dynamic()`; pass a getter-backed `state` so field reads stay fine-grained instead of re-running the callback.
- **No React-style refs:** Never port `useRef` / `.current` mirrors or "latest value" mirror effects. Use closure variables, ref callbacks, and `src/internals/element-ref.ts`; public `*Ref` props accept Solid refs.
- **Lazy state accessors:** Use plain getter functions `const state = () => ({ ... })` (or `EMPTY_STATE` for stateless parts) rather than eagerly allocating `createMemo` objects on every component instance.

### 3. Base UI API, Behavior & DOM Parity

- **Controlled / uncontrolled triples:** Use `createControllableValue` for every controllable prop (`open`/`defaultOpen`/`onOpenChange`, `value`/`defaultValue`/`onValueChange`).
- **Cancelable `eventDetails`:** Always pass a `createChangeEventDetails(REASONS.xxx, nativeEvent, triggerEl)` object as the second argument to change callbacks. Respect `details.isCanceled` before committing state or closing popups, and respect `details.isPropagationAllowed` before calling `event.stopPropagation()`.
- **Event handler chaining:** User handlers run **before** internal handlers via `composeHandlers`. If the user calls `event.preventBaseUIHandler()`, skip the internal handler. Note that `callHandler(event, handler)` takes `event` first and `handler` second.
- **Transition lifecycle:** Overlay popups and backdrops must use `createTransitionStatus` so `data-open`, `data-closed`, `data-starting-style`, and `data-ending-style` follow Base UI semantics and exit animations finish before unmounting.
- **Nested overlays:** Always register open overlays with `pushOverlayLayer` and gate `Escape` / outside-press dismissal with `isTopOverlay` and `isInsideOverlayLayer`.

## Testing Guidelines

- Tests run in `jsdom` via Vitest. `vitest.config.ts` aliases `@solidjs/testing-library` to `src/test-util/testing-library.ts`, which calls `flush()` after every `fireEvent` dispatch so DOM assertions observe settled Solid 2 state.
- Colocate tests beside the part they verify (e.g. `src/dialog/root/DialogRoot.test.tsx`, `src/dialog/trigger/DialogTrigger.test.tsx`, `src/dialog/popup/DialogPopup.test.tsx`).
- Every component test suite must preserve all existing assertions and verify:
  1. Default & controlled/uncontrolled state transitions.
  2. Full ARIA roles and relationships (`aria-expanded`, `aria-controls`, `aria-labelledby`, `aria-describedby`, `aria-selected`, `aria-modal`, etc.).
  3. All `data-*` state attributes matching `*DataAttributes.ts`.
  4. Keyboard interactions (arrows, Home/End, Enter/Space, Escape, Tab focus containment, Typeahead where applicable).
  5. Event details (`reason`, `details.cancel()`, `details.allowPropagation()`) and `event.preventBaseUIHandler()`.
  6. Function `class`/`style`, Solid 2 `class` array/object values, `ref` composition, and function `render` prop composition.
- Upstream test suites are tracked per file by `pnpm run check:parity`; port missing upstream cases rather than leaving a suite under-covered. Only React-internal store tests, element-cloning `render={<a />}` tests, and unexported internal parts may be skipped.

## Checklist for Syncing or Adding a Component

Follow the `base-ui-parity` skill for the full workflow. Minimum steps:

1. Inspect upstream `ref/base-ui/packages/react/src/<component>/` (start from `pnpm run check:parity -c <component> --verbose`) for exact part folders, filenames, `index.ts`, `index.parts.ts`, `*DataAttributes.ts`, `*CssVars.ts`, JSDoc comments, tests, props, `REASONS`, ARIA attributes, and keyboard map.
2. Mirror the directory layout under `src/<component>/` (omitting React-only `store/` files; use `<Component>RootContext.ts` + Solid 2 signals/memos and native JSX directly).
3. Preserve all JSDoc comments on components, props, data attributes, and CSS variables, and migrate colocated `<Component><Part>.test.tsx` test suites.
4. Add merged `export namespace <Component><Part>` on every part file and verify `index.ts` exports match upstream.
5. For a new component only: register the subpath entry in `src/index.ts`, `tsdown.config.ts`, and `package.json` (`exports`), and add its docs page to `docs/src/nav.ts`.
6. Port upstream demos to `docs/pages/components/<component>/demos/*.tsx`, update `index.mdx`, and run `pnpm run docs:generate` (never hand-edit `types.md` / `types.ts`).
7. Run `pnpm run test && pnpm run qa && pnpm run build` and confirm 0 warnings and 0 type errors, then `pnpm run check:parity` shows no new gaps.

## Solid JS 2 Reference

- Full reference: `node_modules/solid-js/CHEATSHEET.md`; the same text is the `solid-2.0-cheatsheet` skill in `node_modules/solid-js/skills/`.
- Diagnostics: dev builds print `[CODE] message` plus an `in <App> › …` owner line. The first report of each code ends with a footer naming `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md`, one section per code (`STRICT_READ_UNTRACKED`, `REACTIVE_WRITE_IN_OWNED_SCOPE`, `LOADING_ON_OUTSIDE_HOLD`, …). Fix the cause; never suppress a code.
- Evidence loops: `node_modules/@solidjs/diagnostics/skills/agent-loops/SKILL.md` (`captureArtifact`). With `@solidjs/vite-plugin`'s `diagnostics` option the dev server answers `POST /__solid/diagnostics` (`begin`, `active`, `whyDidRun`, `costs`, `end`).

## Fast Feedback Loop

After edits, prefer short targeted checks before running the full suite:

- Lint (agent-friendly output, exits non-zero on error/warning): `pnpm exec oxlint --disable-nested-config --format agent --max-warnings 0 --report-unused-disable-directives <paths>`
- Typecheck: `pnpm run typecheck` (root) and `pnpm --filter brace-ui-docs run typecheck` (docs)
- Tests for edited files: `pnpm run test --changed` (or `pnpm run test --sinceLastRun` after a baseline run, experimental). Vitest automatically switches to its short agent reporter when it detects an agent.
- Retrying known failures only: `pnpm run test --lastFailed` (never use `--lastFailed` to select tests after a new edit).
- Before finishing or committing, still run the full required checks: `pnpm run test && pnpm run qa && pnpm run build` (and `pnpm run docs:generate` / `pnpm run check:parity` when public APIs, JSDoc, tests, or demos change).
