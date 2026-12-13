import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { homedir } from 'node:os'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { createApi } from './server/api.js'

function attachApi(server) {
  const directory = join(homedir(), '.datepop')
  if (!process.env.DATEPOP_DB) mkdirSync(directory, { recursive: true, mode: 0o700 })
  const api = createApi({ filename: process.env.DATEPOP_DB || join(directory, 'development.sqlite') })
  server.middlewares.use((req, res, next) => {
    if (req.url.startsWith('/api/')) api.handler(req, res)
    else next()
  })
  server.httpServer?.once('close', api.close)
}

export default defineConfig({
  plugins: [
    react(),
    { name: 'datepop-api', configureServer: attachApi, configurePreviewServer: attachApi },
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        importScripts: ['/push.js'],
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallbackDenylist: [/^\/api\//],
      },
      manifest: {
        name: 'Datepop',
        short_name: 'Datepop',
        description: 'Pick a date, plan your day, and save places to try.',
        display: 'standalone',
        theme_color: '#fffaf0',
        background_color: '#fffaf0',
        icons: [192, 512].map(size => ({
          src: 'icon-' + size + '.png',
          sizes: size + 'x' + size,
          type: 'image/png',
        })),
      },
    }),
  ],
})
