import { defineConfig } from 'vitest/config'

// Tests run in a US time zone on purpose: most visitors are in the Americas, where UTC/local
// date mix-ups show up as off-by-one days.
export default defineConfig({
  test: {
    env: { TZ: 'America/New_York' },
  },
})
