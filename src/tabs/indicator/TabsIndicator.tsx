/* oxlint-disable subf/solid-no-innerhtml -- inlines the static, trusted pre-hydration script */
import type { JSX } from '@solidjs/web'
import { Show, createEffect, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { getLayoutOffset } from '../../internals/composite'
import { useCSPContext } from '../../internals/csp-context'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTabsListContext } from '../list/TabsListContext'
import type { TabsRootOrientation, TabsRootState } from '../root/TabsRoot'
import { useTabsRootContext } from '../root/TabsRootContext'
import type { TabsTabPosition, TabsTabSize } from '../tab/TabsTab'

import * as TabsIndicatorCssVars from './TabsIndicatorCssVars'

// `offsetLeft`/`offsetTop` are rounded to whole pixels and the error can compound
// across the offset parent chain.
const MAX_LAYOUT_ROUNDING_ERROR = 2

// The literal `${...}` sequences belong to the minified script's own template strings.
const PREHYDRATION_SCRIPT =
  // oxlint-disable-next-line no-template-curly-in-string
  '!function(){const t=document.currentScript.previousElementSibling;if(!t)return;const e=t.closest(\'[role="tablist"]\');if(!e)return;const n=e.querySelector("[data-active]");if(!n)return;const o=getComputedStyle(n);if("none"!==o.transform||"none"!==o.translate||"none"!==o.rotate||"none"!==o.scale)return;function r(t){let e=0,n=0,o=t;for(;null!=o;){e+=o.offsetLeft,n+=o.offsetTop;const t=o.offsetParent;null!=t&&(e+=t.clientLeft,n+=t.clientTop),o=t}return{left:e,top:n}}function i(){const{width:o,height:i}=function(t){const e=getComputedStyle(t);let n=parseFloat(e.width)||0,o=parseFloat(e.height)||0;return(Math.round(n)!==t.offsetWidth||Math.round(o)!==t.offsetHeight)&&(n=t.offsetWidth,o=t.offsetHeight),{width:n,height:o}}(n),l=function(t,e){const n=r(t),o=r(e);let i=n.left-o.left-e.clientLeft,l=n.top-o.top-e.clientTop,s=t.parentElement;for(;null!=s&&s!==e;)i-=s.scrollLeft,l-=s.scrollTop,s=s.parentElement;return{left:i,top:l}}(n,e),s=Math.min(l.left,e.scrollWidth-o),f=Math.min(l.top,e.scrollHeight-i),c=e.scrollWidth-s-o,u=e.scrollHeight-f-i;function h(e,n){t.style.setProperty(`--active-tab-${e}`,`${n}px`)}return h("left",s),h("right",c),h("top",f),h("bottom",u),h("width",o),h("height",i),o>0&&i>0&&(t.removeAttribute("hidden"),!0)}if(i()||"undefined"==typeof ResizeObserver)return;let l,s;function f(){s.disconnect(),clearTimeout(l)}s=new ResizeObserver(()=>{t.isConnected&&t.hasAttribute("hidden")&&n.hasAttribute("data-active")?i()&&f():f()}),s.observe(n),l=setTimeout(f,1e4)}();'

export interface TabsIndicatorState extends TabsRootState {
  /**
   * The active tab position.
   */
  activeTabPosition: TabsTabPosition | null
  /**
   * The active tab size.
   */
  activeTabSize: TabsTabSize | null
  /**
   * The component orientation.
   */
  orientation: TabsRootOrientation
}

export interface TabsIndicatorProps extends BaseUIComponentProps<'span', TabsIndicatorState> {
  /**
   * Whether to render itself before hydration completes.
   * This minimizes the time that the indicator isn't visible after server-side rendering.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

function getCssDimensions(element: HTMLElement): { width: number; height: number } {
  const win = element.ownerDocument.defaultView ?? window
  const css = win.getComputedStyle(element)
  let width = Number.parseFloat(css.width) || 0
  let height = Number.parseFloat(css.height) || 0

  const offsetWidth = element.offsetWidth
  const offsetHeight = element.offsetHeight

  if (Math.round(width) !== offsetWidth || Math.round(height) !== offsetHeight) {
    width = offsetWidth
    height = offsetHeight
  }

  return { width, height }
}

function resolveTranslateLength(value: string | undefined, referenceSize: number): number {
  if (!value) {
    return 0
  }
  const numeric = Number.parseFloat(value)
  if (!Number.isFinite(numeric)) {
    return 0
  }
  return value.endsWith('%') ? (numeric / 100) * referenceSize : numeric
}

function parseTransformTranslation(transform: string): { x: number; y: number } {
  if (!transform || transform === 'none') {
    return { x: 0, y: 0 }
  }

  const matrix3dMatch = /^matrix3d\((.+)\)$/.exec(transform)
  if (matrix3dMatch?.[1]) {
    const values = matrix3dMatch[1].split(',').map((v) => Number.parseFloat(v.trim()))
    const x = values[12] ?? 0
    const y = values[13] ?? 0
    return {
      x: Number.isFinite(x) ? x : 0,
      y: Number.isFinite(y) ? y : 0,
    }
  }

  const matrixMatch = /^matrix\((.+)\)$/.exec(transform)
  if (matrixMatch?.[1]) {
    const values = matrixMatch[1].split(',').map((v) => Number.parseFloat(v.trim()))
    const x = values[4] ?? 0
    const y = values[5] ?? 0
    return {
      x: Number.isFinite(x) ? x : 0,
      y: Number.isFinite(y) ? y : 0,
    }
  }

  return { x: 0, y: 0 }
}

function getActiveTabTranslation(element: HTMLElement): { x: number; y: number } {
  const win = element.ownerDocument.defaultView ?? window
  const computedStyle = win.getComputedStyle(element)
  const { x, y } = parseTransformTranslation(computedStyle.transform)
  let translateX = x
  let translateY = y

  const translate = computedStyle.translate
  if (translate && translate !== 'none') {
    const parts = translate.split(' ')
    translateX += resolveTranslateLength(parts[0], element.offsetWidth)
    translateY += resolveTranslateLength(parts[1], element.offsetHeight)
  }

  return { x: translateX, y: translateY }
}

function positionsEqual(a: TabsTabPosition | null, b: TabsTabPosition | null): boolean {
  if (a === b) {
    return true
  }
  if (!a || !b) {
    return false
  }
  return a.left === b.left && a.right === b.right && a.top === b.top && a.bottom === b.bottom
}

function sizesEqual(a: TabsTabSize | null, b: TabsTabSize | null): boolean {
  if (a === b) {
    return true
  }
  if (!a || !b) {
    return false
  }
  return a.width === b.width && a.height === b.height
}

/**
 * A visual indicator that can be styled to match the position of the currently active tab.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export function TabsIndicator(props: TabsIndicatorProps): JSX.Element {
  const root = useTabsRootContext()
  const list = useTabsListContext()
  const csp = useCSPContext()

  const [activeTabPosition, setActiveTabPosition] = createSignal<TabsTabPosition | null>(null, {
    equals: positionsEqual,
  })
  const [activeTabSize, setActiveTabSize] = createSignal<TabsTabSize | null>(null, {
    equals: sizesEqual,
  })

  const measure = (): void => {
    const currentValue = untrack(root.value)
    const tabsListElement = untrack(list.tabsListElement)

    if (
      currentValue === undefined ||
      currentValue === null ||
      tabsListElement === undefined ||
      tabsListElement === null
    ) {
      setActiveTabPosition(null)
      setActiveTabSize(null)
      return
    }

    const activeTab = untrack(() => root.getTabElementBySelectedValue(currentValue))
    if (activeTab === undefined || activeTab === null) {
      setActiveTabPosition(null)
      setActiveTabSize(null)
      return
    }

    const { width: computedWidth, height: computedHeight } = getCssDimensions(activeTab)
    const { width: tabListWidth, height: tabListHeight } = getCssDimensions(tabsListElement)
    const tabRect = activeTab.getBoundingClientRect()
    const tabsListRect = tabsListElement.getBoundingClientRect()
    const scaleX = tabListWidth > 0 ? tabsListRect.width / tabListWidth : 1
    const scaleY = tabListHeight > 0 ? tabsListRect.height / tabListHeight : 1

    const layoutOffset = getLayoutOffset(activeTab, tabsListElement)
    let left = layoutOffset.left
    let top = layoutOffset.top

    const rectLeft =
      (tabRect.left - tabsListRect.left) / scaleX +
      tabsListElement.scrollLeft -
      tabsListElement.clientLeft
    const rectTop =
      (tabRect.top - tabsListRect.top) / scaleY +
      tabsListElement.scrollTop -
      tabsListElement.clientTop

    const tabTranslation = getActiveTabTranslation(activeTab)
    if (
      Math.abs(rectLeft - tabTranslation.x - left) <= MAX_LAYOUT_ROUNDING_ERROR &&
      Math.abs(rectTop - tabTranslation.y - top) <= MAX_LAYOUT_ROUNDING_ERROR
    ) {
      left = rectLeft
      top = rectTop
    }

    const width = computedWidth
    const height = computedHeight
    const right = tabsListElement.scrollWidth - left - width
    const bottom = tabsListElement.scrollHeight - top - height

    setActiveTabPosition({ left, right, top, bottom })
    setActiveTabSize({ width, height })
  }

  createEffect(
    () => ({
      value: root.value(),
      tabs: root.tabs(),
      listEl: list.tabsListElement(),
      orientation: root.orientation(),
    }),
    () => {
      untrack(measure)
    },
  )

  onCleanup(list.registerIndicatorUpdateListener(() => untrack(measure)))

  const displayIndicator = (): boolean => {
    const pos = activeTabPosition()
    const size = activeTabSize()
    return (
      pos !== undefined &&
      pos !== null &&
      size !== undefined &&
      size !== null &&
      size.width > 0 &&
      size.height > 0
    )
  }

  const indicatorVarsStyle = (): JSX.CSSProperties | undefined => {
    const pos = activeTabPosition()
    const size = activeTabSize()
    if (!pos || !size) {
      return undefined
    }
    return {
      [TabsIndicatorCssVars.activeTabLeft]: `${pos.left}px`,
      [TabsIndicatorCssVars.activeTabRight]: `${pos.right}px`,
      [TabsIndicatorCssVars.activeTabTop]: `${pos.top}px`,
      [TabsIndicatorCssVars.activeTabBottom]: `${pos.bottom}px`,
      [TabsIndicatorCssVars.activeTabWidth]: `${size.width}px`,
      [TabsIndicatorCssVars.activeTabHeight]: `${size.height}px`,
    }
  }

  const state: TabsIndicatorState = {
    get orientation() {
      return root.orientation()
    },
    get tabActivationDirection() {
      return root.tabActivationDirection()
    },
    get activeTabPosition() {
      return activeTabPosition()
    },
    get activeTabSize() {
      return activeTabSize()
    },
  }

  const baseStyle = (): JSX.CSSProperties | undefined => indicatorVarsStyle()

  const rest = omit(props, 'renderBeforeHydration', 'ref')

  return (
    <Show when={root.value() !== undefined && root.value() !== null}>
      <Render
        defaultTag="span"
        state={state}
        role="presentation"
        hidden={!displayIndicator()}
        data-orientation={root.orientation()}
        data-activation-direction={root.tabActivationDirection()}
        {...rest}
        ref={props.ref}
        baseStyle={baseStyle()}
      />
      <Show when={Boolean(props.renderBeforeHydration)}>
        <script nonce={csp.nonce()} innerHTML={PREHYDRATION_SCRIPT} />
      </Show>
    </Show>
  )
}

export namespace TabsIndicator {
  export type State = TabsIndicatorState
  export type Props = TabsIndicatorProps
}
