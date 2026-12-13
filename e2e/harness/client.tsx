import { render } from '@solidjs/web'

import { App } from './App'

const root = document.getElementById('app')
if (!root) {
  throw new Error('Missing #app root element')
}

render(() => <App />, root)
document.documentElement.dataset.ready = 'true'
