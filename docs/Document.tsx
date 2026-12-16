import { HydrationScript } from '@solidjs/web'
import type { JSX } from '@solidjs/web'

import { withBase } from './src/base'

const THEME_INIT = `(function(){try{var s=localStorage.getItem('brace-ui-theme');var t=s==='dark'||s==='light'?s:(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.classList.toggle('dark',t==='dark');document.documentElement.style.colorScheme=t;if(/mac|iphone|ipad|ipod/i.test(navigator.platform||navigator.userAgent||'')){document.documentElement.dataset.platform='mac'}}catch(e){}})()`

const OG_IMAGE_URL = 'https://brace-ui.subf.dev/og-image.png'
const OG_IMAGE_ALT = 'brace-ui — Unstyled UI components for SolidJS 2.0'

export default function Document(props: { children?: JSX.Element }): JSX.Element {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <link rel="icon" href={withBase('/favicon.svg')} type="image/svg+xml" />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="brace-ui" />
        <meta property="og:image" content={OG_IMAGE_URL} />
        <meta property="og:image:secure_url" content={OG_IMAGE_URL} />
        <meta property="og:image:type" content="image/png" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content={OG_IMAGE_ALT} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:domain" content="brace-ui.subf.dev" />
        <meta name="twitter:image" content={OG_IMAGE_URL} />
        <meta name="twitter:image:alt" content={OG_IMAGE_ALT} />
        <script>{THEME_INIT}</script>
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  )
}
