import { App as CapApp } from '@capacitor/app'
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { CalendarDays, Ellipsis, House, Package, Users, Wallet } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { HashRouter, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'
import LockScreen from './components/LockScreen'
import Onboarding from './components/Onboarding'
import TxSheetHost from './components/TxSheet'
import { ConfirmHost, Toasts } from './components/ui'
import { popBackHandler } from './lib/back'
import { todayISO } from './lib/date'
import { saveSnapshot } from './lib/snapshots'
import { flushSave, getData, setPrefs, startupRecovery, useData, useSaveFailed } from './lib/store'
import { toast } from './lib/toast'
import { cx } from './lib/util'
import Home from './pages/Home'
import Finance from './pages/Finance'
import TxDetail from './pages/TxDetail'

const Reports = lazy(() => import('./pages/Reports'))
const Inventory = lazy(() => import('./pages/Inventory'))
const ItemDetail = lazy(() => import('./pages/ItemDetail'))
const Activities = lazy(() => import('./pages/Activities'))
const ActivityDetail = lazy(() => import('./pages/ActivityDetail'))
const People = lazy(() => import('./pages/People'))
const PersonDetail = lazy(() => import('./pages/PersonDetail'))
const More = lazy(() => import('./pages/More'))
const Donations = lazy(() => import('./pages/Donations'))
const MaintenancePage = lazy(() => import('./pages/Maintenance'))
const MaintenanceDetail = lazy(() => import('./pages/MaintenanceDetail'))
const Notes = lazy(() => import('./pages/Notes'))
const NoteEditor = lazy(() => import('./pages/NoteEditor'))
const Settings = lazy(() => import('./pages/Settings'))
const Backup = lazy(() => import('./pages/Backup'))
const ActivityLog = lazy(() => import('./pages/ActivityLog'))
const About = lazy(() => import('./pages/About'))

const TABS = [
  { to: '/', label: 'Beranda', icon: House, end: true },
  { to: '/keuangan', label: 'Keuangan', icon: Wallet, end: false },
  { to: '/inventaris', label: 'Inventaris', icon: Package, end: false },
  { to: '/kegiatan', label: 'Kegiatan', icon: CalendarDays, end: false },
  { to: '/pengurus', label: 'Pengurus', icon: Users, end: false },
  { to: '/lainnya', label: 'Lainnya', icon: Ellipsis, end: false },
]
const ROOTS = new Set(TABS.map((t) => t.to))
const MORE_PATHS = ['/donatur', '/pemeliharaan', '/catatan', '/pengaturan', '/cadangan', '/aktivitas', '/tentang']

function useTheme() {
  const { prefs } = useData()
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = prefs.theme === 'dark' || (prefs.theme === 'system' && mq.matches)
      document.documentElement.classList.toggle('dark', dark)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b1410' : '#f7f4ec')
      if (Capacitor.isNativePlatform()) SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [prefs.theme])
}

function useAndroidBack() {
  const nav = useNavigate()
  const loc = useLocation()
  const path = useRef(loc.pathname)
  useEffect(() => {
    path.current = loc.pathname
  }, [loc.pathname])
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const sub = CapApp.addListener('backButton', () => {
      if (popBackHandler()) return
      const p = path.current
      if (p === '/') {
        flushSave()
        CapApp.exitApp()
      } else if (ROOTS.has(p)) nav('/', { replace: true })
      else if (window.history.length > 1) nav(-1)
      else nav('/', { replace: true })
    })
    return () => {
      sub.then((s) => s.remove())
    }
  }, [nav])
}

/** PIN lock at start and when returning after `lockAfterSec` in the background. */
function useLock() {
  const { prefs } = useData()
  const [locked, setLocked] = useState(() => !!getData().prefs.pin)
  const hiddenAt = useRef(0)
  useEffect(() => {
    const onHide = () => {
      flushSave()
      hiddenAt.current = Date.now()
    }
    const onShow = () => {
      const pin = getData().prefs.pin
      if (pin && hiddenAt.current && Date.now() - hiddenAt.current >= getData().prefs.lockAfterSec * 1000) setLocked(true)
      hiddenAt.current = 0
    }
    const vis = () => (document.visibilityState === 'hidden' ? onHide() : onShow())
    document.addEventListener('visibilitychange', vis)
    let subs: Promise<{ remove: () => void }>[] = []
    if (Capacitor.isNativePlatform()) subs = [CapApp.addListener('pause', onHide), CapApp.addListener('resume', onShow)]
    return () => {
      document.removeEventListener('visibilitychange', vis)
      subs.forEach((s) => s.then((x) => x.remove()))
    }
  }, [])
  return { locked: locked && !!prefs.pin, unlock: () => setLocked(false) }
}

/** One automatic restore point per day, kept in IndexedDB. */
function useDailySnapshot() {
  useEffect(() => {
    const t = setTimeout(() => {
      const d = getData()
      const today = todayISO()
      const empty = !d.transactions.length && !d.inventory.length && !d.people.length && !d.activities.length && !d.notes.length
      if (d.prefs.lastAutoSnapshot === today || empty) return
      saveSnapshot(d, 'auto').then(() => setPrefs({ lastAutoSnapshot: today }), () => {})
    }, 2500)
    return () => clearTimeout(t)
  }, [])
}

function BottomNav() {
  const loc = useLocation()
  const inMore = MORE_PATHS.some((p) => loc.pathname.startsWith(p))
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur" aria-label="Navigasi utama">
      <div className="mx-auto flex max-w-3xl">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cx('flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[10.5px] font-medium', isActive || (to === '/lainnya' && inMore) ? 'text-accent-strong dark:text-accent' : 'text-muted')
            }
          >
            {({ isActive }) => {
              const on = isActive || (to === '/lainnya' && inMore)
              return (
                <>
                  <span className={cx('flex h-7 w-12 items-center justify-center rounded-full transition', on && 'bg-accent-soft')}>
                    <Icon size={20} strokeWidth={on ? 2.4 : 2} />
                  </span>
                  <span className="max-w-full truncate px-0.5">{label}</span>
                </>
              )
            }}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

function Shell() {
  useTheme()
  useAndroidBack()
  useDailySnapshot()
  const data = useData()
  const saveFailed = useSaveFailed()
  const lock = useLock()
  const loc = useLocation()
  useEffect(() => {
    if (startupRecovery === 'backup') toast('Data tersimpan sempat rusak. Salinan terakhir yang baik sudah dipulihkan.', 'error')
    if (startupRecovery === 'reset') toast('Data tersimpan tidak bisa dibaca. Coba pulihkan dari Lainnya › Cadangan & pemulihan.', 'error')
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])
  return (
    <div className="px-safe min-h-full">
      {saveFailed && (
        <div className="pt-safe fixed inset-x-0 top-0 z-40 bg-danger px-4 py-2 text-center text-sm text-white">
          Gagal menyimpan: penyimpanan perangkat penuh. Buat cadangan dari menu Lainnya.
        </div>
      )}
      <Suspense fallback={<div className="p-8 text-center text-muted">Memuat…</div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/keuangan" element={<Finance />} />
          <Route path="/keuangan/t/:id" element={<TxDetail />} />
          <Route path="/keuangan/laporan" element={<Reports />} />
          <Route path="/inventaris" element={<Inventory />} />
          <Route path="/inventaris/:id" element={<ItemDetail />} />
          <Route path="/kegiatan" element={<Activities />} />
          <Route path="/kegiatan/:id" element={<ActivityDetail />} />
          <Route path="/pengurus" element={<People />} />
          <Route path="/pengurus/:id" element={<PersonDetail />} />
          <Route path="/lainnya" element={<More />} />
          <Route path="/donatur" element={<Donations />} />
          <Route path="/pemeliharaan" element={<MaintenancePage />} />
          <Route path="/pemeliharaan/:id" element={<MaintenanceDetail />} />
          <Route path="/catatan" element={<Notes />} />
          <Route path="/catatan/:id" element={<NoteEditor />} />
          <Route path="/pengaturan" element={<Settings />} />
          <Route path="/cadangan" element={<Backup />} />
          <Route path="/aktivitas" element={<ActivityLog />} />
          <Route path="/tentang" element={<About />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <BottomNav />
      <TxSheetHost />
      <ConfirmHost />
      <Toasts />
      {!data.prefs.onboarded && <Onboarding />}
      {lock.locked && data.prefs.pin && <LockScreen lock={data.prefs.pin} onUnlock={lock.unlock} />}
    </div>
  )
}

export default function App() {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  )
}
