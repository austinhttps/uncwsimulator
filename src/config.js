// config.js: shared runtime configuration for Chancellor's Walk.
// Disable remote realtime calls on 127.0.0.1 headless test runs unless ?live=1 is passed.
const isLocalTest = typeof location !== 'undefined'
  && location.hostname === '127.0.0.1'
  && !new URLSearchParams(location.search).has('live');

export const API_BASE = isLocalTest ? '' : 'https://uncw-realtime.austinmirando.workers.dev';
