import type { JSX } from '@solidjs/web'
import { Slider } from 'brace-ui/slider'
import { createSignal } from 'solid-js'

export default function SlidersDemo(): JSX.Element {
  const [opacity, setOpacity] = createSignal(80)
  const [radius, setRadius] = createSignal(8)

  return (
    <div class="flex flex-1 flex-col justify-between p-6">
      <div class="flex flex-col gap-5">
        <div>
          <div class="mb-2 flex items-center justify-between text-xs">
            <span class="text-(--gray-t1)">Surface opacity</span>
            <span class="font-mono text-(--color-foreground)">{opacity()}%</span>
          </div>
          <Slider.Root
            value={opacity()}
            onValueChange={(next) => {
              const value = Array.isArray(next) ? (next[0] ?? 80) : next
              setOpacity(value)
            }}
          >
            <Slider.Control class="flex w-full touch-none items-center py-2 select-none">
              <Slider.Track class="h-1 w-full bg-(--color-border)">
                <Slider.Indicator class="bg-(--color-foreground)" />
                <Slider.Thumb
                  aria-label="Surface opacity"
                  class="size-3.5 border border-(--color-foreground) bg-(--color-content) has-[:focus-visible]:(outline-2 outline-offset-2) has-[:focus-visible]:outline-(--gray-t2)"
                />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </div>

        <div>
          <div class="mb-2 flex items-center justify-between text-xs">
            <span class="text-(--gray-t1)">Border radius</span>
            <span class="font-mono text-(--color-foreground)">{radius()}px</span>
          </div>
          <Slider.Root
            min={0}
            max={24}
            step={1}
            value={radius()}
            onValueChange={(next) => {
              const value = Array.isArray(next) ? (next[0] ?? 8) : next
              setRadius(value)
            }}
          >
            <Slider.Control class="flex w-full touch-none items-center py-2 select-none">
              <Slider.Track class="h-1 w-full bg-(--color-border)">
                <Slider.Indicator class="bg-(--color-foreground)" />
                <Slider.Thumb
                  aria-label="Border radius"
                  class="size-3.5 border border-(--color-foreground) bg-(--color-content) has-[:focus-visible]:(outline-2 outline-offset-2) has-[:focus-visible]:outline-(--gray-t2)"
                />
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        </div>
      </div>

      <div class="mt-5 border border-(--color-border) p-3">
        <div
          class="border-2 border-(--color-foreground) p-4 text-base font-medium leading-6 text-(--color-foreground)"
          style={{
            opacity: opacity() / 100,
            'border-radius': `${radius()}px`,
          }}
        >
          Fine-grained SolidJS 2.0 signal updates only this style attribute.
        </div>
      </div>
    </div>
  )
}
