import { defineConfig } from 'vite'
import { ViteArtalkPluginKit } from '@artalk/plugin-kit'

export default defineConfig({
  plugins: [
    ViteArtalkPluginKit({
      // 调试页 Artalk.init 参数，按本地后端修改
      artalkInitOptions: {
        pageKey: '/',
        server: 'http://localhost:23366',
        site: 'ArtalkDev',
      },
    }),
  ],
})
