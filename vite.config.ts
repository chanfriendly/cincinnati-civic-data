import { createLogger, defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The data files live in public/data so that the scripts write one copy and
// anyone can download them. Pages import them on purpose, so Vite's warning
// about that ("Assets in public directory cannot be imported") is left out.
const logger = createLogger()
const warn = logger.warn
logger.warn = (message, options) => {
  if (!message.includes('Assets in public directory cannot be imported')) warn(message, options)
}

export default defineConfig({
  plugins: [react()],
  customLogger: logger,
  server: {
    port: 5173,
  },
})
