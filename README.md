<p align="center">
  <a href="https://brace-ui.subf.dev">
    <img src="./docs/public/og-image.png" alt="brace-ui — Unstyled UI components for SolidJS 2.0" width="800" />
  </a>
</p>

# brace-ui

Unstyled, accessible UI primitives built natively for **SolidJS 2.0**, inspired by [Base UI](https://base-ui.com) ergonomics.

- **Built for SolidJS 2.0** — Written in plain Solid JSX with fine-grained reactivity. No React compatibility layer.
- **Accessible by default** — Keyboard navigation, focus management, and ARIA attributes work out of the box.
- **Bring your own styles** — Ships zero CSS. Style with any tool (UnoCSS, Tailwind, CSS Modules, plain CSS) using `data-*` state attributes, CSS variables, or `class` / `style` functions.
- **Small and tree-shakeable** — Import each component from its own path (`brace-ui/dialog`). The only runtime dependency is `@floating-ui/dom`.
- **Familiar API** — Same parts, props, and behavior as [Base UI](https://base-ui.com), so its docs and examples translate directly.

## Quick Start

### Install

```bash
pnpm add brace-ui solid-js @solidjs/web
```

### Usage

Import components from their subpath entry (recommended) or from `brace-ui`:

```tsx
import { Dialog } from 'brace-ui/dialog'

export function App() {
  return (
    <Dialog.Root>
      <Dialog.Trigger class="rounded-lg border px-3.5 py-2 text-sm font-medium">
        Open dialog
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Backdrop class="fixed inset-0 bg-black/40 transition-opacity data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
        <Dialog.Viewport class="fixed inset-0 flex items-center justify-center p-4">
          <Dialog.Popup class="w-full max-w-md rounded-xl bg-white p-6 shadow-xl transition-all data-[starting-style]:(scale-95 opacity-0) data-[ending-style]:(scale-95 opacity-0)">
            <Dialog.Title class="text-base font-semibold">Notifications</Dialog.Title>
            <Dialog.Description class="mt-2 text-sm text-gray-600">
              You are all caught up.
            </Dialog.Description>
            <div class="mt-6 flex justify-end">
              <Dialog.Close class="rounded-lg border px-3 py-1.5 text-sm">Close</Dialog.Close>
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
```

## Documentation

Full component references, interactive demos, and guides are available at [brace-ui.subf.dev](https://brace-ui.subf.dev/).

## License

MIT
