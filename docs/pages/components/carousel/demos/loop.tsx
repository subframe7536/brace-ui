import { Carousel } from 'brace-ui/carousel'
import { Switch } from 'brace-ui/switch'
import { createSignal, For } from 'solid-js'

export function CarouselLoopDemo() {
  const [loop, setLoop] = createSignal(true)
  return (
    <div class="w-full max-w-md space-y-3">
      <label class="inline-flex cursor-pointer items-center gap-2 text-sm">
        <Switch.Root
          checked={loop()}
          onCheckedChange={(value) => setLoop(value)}
          class="flex h-5 w-9 shrink-0 border border-neutral-950 bg-white p-0.5 transition-colors duration-150 ease-[ease] dark:border-white dark:bg-neutral-950 data-[checked]:bg-neutral-950 dark:data-[checked]:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
        >
          <Switch.Thumb class="size-3.5 bg-neutral-950 transition-[translate,background-color] duration-150 ease-[ease] data-[checked]:translate-x-4 data-[checked]:bg-white dark:bg-white dark:data-[checked]:bg-neutral-950" />
        </Switch.Root>
        Loop
      </label>
      <Carousel.Root aria-label="Looping slides" loop={loop()} class="space-y-3">
        <Carousel.Viewport class="cursor-grab border [scrollbar-width:none] data-[dragging]:cursor-grabbing">
          <Carousel.Track>
            <For each={['First', 'Second', 'Third', 'Last']}>
              {(name) => (
                <Carousel.Item class="grid h-40 w-full place-items-center text-lg font-medium select-none">
                  {name} slide
                </Carousel.Item>
              )}
            </For>
          </Carousel.Track>
        </Carousel.Viewport>
        <div class="flex justify-between text-sm">
          <Carousel.Previous class="border px-3 py-1 disabled:opacity-40">
            Previous
          </Carousel.Previous>
          <Carousel.Next class="border px-3 py-1 disabled:opacity-40">Next</Carousel.Next>
        </div>
      </Carousel.Root>
    </div>
  )
}
