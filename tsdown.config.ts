import solid from '@solidjs/vite-plugin'
import { defineConfig } from 'tsdown'
import type { ExportsOptions } from 'tsdown'

const componentEntries = {
  index: './src/index.ts',
  accordion: './src/accordion/index.ts',
  'alert-dialog': './src/alert-dialog/index.ts',
  autocomplete: './src/autocomplete/index.ts',
  avatar: './src/avatar/index.ts',
  breadcrumbs: './src/breadcrumbs/index.ts',
  button: './src/button/index.ts',
  calendar: './src/calendar/index.ts',
  carousel: './src/carousel/index.ts',
  checkbox: './src/checkbox/index.ts',
  'checkbox-group': './src/checkbox-group/index.ts',
  collapsible: './src/collapsible/index.ts',
  combobox: './src/combobox/index.ts',
  'context-menu': './src/context-menu/index.ts',
  'csp-provider': './src/csp-provider/index.ts',
  dialog: './src/dialog/index.ts',
  'direction-provider': './src/direction-provider/index.ts',
  drawer: './src/drawer/index.ts',
  field: './src/field/index.ts',
  fieldset: './src/fieldset/index.ts',
  'file-field': './src/file-field/index.ts',
  form: './src/form/index.ts',
  input: './src/input/index.ts',
  listbox: './src/listbox/index.ts',
  menu: './src/menu/index.ts',
  menubar: './src/menubar/index.ts',
  meter: './src/meter/index.ts',
  'navigation-menu': './src/navigation-menu/index.ts',
  'number-field': './src/number-field/index.ts',
  'otp-field': './src/otp-field/index.ts',
  pagination: './src/pagination/index.ts',
  'password-field': './src/password-field/index.ts',
  popover: './src/popover/index.ts',
  'preview-card': './src/preview-card/index.ts',
  progress: './src/progress/index.ts',
  radio: './src/radio/index.ts',
  'radio-group': './src/radio-group/index.ts',
  rating: './src/rating/index.ts',
  resizable: './src/resizable/index.ts',
  'scroll-area': './src/scroll-area/index.ts',
  'segmented-control': './src/segmented-control/index.ts',
  select: './src/select/index.ts',
  separator: './src/separator/index.ts',
  slider: './src/slider/index.ts',
  stepper: './src/stepper/index.ts',
  switch: './src/switch/index.ts',
  tabs: './src/tabs/index.ts',
  textarea: './src/textarea/index.ts',
  toast: './src/toast/index.ts',
  toggle: './src/toggle/index.ts',
  'toggle-group': './src/toggle-group/index.ts',
  toolbar: './src/toolbar/index.ts',
  tooltip: './src/tooltip/index.ts',
  tree: './src/tree/index.ts',
}

const entry = {
  ...componentEntries,
  types: './src/types/index.ts',
}

const packageExports: ExportsOptions = {
  customExports(exports, { pkg, chunks, isPublish }) {
    const jsxEntries = new Set<string>()
    for (const group of Object.values(chunks)) {
      for (const chunk of group) {
        if (chunk.type !== 'chunk' || !chunk.isEntry || !chunk.fileName.endsWith('.jsx')) {
          continue
        }
        jsxEntries.add(chunk.fileName.replaceAll('\\', '/').replace(/\.jsx$/, ''))
      }
    }

    const typesVersions: Record<string, Array<string>> = {}

    for (const [key, value] of Object.entries(exports)) {
      if (typeof value !== 'string') {
        continue
      }
      const slashIndex = value.lastIndexOf('/')
      const fileName = value.slice(slashIndex + 1)
      if (!fileName.endsWith('.mjs') && !fileName.endsWith('.jsx')) {
        continue
      }
      const dir = value.slice(0, slashIndex + 1)
      const name = fileName.replace(/\.(?:mjs|jsx)$/, '')
      const typesPath = `${dir}${name}.d.mts`
      exports[key] = {
        types: typesPath,
        ...(jsxEntries.has(name) ? { solid: `${dir}${name}.jsx` } : {}),
        default: `${dir}${name}.mjs`,
      }
      if (key.startsWith('./')) {
        typesVersions[key.slice(2)] = [typesPath]
      }
    }

    if (!isPublish && Object.keys(typesVersions).length > 0) {
      pkg.typesVersions = {
        '*': typesVersions,
      }
    }

    return exports
  },
}

export default defineConfig([
  {
    entry,
    plugins: [solid()],
    unbundle: true,
    clean: true,
    dts: {
      generator: 'tsrs',
    },
    exports: packageExports,
  },
  {
    entry: componentEntries,
    unbundle: true,
    clean: false,
    platform: 'neutral',
    outExtensions: () => ({ js: '.jsx' }),
    dts: false,
    exports: packageExports,
  },
])
