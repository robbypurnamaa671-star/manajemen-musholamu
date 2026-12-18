// End-to-end smoke test in a phone-sized Chrome window.
// Usage: npm run build && npx vite preview --port 4173 & node scripts/smoke-test.mjs [url] [screenshotDir]
import { chromium } from 'playwright-core'
import fs from 'node:fs'

const URL = process.argv[2] ?? 'http://localhost:4173/'
const SHOTS = process.argv[3] ?? ''
const KEY = 'musholamu:data'
const results = []
const errors = []
const ok = (name, cond, extra = '') => {
  results.push({ name, pass: !!cond })
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`)
}

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] })
const ctx = await browser.newContext({ viewport: { width: 393, height: 851 }, deviceScaleFactor: 2.75, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'id-ID', colorScheme: 'light' })
const page = await ctx.newPage()
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('pageerror', (e) => errors.push(e.message))

const shot = async (name) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  // let toasts disappear so they don't cover the screenshot
  await page.waitForFunction(() => ![...document.querySelectorAll('.anim-pop')].some((e) => e.closest('.pointer-events-none')), null, { timeout: 6000 }).catch(() => {})
  if (!(await page.getByRole('dialog').count())) await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(350)
  await page.screenshot({ path: `${SHOTS}/${name}.png` })
}
const data = async () => {
  await page.waitForTimeout(300)
  return page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY)
}
// Route screens are lazy-loaded and React keeps the old screen up until the chunk
// arrives, so wait for in-flight requests to settle after each navigation.
let inflight = 0
page.on('request', () => inflight++)
page.on('requestfinished', () => inflight--)
page.on('requestfailed', () => inflight--)
const settle = async () => {
  for (let quiet = 0; quiet < 3; ) {
    await page.waitForTimeout(100)
    quiet = inflight <= 0 ? quiet + 1 : 0
  }
  await page.waitForTimeout(150)
}
const go = async (hash) => {
  await page.goto(URL + '#' + hash)
  await page.waitForLoadState('networkidle')
  await settle()
}
const btn = (name) => page.getByRole('button', { name, exact: true }).first()
const dialog = () => page.getByRole('dialog').last()
const text = (t) => page.getByText(t, { exact: false }).filter({ visible: true }).first()
const balance = (d) => d.transactions.reduce((s, t) => s + (t.type === 'in' ? t.amount : -t.amount), 0)
const amountField = () => dialog().locator('input[inputmode=numeric]').first()
const confirmYes = async (label) => page.getByRole('alertdialog').getByRole('button', { name: label, exact: true }).click()

async function addTx({ type, amount, category, description, party }) {
  if (type === 'out') await dialog().getByRole('tab', { name: /Pengeluaran/ }).click()
  await amountField().fill(String(amount))
  if (category) await dialog().getByRole('button', { name: category, exact: true }).click()
  if (party) await dialog().getByPlaceholder(type === 'in' ? /Kotak amal/ : /PLN/).fill(party)
  if (description) await dialog().getByPlaceholder(/Mis\. (Infak Jumat pekan|Token listrik)/).fill(description)
}

// ---------- first run ----------
await go('/')
await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('musholamu') })
await page.reload()
await page.waitForLoadState('networkidle')
ok('welcome screen on first run', await text('Berjalan tanpa internet').isVisible())
await shot('01-welcome')
await btn('Mulai').click()
await page.getByPlaceholder('Mis. Mushola Al-Ikhlas').fill('Mushola Al-Ikhlas')
await page.getByPlaceholder('Mis. Sleman').fill('Sleman')
await page.getByRole('dialog').locator('input[inputmode=numeric]').fill('1000000')
await shot('02-profile')
await btn('Simpan dan mulai').click()
let d = await data()
ok('profile saved', d.profile.name === 'Mushola Al-Ikhlas' && d.profile.city === 'Sleman' && d.prefs.onboarded)
ok('opening balance recorded as saldo awal', d.transactions.length === 1 && d.transactions[0].category === 'saldo-awal' && d.transactions[0].amount === 1_000_000)
ok('dashboard shows balance', await text('Rp1.000.000').isVisible())

// ---------- income & expense ----------
await btn('Catat pemasukan').click()
await addTx({ type: 'in', amount: '250.000', category: 'Infak Jumat', description: 'Infak Jumat pekan ke-3', party: 'Kotak Jumat' })
await shot('04-add-income')
await btn('Simpan').click()
d = await data()
ok('income saved as integer', d.transactions.length === 2 && d.transactions.some((t) => t.amount === 250_000 && t.category === 'infak-jumat' && t.party === 'Kotak Jumat'))

await btn('Catat pengeluaran').click()
await addTx({ type: 'out', amount: 175000, category: 'Listrik', description: 'Token listrik Desember', party: 'PLN' })
await btn('Simpan').click()
d = await data()
ok('expense saved', d.transactions.some((t) => t.type === 'out' && t.amount === 175_000 && t.category === 'listrik'))
ok('balance = income - expense', balance(d) === 1_075_000)
ok('dashboard balance updates', await text('Rp1.075.000').isVisible())
ok('month income shown', await text('Rp1.250.000').isVisible())

// zero / empty rejected
await btn('Catat pemasukan').click()
await btn('Simpan').click()
ok('empty amount rejected', await page.getByRole('alert').isVisible())
await amountField().fill('0')
await btn('Simpan').click()
ok('zero amount rejected', (await data()).transactions.length === 3)

// duplicate guard
await addTx({ type: 'in', amount: 250000, category: 'Infak Jumat', description: 'Infak Jumat pekan ke-3', party: 'Kotak Jumat' })
await btn('Simpan').click()
ok('duplicate warning shown', await text('Transaksi serupa sudah ada').isVisible())
await page.getByRole('alertdialog').getByRole('button', { name: 'Batal' }).click()
await page.getByRole('button', { name: 'Tutup' }).first().click()
ok('duplicate not saved when cancelled', (await data()).transactions.length === 3)
await shot('03-home')

// ---------- donation ----------
await go('/donatur')
await btn('Catat donasi').click()
await amountField().fill('500000')
await dialog().getByRole('button', { name: 'Wakaf', exact: true }).click()
await dialog().getByRole('switch', { name: /anonim/ }).click()
await dialog().getByPlaceholder('Mis. Bapak Ahmad').fill('Pak Ahmad')
await shot('09-donation-form')
await btn('Simpan').click()
d = await data()
const don = d.transactions.find((t) => t.donation)
ok('named donation saved to cash', don && don.amount === 500_000 && don.category === 'wakaf' && don.donation.donorName === 'Pak Ahmad' && !don.donation.anonymous)
await page.getByRole('button', { name: 'Donasi' }).click()
await amountField().fill('20000')
await btn('Simpan').click()
d = await data()
ok('anonymous donation stores no name', d.transactions.filter((t) => t.donation).some((t) => t.amount === 20_000 && t.donation.anonymous && t.donation.donorName === ''))
await shot('10-donations')

// ---------- edit / delete ----------
await go('/keuangan')
await page.getByRole('button', { name: /Token listrik Desember/ }).click()
await btn('Ubah').click()
await amountField().fill('75000')
await btn('Simpan perubahan').click()
d = await data()
ok('edit changes balance', balance(d) === 1_000_000 + 250_000 - 75_000 + 520_000 && d.transactions.length === 5)
await btn('Hapus').click()
await confirmYes('Hapus')
d = await data()
ok('delete removes transaction and updates balance', d.transactions.length === 4 && balance(d) === 1_770_000)
await page.getByRole('button', { name: 'Batal', exact: true }).click()
d = await data()
ok('undo restores deleted transaction', d.transactions.length === 5 && balance(d) === 1_695_000)
await go('/keuangan')
await page.getByPlaceholder(/Cari keterangan/).fill('ahmad')
await page.waitForTimeout(200)
ok('search finds donor', (await page.getByRole('button', { name: /Wakaf/ }).count()) >= 1 && !(await text('Token listrik').isVisible()))
await page.getByPlaceholder(/Cari keterangan/).fill('')
await shot('05-finance')
await page.getByRole('tab', { name: 'Pengeluaran' }).click()
ok('type filter works', await text('Token listrik').isVisible() && !(await text('Infak Jumat pekan').isVisible()))
await page.getByRole('tab', { name: 'Semua' }).click()

// CSV of the list
let [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Ekspor CSV' }).click()])
let csv = fs.readFileSync(await dl.path(), 'utf8')
ok('transactions CSV exported', csv.startsWith('\uFEFFTanggal;Jenis;Kategori') && csv.trim().split('\n').length === 6)

// ---------- reports ----------
await go('/keuangan/laporan')
const rtext = await page.locator('main').innerText()
ok('monthly report closing balance', rtext.includes('Saldo akhir\nRp1.695.000') && rtext.includes('Saldo awal\nRp0'), rtext.slice(0, 300).replace(/\n/g, ' / '))
await shot('06-report')
;[dl] = await Promise.all([page.waitForEvent('download'), btn('PDF').click()])
const pdf = fs.readFileSync(await dl.path())
ok('PDF exported', pdf.subarray(0, 8).toString() === '%PDF-1.4' && pdf.toString('latin1').includes('Laporan Keuangan Bulanan'), `${pdf.length} bytes`)
if (SHOTS) fs.writeFileSync(`${SHOTS}/../contoh-laporan.pdf`, pdf)
;[dl] = await Promise.all([page.waitForEvent('download'), btn('CSV').click()])
csv = fs.readFileSync(await dl.path(), 'utf8')
ok('report CSV exported', csv.includes('Saldo akhir;1695000'))
await page.getByRole('button', { name: 'Harian' }).click()
ok('daily report renders', await text('Saldo awal').isVisible())
await page.getByRole('button', { name: 'Tahunan' }).click()
await page.locator('select').selectOption('listrik')
ok('category report lists one category', await text('Pengeluaran kategori ini').isVisible() && await text('Token listrik').isVisible())

// ---------- inventory ----------
await go('/inventaris')
await btn('Tambah barang pertama').click()
await dialog().getByRole('button', { name: 'Karpet sajadah', exact: true }).click()
await dialog().locator('input[inputmode=numeric]').fill('4')
await dialog().getByPlaceholder('Mis. Lemari belakang').fill('Ruang utama')
await shot('12-inventory-form')
await btn('Simpan').click()
await page.getByRole('button', { name: 'Barang' }).click()
await dialog().getByRole('button', { name: 'Sound system', exact: true }).click()
await dialog().getByRole('button', { name: 'Rusak ringan', exact: true }).click()
await btn('Simpan').click()
d = await data()
ok('inventory items added', d.inventory.length === 2 && d.inventory.some((i) => i.name === 'Karpet sajadah' && i.qty === 4))
await shot('11-inventory')
await page.getByRole('button', { name: /Karpet sajadah/ }).click()
await page.getByRole('button', { name: 'Tambah jumlah' }).click()
await page.getByRole('button', { name: 'Perlu perawatan', exact: true }).click()
await btn('Perawatan').click()
await dialog().locator('textarea').fill('Karpet dicuci jasa laundry')
await btn('Simpan').click()
d = await data()
const karpet = d.inventory.find((i) => i.name === 'Karpet sajadah')
ok('quantity and condition change', karpet.qty === 5 && karpet.condition === 'perawatan')
ok('history and care notes logged', d.inventoryLogs.filter((l) => l.itemId === karpet.id).length >= 4 && d.inventoryLogs.some((l) => l.kind === 'perawatan'))
await shot('13-inventory-detail')
await go('/inventaris')
await page.getByRole('button', { name: /Rusak ringan$/ }).first().click()
ok('condition filter', await text('Sound system').isVisible() && !(await text('Karpet sajadah').isVisible()))
await page.getByRole('button', { name: /Sound system/ }).click()
await btn('Hapus').click()
await confirmYes('Hapus')
ok('inventory delete', (await data()).inventory.length === 1)

// ---------- people ----------
await go('/pengurus')
for (const [name, role] of [['H. Ahmad Fauzi', 'Ketua takmir'], ['Ibu Siti Aminah', 'Bendahara'], ['Ustadz Hasan', 'Imam']]) {
  const add = (await btn('Tambah pengurus').count()) ? btn('Tambah pengurus') : page.getByRole('button', { name: 'Pengurus', exact: true }).last()
  await add.click()
  await dialog().getByPlaceholder('Mis. H. Ahmad Fauzi').fill(name)
  await dialog().getByRole('button', { name: role, exact: true }).click()
  await btn('Simpan').click()
}
d = await data()
ok('people added without optional fields', d.people.length === 3 && d.people.every((p) => p.phone === ''))
await page.getByPlaceholder(/Cari nama/).fill('siti')
ok('people search', (await page.getByRole('button', { name: /Siti Aminah/ }).count()) === 1 && (await page.getByRole('button', { name: /Ustadz Hasan/ }).count()) === 0)
await page.getByPlaceholder(/Cari nama/).fill('')
await shot('16-people')

// ---------- duty schedule ----------
await go('/kegiatan?tab=jadwal')
await btn('Buat jadwal').click()
await dialog().locator('select').selectOption({ label: 'Ustadz Hasan' })
await dialog().getByRole('button', { name: 'Maghrib', exact: true }).click()
await dialog().getByRole('switch', { name: /Ulangi setiap pekan/ }).click()
await shot('15-duty-form')
await btn('Simpan').click()
d = await data()
ok('weekly duty series created', d.duties.length === 4 && new Set(d.duties.map((x) => x.seriesId)).size === 1 && d.duties.every((x) => x.task === 'Sholat Maghrib'))
await page.getByRole('checkbox').first().click()
d = await data()
ok('duty marked done', d.duties.filter((x) => x.done).length === 1)
await shot('14-schedule-week')
await page.getByRole('tab', { name: 'Kalender bulanan' }).click()
ok('month calendar renders', (await page.locator('button[aria-label*="tugas"]').count()) >= 28)
await shot('14b-schedule-month')

// ---------- activities ----------
await go('/kegiatan')
await btn('Buat kegiatan').click()
await dialog().getByRole('button', { name: 'Kajian malam Jumat', exact: true }).click()
const nextWeek = await page.evaluate(() => { const x = new Date(); x.setDate(x.getDate() + 6); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` })
await dialog().locator('input[type=date]').fill(nextWeek)
await dialog().locator('input[type=time]').fill('19:30')
await dialog().getByPlaceholder('Nama pengurus').fill('Ustadz Hasan')
await btn('Simpan').click()
d = await data()
ok('activity created', d.activities.length === 1 && d.activities[0].name === 'Kajian malam Jumat' && d.activities[0].time === '19:30')
await shot('07-agenda')
await page.getByRole('button', { name: /Kajian malam Jumat/ }).click()
await btn('+ Catat biaya').click()
await amountField().fill('150000')
await btn('Simpan').click()
d = await data()
ok('activity expense linked', d.transactions.some((t) => t.activityId === d.activities[0].id && t.category === 'kegiatan'))
await btn('Tandai selesai').click()
await dialog().locator('textarea').fill('Dihadiri 35 jamaah')
await btn('Simpan').click()
d = await data()
ok('activity completed', d.activities[0].status === 'selesai' && d.activities[0].result === 'Dihadiri 35 jamaah')
await shot('08-activity-detail')

// ---------- maintenance ----------
await go('/pemeliharaan')
await btn('Buat laporan').click()
await dialog().getByRole('button', { name: 'Keran air / tempat wudhu', exact: true }).click()
await dialog().locator('textarea').first().fill('Keran bocor di sambungan')
await dialog().getByRole('button', { name: 'Tinggi', exact: true }).click()
await btn('Simpan').click()
await page.getByRole('button', { name: /Keran air/ }).click()
await page.getByRole('button', { name: 'Selesai', exact: true }).click()
await btn('+ Catat pengeluaran').click()
await amountField().fill('85000')
await btn('Simpan').click()
d = await data()
ok('maintenance done and cost booked', d.maintenance[0].status === 'selesai' && d.transactions.some((t) => t.maintenanceId === d.maintenance[0].id && t.amount === 85_000 && t.category === 'perbaikan'))
await shot('17-maintenance')

// ---------- notes ----------
await go('/catatan')
await btn('Tulis catatan').click()
await page.getByPlaceholder('Mis. Rapat persiapan Ramadan').fill('Rapat persiapan Ramadan')
await page.locator('textarea').fill('Peserta: 8 pengurus\nKeputusan: buka puasa bersama setiap Sabtu')
await page.getByRole('button', { name: 'Tandai penting' }).click()
await shot('18-note')
await btn('Simpan catatan').click()
d = await data()
ok('note saved as important', d.notes.length === 1 && d.notes[0].important && d.notes[0].body.includes('buka puasa'))
await page.getByPlaceholder(/Cari judul/).fill('puasa')
ok('note search', await text('Rapat persiapan Ramadan').isVisible())

// ---------- dashboard after use ----------
await go('/')
ok('dashboard shows next duty', await text('Ustadz Hasan · Imam').isVisible())
ok('dashboard shows recent activity log', await text('Catatan dibuat').isVisible())
await shot('03-home')

// ---------- persistence ----------
const before = await data()
await page.reload()
await page.waitForLoadState('networkidle')
const after = await data()
ok('data persists after reload', JSON.stringify(before.transactions) === JSON.stringify(after.transactions) && after.notes.length === 1)

// ---------- backup / wipe / restore ----------
await go('/cadangan')
;[dl] = await Promise.all([page.waitForEvent('download'), btn('Buat cadangan').click()])
const backupPath = await dl.path()
const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'))
ok('JSON backup exported', backup.app === 'manajemen-musholamu' && backup.transactions.length === after.transactions.length)
await shot('20-backup')
await btn('Hapus seluruh data').click()
await confirmYes('Lanjut')
await confirmYes('Hapus semuanya')
d = await data()
ok('delete all data', d.transactions.length === 0 && d.people.length === 0)
await page.locator('input[type=file]').setInputFiles(backupPath)
await confirmYes('Pulihkan')
d = await data()
ok('restore from JSON backup', d.transactions.length === after.transactions.length && d.notes.length === 1 && d.profile.name === 'Mushola Al-Ikhlas')
// bad file
fs.writeFileSync('/tmp/bad.json', '{"hello":"world"}')
await page.locator('input[type=file]').setInputFiles('/tmp/bad.json')
ok('invalid backup rejected', await text('tidak berisi data').isVisible())

// corrupt storage recovers from mirror
await page.evaluate((k) => localStorage.setItem(k, '{broken'), KEY)
await page.reload()
await page.waitForLoadState('networkidle')
d = await data()
ok('corrupt storage recovered from mirror', d && d.transactions.length === after.transactions.length)

// ---------- PIN ----------
await go('/pengaturan')
await btn('Aktifkan PIN').click()
await dialog().locator('input[type=password]').nth(0).fill('1234')
await dialog().locator('input[type=password]').nth(1).fill('1234')
await btn('Simpan PIN').click()
await page.waitForTimeout(800)
d = await data()
ok('PIN stored as hash only', d.prefs.pin && d.prefs.pin.hash.length === 64 && !JSON.stringify(d).includes('"1234"'))
await shot('19-settings')
await page.reload()
await page.waitForLoadState('networkidle')
ok('lock screen on start', await text('Masukkan PIN').isVisible())
for (const k of '1111') await page.getByRole('button', { name: k, exact: true }).click()
await page.waitForTimeout(800)
ok('wrong PIN rejected', await text('PIN salah').isVisible())
await shot('21-lock')
for (const k of '1234') await page.getByRole('button', { name: k, exact: true }).click()
await page.waitForTimeout(800)
ok('correct PIN unlocks', !(await text('Masukkan PIN').isVisible()))
await go('/pengaturan')
await btn('Matikan').click()
await confirmYes('Matikan')
ok('PIN can be turned off', !(await data()).prefs.pin)

// ---------- dark mode & widths ----------
await page.getByRole('tab', { name: 'Gelap' }).click()
await go('/')
await shot('22-home-dark')
await go('/keuangan')
await shot('23-finance-dark')
await page.getByRole('tab', { name: 'Terang' }).click().catch(() => {})
await go('/pengaturan')
await page.getByRole('tab', { name: 'Terang' }).click()

for (const w of [320, 412, 768]) {
  await page.setViewportSize({ width: w, height: 800 })
  let overflow = false
  for (const h of ['/', '/keuangan', '/keuangan/laporan', '/inventaris', '/kegiatan?tab=jadwal', '/pengurus', '/lainnya']) {
    await go(h)
    overflow ||= await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  }
  ok(`no horizontal overflow at ${w}px`, !overflow)
}
await page.setViewportSize({ width: 393, height: 851 })
await go('/lainnya')
await shot('24-more')

// every button on main screens has an accessible name
let unnamed = 0
for (const h of ['/', '/keuangan', '/inventaris', '/kegiatan', '/pengurus', '/lainnya', '/cadangan']) {
  await go(h)
  unnamed += await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => !(b.getAttribute('aria-label') || b.textContent?.trim())).length)
}
ok('all buttons have a label', unnamed === 0, `${unnamed} unnamed`)

ok('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '))
await browser.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
