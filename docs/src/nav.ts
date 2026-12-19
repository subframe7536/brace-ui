export interface NavItem {
  title: string
  href: string
  badge?: string
  external?: boolean
}

export interface NavSection {
  title: string
  items: ReadonlyArray<NavItem>
}

export const DOCS_NAV: ReadonlyArray<NavSection> = [
  {
    title: 'Overview',
    items: [
      { title: 'Quick Start', href: '/overview/quick-start' },
      { title: 'Accessibility', href: '/overview/accessibility' },
      { title: 'Community', href: '/overview/community' },
      { title: 'About', href: '/overview/about' },
    ],
  },
  {
    title: 'Handbook',
    items: [
      { title: 'Styling', href: '/handbook/styling' },
      { title: 'Animation', href: '/handbook/animation' },
      { title: 'Composition', href: '/handbook/composition' },
      { title: 'Customization', href: '/handbook/customization' },
      { title: 'Forms', href: '/handbook/forms' },
      { title: 'TypeScript', href: '/handbook/typescript' },
      { title: 'llms.txt', href: '/llms.txt', external: true },
    ],
  },
  {
    title: 'Utils',
    items: [
      { title: 'CSPProvider', href: '/utils/csp-provider' },
      { title: 'DirectionProvider', href: '/utils/direction-provider' },
    ],
  },
  {
    title: 'Components',
    items: [
      { title: 'Accordion', href: '/components/accordion' },
      { title: 'Alert Dialog', href: '/components/alert-dialog' },
      { title: 'Autocomplete', href: '/components/autocomplete' },
      { title: 'Avatar', href: '/components/avatar' },
      { title: 'Breadcrumbs', href: '/components/breadcrumbs', badge: 'Preview' },
      { title: 'Button', href: '/components/button' },
      { title: 'Calendar', href: '/components/calendar', badge: 'Preview' },
      { title: 'Carousel', href: '/components/carousel', badge: 'Preview' },
      { title: 'Checkbox', href: '/components/checkbox' },
      { title: 'Checkbox Group', href: '/components/checkbox-group' },
      { title: 'Collapsible', href: '/components/collapsible' },
      { title: 'Combobox', href: '/components/combobox' },
      { title: 'Context Menu', href: '/components/context-menu' },
      { title: 'Dialog', href: '/components/dialog' },
      { title: 'Drawer', href: '/components/drawer' },
      { title: 'Field', href: '/components/field' },
      { title: 'Fieldset', href: '/components/fieldset' },
      { title: 'File Field', href: '/components/file-field', badge: 'Preview' },
      { title: 'Form', href: '/components/form' },
      { title: 'Input', href: '/components/input' },
      { title: 'Listbox', href: '/components/listbox', badge: 'Preview' },
      { title: 'Menu', href: '/components/menu' },
      { title: 'Menubar', href: '/components/menubar' },
      { title: 'Meter', href: '/components/meter' },
      { title: 'Navigation Menu', href: '/components/navigation-menu' },
      { title: 'Number Field', href: '/components/number-field' },
      { title: 'OTP Field', href: '/components/otp-field' },
      { title: 'Pagination', href: '/components/pagination', badge: 'Preview' },
      { title: 'Password Field', href: '/components/password-field', badge: 'Preview' },
      { title: 'Popover', href: '/components/popover' },
      { title: 'Preview Card', href: '/components/preview-card' },
      { title: 'Progress', href: '/components/progress' },
      { title: 'Radio Group', href: '/components/radio-group' },
      { title: 'Rating', href: '/components/rating', badge: 'Preview' },
      { title: 'Resizable', href: '/components/resizable', badge: 'Preview' },
      { title: 'Scroll Area', href: '/components/scroll-area' },
      { title: 'Segmented Control', href: '/components/segmented-control', badge: 'Preview' },
      { title: 'Select', href: '/components/select' },
      { title: 'Separator', href: '/components/separator' },
      { title: 'Slider', href: '/components/slider' },
      { title: 'Stepper', href: '/components/stepper', badge: 'Preview' },
      { title: 'Switch', href: '/components/switch' },
      { title: 'Tabs', href: '/components/tabs' },
      { title: 'Textarea', href: '/components/textarea', badge: 'Preview' },
      { title: 'Toast', href: '/components/toast' },
      { title: 'Toggle', href: '/components/toggle' },
      { title: 'Toggle Group', href: '/components/toggle-group' },
      { title: 'Toolbar', href: '/components/toolbar' },
      { title: 'Tooltip', href: '/components/tooltip' },
      { title: 'Tree', href: '/components/tree', badge: 'Preview' },
    ],
  },
]

export const FLAT_NAV_ITEMS: ReadonlyArray<NavItem & { section: string }> = DOCS_NAV.flatMap(
  (section) => section.items.map((item) => ({ ...item, section: section.title })),
)

const PAGE_NAV_ITEMS = FLAT_NAV_ITEMS.filter((item) => !item.external)

export function getPrevNextNav(pathname: string): {
  prev?: NavItem & { section: string }
  next?: NavItem & { section: string }
} {
  const normalized = pathname === '/' ? '/' : pathname.replace(/\/+$/, '')
  const index = PAGE_NAV_ITEMS.findIndex((item) => item.href === normalized)
  if (index === -1) {
    return {}
  }
  return {
    prev: index > 0 ? PAGE_NAV_ITEMS[index - 1] : undefined,
    next: index < PAGE_NAV_ITEMS.length - 1 ? PAGE_NAV_ITEMS[index + 1] : undefined,
  }
}
