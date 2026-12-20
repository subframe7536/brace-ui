import type { JSX } from '@solidjs/web'
import { For, Show } from 'solid-js'
import type { Accessor } from 'solid-js'

import { Accordion } from '../accordion'
import { AlertDialog } from '../alert-dialog'
import { Autocomplete } from '../autocomplete'
import { Avatar } from '../avatar'
import { Breadcrumbs } from '../breadcrumbs'
import { Button } from '../button'
import { Calendar } from '../calendar'
import type { CalendarDate } from '../calendar'
import { Carousel } from '../carousel'
import { Checkbox } from '../checkbox'
import { CheckboxGroup } from '../checkbox-group'
import { Collapsible } from '../collapsible'
import { Combobox } from '../combobox'
import { ContextMenu } from '../context-menu'
import { CSPProvider } from '../csp-provider'
import { Dialog } from '../dialog'
import { DirectionProvider } from '../direction-provider'
import { Drawer } from '../drawer'
import { Field } from '../field'
import { Fieldset } from '../fieldset'
import { FileField } from '../file-field'
import { Form } from '../form'
import { Input } from '../input'
import { Listbox } from '../listbox'
import { Menu } from '../menu'
import { Menubar } from '../menubar'
import { Meter } from '../meter'
import { NavigationMenu } from '../navigation-menu'
import { NumberField } from '../number-field'
import { OTPField } from '../otp-field'
import { Pagination } from '../pagination'
import { PasswordField } from '../password-field'
import { Popover } from '../popover'
import { PreviewCard } from '../preview-card'
import { Progress } from '../progress'
import { Radio } from '../radio'
import { RadioGroup } from '../radio-group'
import { Rating } from '../rating'
import { Resizable } from '../resizable'
import { ScrollArea } from '../scroll-area'
import { SegmentedControl } from '../segmented-control'
import { Select } from '../select'
import { Separator } from '../separator'
import { Slider } from '../slider'
import { Stepper } from '../stepper'
import { Switch } from '../switch'
import { Tabs } from '../tabs'
import { Textarea } from '../textarea'
import { Toast } from '../toast'
import { Toggle } from '../toggle'
import { ToggleGroup } from '../toggle-group'
import { Toolbar } from '../toolbar'
import { Tooltip } from '../tooltip'
import { Tree } from '../tree'

export function InputTextareaFixture(): JSX.Element {
  return (
    <form data-testid="ssr-form">
      <Input name="u-input" defaultValue="server-input" data-testid="u-input" />
      <Input name="c-input" value="ctrl-input" data-testid="c-input" />
      <Textarea name="u-textarea" defaultValue="server-textarea" data-testid="u-textarea" />
      <Textarea name="c-textarea" value="ctrl-textarea" data-testid="c-textarea" />
    </form>
  )
}

export function OTPFieldFixture(props: { slots?: () => Array<string> }): JSX.Element {
  const defaultSlots = ['a', 'b', 'c']
  return (
    <OTPField.Root length={3} defaultValue="456">
      <For each={props.slots ? props.slots() : defaultSlots}>
        {(slotKey) => <OTPField.Input data-slot-key={slotKey} />}
      </For>
    </OTPField.Root>
  )
}

export function ScrollAreaFixture(props: {
  showFirst?: () => boolean
  disableStyleElements?: boolean
  nonce?: string
}): JSX.Element {
  return (
    <CSPProvider disableStyleElements={props.disableStyleElements} nonce={props.nonce}>
      <div data-testid="scroll-wrapper">
        <Show when={props.showFirst ? props.showFirst() : true}>
          <ScrollArea.Root>
            <ScrollArea.Viewport>First</ScrollArea.Viewport>
          </ScrollArea.Root>
        </Show>
        <ScrollArea.Root>
          <ScrollArea.Viewport>Second</ScrollArea.Viewport>
        </ScrollArea.Root>
      </div>
    </CSPProvider>
  )
}

export function SliderPrehydrationFixture(props: {
  nonce?: string
  thumbAlignment?: 'edge' | 'edge-client-only'
}): JSX.Element {
  return (
    <CSPProvider nonce={props.nonce}>
      <Slider.Root defaultValue={[25, 75]} thumbAlignment={props.thumbAlignment ?? 'edge'}>
        <Slider.Control data-testid="ssr-slider-control">
          <Slider.Track>
            <Slider.Indicator data-testid="ssr-slider-indicator" />
            <Slider.Thumb data-testid="ssr-slider-thumb-0" index={0} />
            <Slider.Thumb data-testid="ssr-slider-thumb-1" index={1} />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
    </CSPProvider>
  )
}

export function SelectionProjectionFixture(): JSX.Element {
  return (
    <div data-testid="selection-projection-ssr">
      <Select.Root defaultOpen defaultValue="b">
        <Select.Positioner>
          <Select.Popup>
            <Select.Item value="a" data-testid="ssr-select-a">
              <Select.ItemText>Alpha</Select.ItemText>
            </Select.Item>
            <Select.Item value="b" data-testid="ssr-select-b">
              <Select.ItemText>Beta</Select.ItemText>
            </Select.Item>
          </Select.Popup>
        </Select.Positioner>
      </Select.Root>
      <Tabs.Root defaultValue="b">
        <Tabs.List>
          <Tabs.Tab value="a" data-testid="ssr-tab-a">
            Tab A
          </Tabs.Tab>
          <Tabs.Tab value="b" data-testid="ssr-tab-b">
            Tab B
          </Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="a" keepMounted data-testid="ssr-panel-a">
          Panel A
        </Tabs.Panel>
        <Tabs.Panel value="b" keepMounted data-testid="ssr-panel-b">
          Panel B
        </Tabs.Panel>
      </Tabs.Root>
    </div>
  )
}

export function PortalFixture(): JSX.Element {
  return (
    <div data-testid="portal-wrapper">
      <span data-testid="before">Before</span>
      <Dialog.Root defaultOpen>
        <Dialog.Trigger data-testid="portal-trigger">Open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup data-testid="hydrated-portal-content">Portal Body</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
      <span data-testid="after">After</span>
    </div>
  )
}

const CALENDAR_TODAY = { year: 2026, month: 12, day: 13 } as const
const SELECT_ITEMS = [
  { label: 'Alpha', value: 'a' },
  { label: 'Beta', value: 'b' },
] as const
const TREE_ITEMS = [
  {
    id: 'src',
    label: 'src',
    children: [{ id: 'index', label: 'index.ts' }],
  },
  { id: 'readme', label: 'README.md' },
] as const

const CALENDAR_COMPOSITION_TODAY = { year: 2026, month: 12, day: 9 }

function ManualCalendarRows(props: { showWeekNumbers: boolean }): JSX.Element {
  const calendar = Calendar.useCalendar()

  return (
    <>
      <Calendar.GridHead>
        <tr>
          <Show when={props.showWeekNumbers}>
            <Calendar.GridHeadCell>Wk</Calendar.GridHeadCell>
          </Show>
          <For each={calendar.weekdays()}>{(day) => <Calendar.GridHeadCell weekday={day} />}</For>
        </tr>
      </Calendar.GridHead>
      <tbody>
        <For each={calendar.months()[0]!.weeks}>
          {(week) => (
            <tr>
              <Show when={props.showWeekNumbers}>
                <Calendar.WeekNumber weekNumber={week.weekNumber} />
              </Show>
              <For each={week.days}>
                {(date) => (
                  <Calendar.GridBodyCell date={date}>
                    <Calendar.GridBodyCellTrigger />
                  </Calendar.GridBodyCell>
                )}
              </For>
            </tr>
          )}
        </For>
      </tbody>
    </>
  )
}

function GeneratedCalendarRows(props: { showWeekNumbers: boolean }): JSX.Element {
  return (
    <>
      <Calendar.GridHead>
        <Calendar.GridHeadRow>
          {(_weekday, index) => (
            <>
              <Show when={index === 0 && props.showWeekNumbers}>
                <Calendar.GridHeadCell>Wk</Calendar.GridHeadCell>
              </Show>
              <Calendar.GridHeadCell>—</Calendar.GridHeadCell>
            </>
          )}
        </Calendar.GridHeadRow>
      </Calendar.GridHead>
      <Calendar.GridBody>
        {(weekIndex) => {
          const renderDate = Object.assign(
            (date: Accessor<CalendarDate>, index: number) => (
              <>
                <Show when={index === 0 && props.showWeekNumbers}>
                  <Calendar.WeekNumber weekIndex={weekIndex()} />
                </Show>
                <Calendar.GridBodyCell date={date()}>
                  <Calendar.GridBodyCellTrigger />
                </Calendar.GridBodyCell>
              </>
            ),
            { [Symbol('metadata')]: true },
          )
          return <Calendar.GridRow weekIndex={weekIndex()}>{renderDate}</Calendar.GridRow>
        }}
      </Calendar.GridBody>
    </>
  )
}

export function CalendarCompositionFixture(props: {
  manual: boolean
  showWeekNumbers?: boolean
}): JSX.Element {
  return (
    <Calendar.Root today={CALENDAR_COMPOSITION_TODAY} locale="en-US" weekStartsOn={1}>
      <Calendar.Heading />
      <Calendar.Grid>
        <Show
          when={props.manual}
          fallback={<GeneratedCalendarRows showWeekNumbers={props.showWeekNumbers ?? true} />}
        >
          <ManualCalendarRows showWeekNumbers={props.showWeekNumbers ?? true} />
        </Show>
      </Calendar.Grid>
    </Calendar.Root>
  )
}

export const MODULE_SSR_FIXTURES: Record<string, () => JSX.Element> = {
  accordion: () => (
    <Accordion.Root defaultValue={['a']}>
      <Accordion.Item value="a">
        <Accordion.Header>
          <Accordion.Trigger>Section A</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Panel>Content A</Accordion.Panel>
      </Accordion.Item>
      <Accordion.Item value="b">
        <Accordion.Header>
          <Accordion.Trigger>Section B</Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Panel>Content B</Accordion.Panel>
      </Accordion.Item>
    </Accordion.Root>
  ),

  'alert-dialog': () => (
    <div>
      <AlertDialog.Root>
        <AlertDialog.Trigger>Delete</AlertDialog.Trigger>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop />
          <AlertDialog.Popup>
            <AlertDialog.Title>Confirm</AlertDialog.Title>
            <AlertDialog.Description>Are you sure?</AlertDialog.Description>
            <AlertDialog.Close>Cancel</AlertDialog.Close>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
      <AlertDialog.Root defaultOpen>
        <AlertDialog.Trigger>Open</AlertDialog.Trigger>
        <AlertDialog.Portal>
          <AlertDialog.Popup>
            <AlertDialog.Title>Open Alert</AlertDialog.Title>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  ),

  autocomplete: () => (
    <div>
      <Autocomplete.Root items={['Apple', 'Banana']} defaultOpen>
        <Autocomplete.Input aria-label="Fruit" />
        <Autocomplete.Clear>Clear</Autocomplete.Clear>
        <Autocomplete.Portal>
          <Autocomplete.Positioner>
            <Autocomplete.Popup>
              <Autocomplete.Status>2 items</Autocomplete.Status>
              <Autocomplete.List>
                {(item: string) => <Autocomplete.Item value={item}>{item}</Autocomplete.Item>}
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    </div>
  ),

  avatar: () => (
    <Avatar.Root>
      <Avatar.Image src="/avatar.png" alt="User" />
      <Avatar.Fallback>SU</Avatar.Fallback>
    </Avatar.Root>
  ),

  breadcrumbs: () => (
    <Breadcrumbs.Root>
      <Breadcrumbs.List>
        <Breadcrumbs.Item>
          <Breadcrumbs.Link href="/">Home</Breadcrumbs.Link>
        </Breadcrumbs.Item>
        <Breadcrumbs.Separator />
        <Breadcrumbs.Item>
          <Breadcrumbs.Ellipsis />
        </Breadcrumbs.Item>
        <Breadcrumbs.Separator />
        <Breadcrumbs.Item>
          <Breadcrumbs.Link href="/ui" current>
            UI
          </Breadcrumbs.Link>
        </Breadcrumbs.Item>
      </Breadcrumbs.List>
    </Breadcrumbs.Root>
  ),

  button: () => (
    <div>
      <Button>Primary</Button>
      <Button nativeButton={false} render={(p) => <span {...p} />}>
        Non-native
      </Button>
    </div>
  ),

  calendar: () => (
    <Calendar.Root
      today={CALENDAR_TODAY}
      defaultVisibleMonth={{ year: 2026, month: 12 }}
      defaultValue={CALENDAR_TODAY}
      locale="en-US"
    >
      <Calendar.Header>
        <Calendar.PrevTrigger>Prev</Calendar.PrevTrigger>
        <Calendar.ViewTrigger>
          <Calendar.Heading />
        </Calendar.ViewTrigger>
        <Calendar.NextTrigger>Next</Calendar.NextTrigger>
      </Calendar.Header>
      <Calendar.Grid view="day">
        <Calendar.GridHead>
          <Calendar.GridHeadRow>
            {(day) => <Calendar.GridHeadCell weekday={day()} />}
          </Calendar.GridHeadRow>
        </Calendar.GridHead>
        <Calendar.GridBody>
          {(weekIndex) => (
            <Calendar.GridRow weekIndex={weekIndex()}>
              {(date) => (
                <Calendar.GridBodyCell date={date()}>
                  <Calendar.GridBodyCellTrigger />
                </Calendar.GridBodyCell>
              )}
            </Calendar.GridRow>
          )}
        </Calendar.GridBody>
      </Calendar.Grid>
    </Calendar.Root>
  ),

  carousel: () => (
    <Carousel.Root aria-label="Slides">
      <Carousel.Viewport>
        <Carousel.Track>
          <Carousel.Item>Slide 1</Carousel.Item>
          <Carousel.Item>Slide 2</Carousel.Item>
        </Carousel.Track>
      </Carousel.Viewport>
      <Carousel.Previous>Prev</Carousel.Previous>
      <Carousel.Next>Next</Carousel.Next>
      <Carousel.IndicatorGroup>
        <Carousel.Indicator index={0} aria-label="Slide 1" />
        <Carousel.Indicator index={1} aria-label="Slide 2" />
      </Carousel.IndicatorGroup>
    </Carousel.Root>
  ),

  checkbox: () => (
    <Checkbox.Root defaultChecked name="agree">
      <Checkbox.Indicator>✓</Checkbox.Indicator>
    </Checkbox.Root>
  ),

  'checkbox-group': () => (
    <CheckboxGroup defaultValue={['a']}>
      <Checkbox.Root value="a" name="items">
        <Checkbox.Indicator>✓</Checkbox.Indicator>
      </Checkbox.Root>
      <Checkbox.Root value="b" name="items">
        <Checkbox.Indicator>✓</Checkbox.Indicator>
      </Checkbox.Root>
    </CheckboxGroup>
  ),

  collapsible: () => (
    <Collapsible.Root defaultOpen>
      <Collapsible.Trigger>Toggle</Collapsible.Trigger>
      <Collapsible.Panel>Collapsible Body</Collapsible.Panel>
    </Collapsible.Root>
  ),

  combobox: () => (
    <Combobox.Root items={['Alpha', 'Beta']} defaultValue="Alpha" defaultOpen>
      <Combobox.Label>Choice</Combobox.Label>
      <Combobox.Input />
      <Combobox.Trigger>Toggle</Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup>
            <Combobox.Status>2 options</Combobox.Status>
            <Combobox.List>
              {(item: string) => (
                <Combobox.Item value={item}>
                  <Combobox.ItemIndicator>✓</Combobox.ItemIndicator>
                  {item}
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  ),

  'context-menu': () => (
    <ContextMenu.Root defaultOpen>
      <ContextMenu.Trigger>Right click</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Item>Copy</ContextMenu.Item>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  ),

  'csp-provider': () => (
    <CSPProvider nonce="matrix-nonce">
      <NumberField.Root defaultValue={5} locale="en-US">
        <NumberField.ScrubArea>
          <NumberField.ScrubAreaCursor />
        </NumberField.ScrubArea>
        <NumberField.Group>
          <NumberField.Decrement>-</NumberField.Decrement>
          <NumberField.Input />
          <NumberField.Increment>+</NumberField.Increment>
        </NumberField.Group>
      </NumberField.Root>
    </CSPProvider>
  ),

  dialog: () => (
    <Dialog.Root defaultOpen>
      <Dialog.Trigger>Open</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop />
        <Dialog.Popup>
          <Dialog.Title>Dialog Title</Dialog.Title>
          <Dialog.Description>Dialog Description</Dialog.Description>
          <Dialog.Close>Close</Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  ),

  'direction-provider': () => (
    <DirectionProvider direction="rtl">
      <div dir="rtl">RTL Root</div>
    </DirectionProvider>
  ),

  drawer: () => (
    <Drawer.Root defaultOpen>
      <Drawer.Trigger>Open Drawer</Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Backdrop />
        <Drawer.Viewport>
          <Drawer.Popup>
            <Drawer.Content>
              <Drawer.Title>Drawer Title</Drawer.Title>
              <Drawer.Description>Drawer Description</Drawer.Description>
              <Drawer.Close>Close</Drawer.Close>
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  ),

  field: () => (
    <Field.Root name="username">
      <Field.Label>Username</Field.Label>
      <Field.Control defaultValue="alice" required />
      <Field.Description>Enter your handle</Field.Description>
      <Field.Error>Required</Field.Error>
    </Field.Root>
  ),

  fieldset: () => (
    <Fieldset.Root>
      <Fieldset.Legend>Account</Fieldset.Legend>
      <Input name="email" defaultValue="a@b.c" />
    </Fieldset.Root>
  ),

  'file-field': () => (
    <FileField.Root name="files">
      <FileField.Dropzone>Drop files</FileField.Dropzone>
      <FileField.Trigger>Browse</FileField.Trigger>
      <FileField.Clear>Clear</FileField.Clear>
      <FileField.HiddenInput />
      <FileField.ItemList />
    </FileField.Root>
  ),

  form: () => (
    <Form>
      <Field.Root name="name">
        <Field.Label>Name</Field.Label>
        <Field.Control defaultValue="Bob" />
      </Field.Root>
      <Button type="submit">Submit</Button>
    </Form>
  ),

  input: () => <Input name="txt" defaultValue="hello" />,

  listbox: () => (
    <Listbox.Root defaultValue="apple">
      <Listbox.Label>Fruit</Listbox.Label>
      <Listbox.List>
        <Listbox.Group>
          <Listbox.GroupLabel>Favorites</Listbox.GroupLabel>
          <Listbox.Item value="apple">
            <Listbox.ItemIndicator>✓</Listbox.ItemIndicator>
            Apple
          </Listbox.Item>
          <Listbox.Item value="banana">
            <Listbox.ItemIndicator>✓</Listbox.ItemIndicator>
            Banana
          </Listbox.Item>
        </Listbox.Group>
      </Listbox.List>
    </Listbox.Root>
  ),

  menu: () => (
    <Menu.Root defaultOpen>
      <Menu.Trigger>Menu</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            <Menu.Item>Action</Menu.Item>
            <Menu.CheckboxItem defaultChecked>
              <Menu.CheckboxItemIndicator>✓</Menu.CheckboxItemIndicator>
              Check
            </Menu.CheckboxItem>
            <Menu.RadioGroup defaultValue="1">
              <Menu.RadioItem value="1">
                <Menu.RadioItemIndicator>•</Menu.RadioItemIndicator>
                One
              </Menu.RadioItem>
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  ),

  menubar: () => (
    <Menubar>
      <Menu.Root>
        <Menu.Trigger>File</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>New</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <Menu.Root>
        <Menu.Trigger>Edit</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>Undo</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </Menubar>
  ),

  meter: () => (
    <Meter.Root value={40} min={0} max={100} locale="en-US">
      <Meter.Label>Storage</Meter.Label>
      <Meter.Value />
      <Meter.Track>
        <Meter.Indicator />
      </Meter.Track>
    </Meter.Root>
  ),

  'navigation-menu': () => (
    <NavigationMenu.Root defaultValue="docs">
      <NavigationMenu.List>
        <NavigationMenu.Item value="docs">
          <NavigationMenu.Trigger>Docs</NavigationMenu.Trigger>
          <NavigationMenu.Content>
            <NavigationMenu.Link href="/docs">Guide</NavigationMenu.Link>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
      </NavigationMenu.List>
      <NavigationMenu.Portal>
        <NavigationMenu.Positioner>
          <NavigationMenu.Popup>
            <NavigationMenu.Viewport />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  ),

  'number-field': () => (
    <NumberField.Root defaultValue={10} min={0} max={10} locale="en-US">
      <NumberField.Group>
        <NumberField.Decrement>-</NumberField.Decrement>
        <NumberField.Input />
        <NumberField.Increment>+</NumberField.Increment>
      </NumberField.Group>
    </NumberField.Root>
  ),

  'otp-field': () => (
    <OTPField.Root length={4} defaultValue="1234">
      <OTPField.Input />
      <OTPField.Input />
      <OTPField.Input />
      <OTPField.Input />
    </OTPField.Root>
  ),

  pagination: () => (
    <Pagination.Root pageCount={5} defaultPage={2}>
      <Pagination.Previous>Prev</Pagination.Previous>
      <Pagination.List>
        <Pagination.Items>
          {(item) => {
            if (typeof item !== 'number') {
              return <Pagination.Ellipsis />
            }
            return <Pagination.Item page={item}>{item}</Pagination.Item>
          }}
        </Pagination.Items>
      </Pagination.List>
      <Pagination.Next>Next</Pagination.Next>
    </Pagination.Root>
  ),

  'password-field': () => (
    <PasswordField.Root>
      <PasswordField.Group>
        <PasswordField.Input defaultValue="secret" aria-label="Password" />
        <PasswordField.Toggle>
          <PasswordField.ToggleIndicator />
        </PasswordField.Toggle>
      </PasswordField.Group>
    </PasswordField.Root>
  ),

  popover: () => (
    <Popover.Root defaultOpen>
      <Popover.Trigger>Info</Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner>
          <Popover.Popup>
            <Popover.Title>Popover Title</Popover.Title>
            <Popover.Description>Popover Description</Popover.Description>
            <Popover.Close>Close</Popover.Close>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  ),

  'preview-card': () => (
    <PreviewCard.Root defaultOpen>
      <PreviewCard.Trigger href="#card">Link</PreviewCard.Trigger>
      <PreviewCard.Portal>
        <PreviewCard.Positioner>
          <PreviewCard.Popup>Preview body</PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  ),

  progress: () => (
    <Progress.Root value={60} min={0} max={100} locale="en-US">
      <Progress.Label>Loading</Progress.Label>
      <Progress.Value />
      <Progress.Track>
        <Progress.Indicator />
      </Progress.Track>
    </Progress.Root>
  ),

  radio: () => (
    <RadioGroup defaultValue="a">
      <Radio.Root value="a">
        <Radio.Indicator>•</Radio.Indicator>
      </Radio.Root>
    </RadioGroup>
  ),

  'radio-group': () => (
    <RadioGroup defaultValue="a" name="choice">
      <Radio.Root value="a">
        <Radio.Indicator>•</Radio.Indicator>
      </Radio.Root>
      <Radio.Root value="b">
        <Radio.Indicator>•</Radio.Indicator>
      </Radio.Root>
    </RadioGroup>
  ),

  rating: () => (
    <Rating.Root defaultValue={3} count={5}>
      <Rating.Label>Score</Rating.Label>
      <Rating.Control>
        <For each={[1, 2, 3, 4, 5]}>
          {(index) => (
            <Rating.Item index={index}>
              <Rating.ItemIndicator>★</Rating.ItemIndicator>
            </Rating.Item>
          )}
        </For>
      </Rating.Control>
      <Rating.Value />
    </Rating.Root>
  ),

  resizable: () => (
    <Resizable.Root>
      <Resizable.Panel>Left</Resizable.Panel>
      <Resizable.Handle />
      <Resizable.Panel>Right</Resizable.Panel>
    </Resizable.Root>
  ),

  'scroll-area': () => (
    <CSPProvider nonce="sa-nonce">
      <DirectionProvider direction="rtl">
        <ScrollArea.Root>
          <ScrollArea.Viewport>
            <ScrollArea.Content>Scrollable</ScrollArea.Content>
          </ScrollArea.Viewport>
          <ScrollArea.Scrollbar orientation="vertical">
            <ScrollArea.Thumb />
          </ScrollArea.Scrollbar>
          <ScrollArea.Corner />
        </ScrollArea.Root>
      </DirectionProvider>
    </CSPProvider>
  ),

  'segmented-control': () => (
    <SegmentedControl.Root defaultValue="a">
      <SegmentedControl.Indicator />
      <SegmentedControl.Item value="a">A</SegmentedControl.Item>
      <SegmentedControl.Item value="b">B</SegmentedControl.Item>
    </SegmentedControl.Root>
  ),

  select: () => (
    <Select.Root items={[...SELECT_ITEMS]} defaultValue="a">
      <Select.Label>Letter</Select.Label>
      <Select.Trigger>
        <Select.Value placeholder="Choose" />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner>
          <Select.Popup>
            <Select.Item value="a">
              <Select.ItemText>Alpha</Select.ItemText>
            </Select.Item>
            <Select.Item value="b">
              <Select.ItemText>Beta</Select.ItemText>
            </Select.Item>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  ),

  separator: () => <Separator orientation="horizontal" />,

  slider: () => (
    <div>
      <Slider.Root name="single" defaultValue={30} min={0} max={100} locale="en-US">
        <Slider.Control>
          <Slider.Track>
            <Slider.Indicator />
            <Slider.Thumb aria-label="Single" />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <Slider.Root name="range" defaultValue={[20, 80]} min={0} max={100} locale="en-US">
        <Slider.Control>
          <Slider.Track>
            <Slider.Indicator />
            <Slider.Thumb index={0} aria-label="Start" />
            <Slider.Thumb index={1} aria-label="End" />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
    </div>
  ),

  stepper: () => (
    <Stepper.Root defaultValue={1}>
      <Stepper.List>
        <Stepper.Item value={0}>
          <Stepper.Trigger>
            <Stepper.Indicator>1</Stepper.Indicator>
            <Stepper.Title>Step 1</Stepper.Title>
          </Stepper.Trigger>
        </Stepper.Item>
        <Stepper.Item value={1}>
          <Stepper.Trigger>
            <Stepper.Indicator>2</Stepper.Indicator>
            <Stepper.Title>Step 2</Stepper.Title>
          </Stepper.Trigger>
        </Stepper.Item>
      </Stepper.List>
      <Stepper.Content value={1}>Step 2 content</Stepper.Content>
    </Stepper.Root>
  ),

  switch: () => (
    <Switch.Root defaultChecked name="enabled">
      <Switch.Thumb />
    </Switch.Root>
  ),

  tabs: () => (
    <Tabs.Root defaultValue="t1">
      <Tabs.List>
        <Tabs.Tab value="t1">Tab 1</Tabs.Tab>
        <Tabs.Tab value="t2">Tab 2</Tabs.Tab>
        <Tabs.Indicator />
      </Tabs.List>
      <Tabs.Panel value="t1">Panel 1</Tabs.Panel>
      <Tabs.Panel value="t2">Panel 2</Tabs.Panel>
    </Tabs.Root>
  ),

  textarea: () => <Textarea name="bio" defaultValue="bio text" />,

  toast: () => {
    const manager = Toast.createToastManager()
    return (
      <Toast.Provider toastManager={manager}>
        <Toast.Viewport>
          <For each={Toast.useToastManager().toasts}>
            {(toast) => (
              <Toast.Root toast={toast}>
                <Toast.Title />
              </Toast.Root>
            )}
          </For>
        </Toast.Viewport>
      </Toast.Provider>
    )
  },

  toggle: () => <Toggle defaultPressed>Bold</Toggle>,

  'toggle-group': () => (
    <ToggleGroup defaultValue={['a']}>
      <Toggle value="a">A</Toggle>
      <Toggle value="b">B</Toggle>
    </ToggleGroup>
  ),

  toolbar: () => (
    <Toolbar.Root>
      <Toolbar.Button>Cut</Toolbar.Button>
      <Toolbar.Separator />
      <Toolbar.Link href="#help">Help</Toolbar.Link>
    </Toolbar.Root>
  ),

  tooltip: () => (
    <Tooltip.Provider>
      <Tooltip.Root defaultOpen>
        <Tooltip.Trigger>Hover</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup>Hint</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  ),

  tree: () => <Tree.Root items={TREE_ITEMS} defaultExpandedValue={['src']} defaultValue="index" />,
}
