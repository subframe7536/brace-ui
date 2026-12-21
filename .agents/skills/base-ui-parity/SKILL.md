---
name: base-ui-parity
description: End-to-end workflow for syncing brace-ui (SolidJS 2.0) with upstream mui/base-ui — auditing and updating existing components, props, DOM attributes, a11y, keyboard events, tests, MDX docs, and demos for complete Base UI parity, or porting a newly added upstream component.
---

# Base UI Parity Sync & Update Workflow

All 41 upstream public modules are already shipped, so this workflow is primarily used to **audit and update existing components** for complete, item-by-item Base UI parity (after an upstream `ref/base-ui` bump, a bug report, or a `check:parity` gap). The same bar applies when porting a component newly added upstream. The implementation stays 100% native SolidJS 2.0 JSX.

Always follow `AGENTS.md` and `.agents/architect.md` (layering, dependency graph, Base UI -> Solid 2.0 mechanism mapping) as the source of truth for repository architecture.

## Mandatory Complete-Migration Bar (Zero Omissions)

Every parity update or new-component port **MUST** achieve complete 1:1 coverage across all 7 dimensions—never ship a partial subset or omit secondary parts/props without explicit user approval:

1. **Every part & component prop**: Every public `<Component>.<Part>`, detached handle (`createHandle` / `Handle`), prop, default value, `State`, `Actions`, `REASONS`, cancelable `eventDetails`, and merged `export namespace <Component><Part>`.
2. **Every DOM attribute & CSS variable**: Every `data-*` attribute defined in upstream `*DataAttributes.ts`, every CSS custom property defined in `*CssVars.ts`, and all native/conditional HTML attributes (`id`, `role`, `hidden`, `disabled`, `tabindex`, `type`, etc.).
3. **Complete a11y contract**: Every ARIA role, dynamic relationship (`aria-expanded`, `aria-controls`, `aria-labelledby`, `aria-describedby`, `aria-activedescendant`, `aria-selected`, `aria-checked`, `aria-pressed`, `aria-modal`, `aria-readonly`, `aria-required`, `aria-disabled`, `aria-hidden`, `aria-multiselectable`, etc.), focus management (`initialFocus`, `finalFocus`, focus trap, focus restoration), and modal inertness/scroll-lock.
4. **Complete keyboard interaction map**: Every upstream keyboard binding and edge case (Arrow keys, `Home`/`End`, `PageUp`/`PageDown`, `Enter`/`Space`, `Escape`, `Tab`/`Shift+Tab`, loop/skip-disabled rules, open/closed typeahead, modifier guards, and propagation/cancelation behavior).
5. **Complete test suites**: Every applicable upstream `*.test.tsx` file and test case migrated to colocated `<Component><Part>.test.tsx` files with full assertions preserved.
6. **Complete MDX documentation**: Full `docs/pages/components/<component>/index.mdx` covering usage guidelines, anatomy, a11y/keyboard behavior, and the generated API reference (`types.md` / `types.ts` from `pnpm run docs:generate`), plus navigation registration in `docs/src/nav.ts`.
7. **Complete interactive demos**: Every applicable example from upstream Base UI docs implemented as live SolidJS 2.0 demos under `docs/pages/components/<component>/demos/*.tsx` and embedded in `index.mdx`.

## Phase 1: Inspect Upstream & Build Complete Audit Matrix

1. **Use the local `ref/base-ui` submodule** — never clone or fetch `mui/base-ui` into `/tmp`. Initialize it if needed (`git submodule update --init --depth 1`); bump it only when syncing to a newer upstream (`git submodule update --remote ref/base-ui`).
   - Source: `ref/base-ui/packages/react/src/<component>/`
   - Docs & demos: `ref/base-ui/docs/src/app/(docs)/react/components/<component>/`

   When checking shared popup/list/transition/composite behavior, also inspect `ref/base-ui/packages/react/src/utils/` and `ref/base-ui/packages/react/src/internals/`.

2. **Start from the checker**: `pnpm run check:parity -c <component> --verbose` lists missing props / `State` fields, under-covered test suites, and docs example drift. Treat its output as the minimum audit list, not the whole audit.

3. **Audit every single item against `src/<component>/` and `docs/`**:
   - **Parts & exports**: Every kebab-case part directory, `index.parts.ts`, `index.ts`, `*DataAttributes.ts`, `*CssVars.ts`, and `store/<Component>Handle.ts`.
   - **Props & types**: Diff every prop name, type signature, default value, callback parameter (`eventDetails`, `reason`), and `State` field on every part.
   - **DOM attributes & CSS vars**: Verify every entry in `*DataAttributes.ts` and `*CssVars.ts` is emitted under the exact same state conditions.
   - **a11y & keyboard map**: Walk through every ARIA attribute and `onKeyDown` / `keydown` handler in upstream source and tests; list every key and state transition.
   - **Upstream test suites**: Enumerate every `*.test.tsx` file and every `it(...)` block in upstream `<component>/`. Classify each strictly as:
     - **Migrate (required)**: All component behavior, props, DOM attributes, a11y, keyboard, pointer/touch, transitions, controlled/uncontrolled, render prop, and detached handle tests.
     - **Skip only when not applicable**: React-internal store tests (`store.test.tsx`), React element-cloning `render={<a />}` tests, and unexported internal/experimental parts (`SelectFilterRoot`, `useToastLabelPart`). Every upstream component exists in `brace-ui`, so cross-component integration tests are always **migrate (required)**.
   - **Upstream docs & demos**: Enumerate every demo and API table in upstream `docs/src/app/(docs)/react/components/<component>/`.

4. **Confirm skips explicitly**: If any upstream test or demo is skipped as React-only, state the exact list and reason before proceeding.

## Phase 2: Implement Component Parity (Native SolidJS 2.0)

### 2.1 File Structure & Export Surface

Mirror `mui/base-ui/packages/react/src/<component>/` 1:1 under `src/<component>/`:

- One kebab-case folder per part (`src/<component>/<part>/<Component><Part>.tsx`).
- Context files live beside their owning part (`root/<Component>RootContext.ts`, `portal/<Component>PortalContext.ts`, etc.).
- `src/<component>/index.parts.ts` exports short names only (`export { DialogPopup as Popup } from './popup/DialogPopup'`).
- `src/<component>/index.ts` exports `export * as <Component> from './index.parts'`, `export type *` from each part, and `*DataAttributes` / `*CssVariables` namespaces. Never export flat runtime components.
- For a **new component**, register its subpath in:
  1. `src/index.ts` (`export * from './<component>'`)
  2. `tsdown.config.ts` (both ESM+DTS entry and `.jsx` entry)
  3. `package.json` (`exports["./<component>"]`)
- Never export `src/internals/*` from `src/index.ts` or `package.json`.
- Omit React-only adapters (`store/` pub-sub stores, `useRenderElement`, `mergeProps`, `composeRefs`, `mergeClass`). Keep `store/<Component>Handle.ts` only when implementing public `createHandle` / `Handle` APIs.

### 2.2 SolidJS 2.0 Implementation Rules & Pitfalls

- **Context creation**: Always use `createContextProvider` from `src/internals/create-context-provider.tsx` (SolidJS 2.0 `createContext` does not expose `.Provider`).
- **No reactive writes in owned scope (`REACTIVE_WRITE_IN_OWNED_SCOPE`)**: Never write signals synchronously inside a component body or `createMemo`. For synchronous registration (e.g. detached handle root attachment), push to a plain array/map synchronously and update reactive signals inside `createEffect`.
- **Direct JSX + shared `<Render>` component (`src/internals/render.tsx`)**:
  - Support `render` only as a function `(props, state) => JSX.Element` or fall back to the default intrinsic tag. Element-form (`render={<a />}`) and string-tag render props are intentionally not supported. Pass a getter-backed `state` object so render callbacks mount once while field reads stay reactive.
  - Strip consumed props with `omit(props, ...)` before `{...rest}`.
  - When `nativeButton={false}` (or non-button tag), omit the HTML `disabled` attribute and emit `aria-disabled` + `data-disabled`, and remove `tabindex` when disabled.
  - Compose refs natively with `ref={[props.ref, internalRef]}` and events explicitly with `composeHandlers(props.onClick, internalHandler)`.
  - **No React-style refs**: never port `useRef` / `.current` mirrors or "latest value" mirror effects. Use plain closure variables, ref callbacks, and `src/internals/element-ref.ts` helpers; public `*Ref` props accept Solid refs.
- **Actual DOM `id` sync & multi-instance cleanup guard**:
  - For label/title/description parts (`Dialog.Title`, `Dialog.Description`, `Select.Label`, `Select.GroupLabel`), read `node?.getAttribute('id') || undefined` inside `createEffect` so a custom `render={(p) => <h2 {...p} id="custom" />}` or `id={undefined}` stays accurate on `aria-labelledby` / `aria-describedby`.
  - Guard unmount cleanup with `if (domId && untrack(ctx.xxxId) === domId)` so an older unmounting instance never clears a newer instance's ID.
- **Exit transitions & positioning**:
  - Drive mount/unmount and `data-open` / `data-closed` / `data-starting-style` / `data-ending-style` with `createTransitionStatus`.
  - Keep floating positioners active and visible while `ctx.mounted()` (not just `ctx.open()`) so exit animations do not snap or jump before unmounting.
  - Preserve transient visual state (such as `Select` highlighted item) during exit transitions; reset highlight only after unmount or when re-opening.
  - When `Portal` uses `keepMounted`, apply `hidden={!ctx.mounted()}` on popup/backdrop elements so closed elements stay hidden from accessibility and layout.
- **Pointer, touch & Shadow DOM semantics**:
  - Ignore non-main button clicks (`event.button !== 0`) on triggers and outside-press handlers.
  - Use `event.composedPath()` in outside-press containment checks so Shadow DOM targets work properly.
  - Distinguish `pointerType === 'touch'` where Base UI does (e.g. highlight on touch `pointerdown`, ignore touch `pointermove` and `pointerleave` so scrolling and tapping behave natively on mobile).
- **Controlled state & event details**:
  - Use `createControllableValue` for every controlled/uncontrolled triple.
  - Emit `createChangeEventDetails(REASONS.xxx, nativeEvent, triggerEl)` and honor `details.isCanceled` and `details.isPropagationAllowed`.
- **Comments & JSDoc**: Migrate and preserve all upstream JSDoc comments on components, props, `State`, `*DataAttributes.ts`, `*CssVars.ts`, and non-obvious behavioral comments (adapting React wording to SolidJS 2.0).

## Phase 3: Complete Test Suite Migration

1. **Colocate tests** beside every part: `src/<component>/<part>/<Component><Part>.test.tsx` (plus `root/<Component>Root.detached-triggers.test.tsx` when detached handles exist).
2. **Follow `brace-ui` testing patterns**:
   - Tests run in Vitest + `jsdom`; `@solidjs/testing-library` is aliased to `src/test-util/testing-library.ts`, which flushes Solid 2 microtasks after every `fireEvent`.
   - Call `flush()` from `solid-js` after direct signal writes (`setOpen(false); flush()`).
   - When an overlay is open with `modal={true}`, outside elements (including the trigger) are inside an `aria-hidden="true"` container—query them with `{ hidden: true }`.
3. **Verify 100% coverage across every migrated test case**:
   - Every part's default, controlled, and uncontrolled transitions and error messages when rendered outside its required context/portal.
   - Every ARIA role and attribute (`aria-*`) and dynamic ID cleanup.
   - Every `data-*` attribute in `*DataAttributes.ts` and CSS var in `*CssVars.ts`.
   - Every keyboard event and navigation rule (Arrow keys, `Home`/`End`, `PageUp`/`PageDown`, `Enter`/`Space`, `Escape`, `Tab`/`Shift+Tab`, disabled skipping, typeahead).
   - Every pointer & touch interaction (hover highlight, touch tap/scroll, non-main button ignore, multi-touch outside-press, Shadow DOM outside-press).
   - `eventDetails.reason`, `details.cancel()`, `details.allowPropagation()`, `event.preventBaseUIHandler()`.
   - `keepMounted`, `initialFocus` / `finalFocus`, nested overlays, functional `class`/`style`, `ref` composition, and function `render` prop.
4. **Never weaken assertions** or delete existing tests to make a refactor pass. Re-run `pnpm run check:parity -c <component>` and confirm no suite is under-covered.

## Phase 4: Complete MDX Documentation & Demos

Each component page lives in `docs/pages/components/<component>/` (providers in `docs/pages/utils/<module>/`):

```text
docs/pages/components/<component>/
├── index.mdx     <── frontmatter (title, description, section, package, baseUi) + demos + guidelines + anatomy
├── demos/*.tsx   <── one live SolidJS 2.0 demo per upstream example
├── types.md      <── GENERATED API reference (props, data attributes, CSS vars) — do not edit
└── types.ts      <── GENERATED part list wiring types.md into the page — do not edit
```

1. **Migrate all applicable demos** into `demos/*.tsx` using `brace-ui/<component>` and UnoCSS:
   - Cover the primary usage plus every upstream feature demo (controlled, grouped/disabled, multiple, nested, detached triggers, scroll arrows, transitions, etc.). `check:parity` reports docs example drift.
   - Write idiomatic Solid 2.0 demos: `<For>` / `<Repeat>` for lists, `onSettled` for post-mount work, native `class` values — no React-style patterns.
   - For components like `Select` whose popup is unmounted initially, always pass `items` to `<Select.Root>` when using `defaultValue` so SSR and initial closed state display labels rather than raw values.
   - Verify prerendered HTML renders the expected initial label/state without hydration mismatches.
2. **Update `index.mdx`**: `<Demo>` blocks for every demo file, usage guidelines, a complete **Anatomy** snippet showing all parts, and keyboard/accessibility notes where applicable.
3. **Regenerate the API reference**: after any prop / JSDoc / `State` / `*DataAttributes.ts` / `*CssVars.ts` change, run `pnpm run docs:generate` and commit the resulting `types.md` / `types.ts`. Fix wording in the source JSDoc, never in the generated files.
4. **Register navigation** for new pages in `docs/src/nav.ts`.
5. **Update agent docs** only when architecture changes: `.agents/architect.md` for new internal primitives, dependency edges, mechanism-mapping changes, or new standing exclusions. Do not hand-maintain test counts or per-component status — `check:parity` is the live tracker.

## Phase 5: Quality Gate & Commit

Run the complete local verification suite before pushing:

```bash
pnpm run qa             # oxlint --fix --max-warnings 0 + docs:check-console, oxfmt, tsrs --noEmit --fast
pnpm run test           # vitest run
pnpm run build          # tsdown (.jsx, .mjs, .d.mts)
pnpm run check:parity   # no new [GAPS] for touched components
pnpm run docs:validate  # generated types.md / types.ts up to date
pnpm run docs:build     # vite client + ssr + prerender
```

Confirm:

- `oxlint` reports **0 warnings and 0 errors**.
- All formatted files match `oxfmt` output verbatim (CI checks `git diff --exit-code` after `pnpm run qa`).
- Every migrated test file and test case passes.
- `check:parity` reports no new gaps and `docs:validate` passes.
- Both library build (`tsdown`) and docs prerender build (`docs:build`) succeed.

Commit changes using Conventional Commits (`<type>(<scope>): <description>`, lowercase imperative English, no trailing period), grouping logical layers cleanly (e.g. `feat(<component>): ...`, `test(<component>): ...`, `docs(<component>): ...`).

## Comparable documentation demos

For each matched upstream demo, keep the upstream default-exported component name and use a default import in the MDX page. Start with the pinned Tailwind example when one exists. Keep the JSX node order, wrappers, and class tokens (including their order) comparable. Use Solid's class prop and native reactive control flow; use upstream data-* tokens without adding UnoCSS brackets.

Review docs-presentation findings in check:parity --verbose or --json independently of the API demo report. A CSS Modules-only demo has a JSX/export baseline, but no directly comparable utility class baseline. A dynamic class expression that cannot be evaluated statically is reported rather than silently accepted.
