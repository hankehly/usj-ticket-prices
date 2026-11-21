import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import type { Connect, Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// The local copies the page can be served with. Neither is part of the built
// files: once published, the page reads the data.json that sits next to it.
const DATA_FILES = {
  sample: 'sample-data.json',
  real: 'real-data.json',
}

/** Answers the page's request for data.json from a local file. */
function localDataFile(mode: string): Plugin {
  const name = mode === 'real' ? DATA_FILES.real : DATA_FILES.sample
  const path = fileURLToPath(new URL(name, import.meta.url))

  const serve = (middlewares: Connect.Server) => {
    middlewares.use('/data.json', (_request, response) => {
      readFile(path).then(
        (body) => {
          response.setHeader('Content-Type', 'application/json')
          response.setHeader('Cache-Control', 'no-store')
          response.end(body)
        },
        () => {
          response.statusCode = 404
          response.end(`${name} is missing. For the real data file, run: npm run data:download`)
        },
      )
    })
  }

  return {
    name: 'local-data-file',
    configureServer: (server) => serve(server.middlewares),
    configurePreviewServer: (server) => serve(server.middlewares),
  }
}

export default defineConfig(({ mode }) => ({
  // Relative addresses, so the built files work wherever they are served from.
  base: './',
  plugins: [react(), localDataFile(mode)],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
}))
