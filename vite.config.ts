import { defineConfig } from 'vite'
import { ViteArtalkPluginKit } from '@artalk/plugin-kit'

export default defineConfig({
  plugins: [
    ViteArtalkPluginKit({
      // Artalk.init options for the built-in debug page; point them at your
      // local Artalk backend when needed.
      artalkInitOptions: {
        pageKey: '/',
        server: 'http://localhost:23366',
        site: 'ArtalkDev',
      },
    }),
  ],
})
