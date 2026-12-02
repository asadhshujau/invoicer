import { createApp } from 'vue'
import { createPinia } from 'pinia'

// Self-hosted fonts: bundled with the app, so nothing is fetched from a CDN.
import '@fontsource-variable/inter/wght.css'
import '@fontsource-variable/source-serif-4/wght.css'
import './styles/main.css'
import './styles/print.css'

import App from './App.vue'

createApp(App).use(createPinia()).mount('#app')
