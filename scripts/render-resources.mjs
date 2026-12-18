import { chromium } from 'playwright-core'
const [,, dir] = process.argv
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] })
const p = await b.newPage()
for (const [n, s] of [['icon-only',1024],['icon-background',1024],['icon-foreground',1024],['splash',2732],['splash-dark',2732]]) {
  await p.setViewportSize({ width: s, height: s })
  await p.goto(`file://${dir}/${n}.svg`)
  await p.screenshot({ path: `${dir}/${n}.png`, omitBackground: true })
}
await b.close()
