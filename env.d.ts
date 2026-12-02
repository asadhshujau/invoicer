/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/vanillajs" />

// For tools that read .ts files with plain TypeScript (ESLint's type-aware rules).
// vue-tsc ignores this and uses each component's real types.
declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent
  export default component
}
