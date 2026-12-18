import { Carousel } from 'brace-ui/carousel'
import { For } from 'solid-js'

export function CarouselFreeDemo() {
  return (
    <Carousel.Root aria-label="Color swatches" dragFree class="w-full max-w-md">
      <Carousel.Viewport class="cursor-grab [scrollbar-width:none] data-[dragging]:cursor-grabbing">
        <Carousel.Track class="gap-2">
          <For each={['#334155', '#155e75', '#0f766e', '#3f6212', '#854d0e', '#9f1239']}>
            {(color) => (
              <Carousel.Item
                class="flex h-36 w-36 items-end p-3 font-mono text-sm text-white select-none"
                style={{ 'background-color': color }}
              >
                {color}
              </Carousel.Item>
            )}
          </For>
        </Carousel.Track>
      </Carousel.Viewport>
    </Carousel.Root>
  )
}
