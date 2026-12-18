// PIN lock shown at start and after the app was in the background for a while.
import { Delete, Lock } from 'lucide-react'
import { useEffect, useState } from 'react'
import { checkPin } from '../lib/pin'
import type { PinLock } from '../lib/types'
import { cx } from '../lib/util'

export default function LockScreen({ lock, onUnlock }: { lock: PinLock; onUnlock: () => void }) {
  const [pin, setPin] = useState('')
  const [wrong, setWrong] = useState(0)
  const [checking, setChecking] = useState(false)
  const [waitUntil, setWaitUntil] = useState(0)
  const [, tick] = useState(0)
  const waiting = waitUntil > Date.now()

  useEffect(() => {
    if (!waiting) return
    const t = setInterval(() => tick((n) => n + 1), 500)
    return () => clearInterval(t)
  }, [waiting])

  const tryPin = async (p: string) => {
    setChecking(true)
    const ok = await checkPin(p, lock).catch(() => false)
    setChecking(false)
    if (ok) return onUnlock()
    const n = wrong + 1
    setWrong(n)
    setPin('')
    if (n % 5 === 0) setWaitUntil(Date.now() + 30_000) // slow down guessing
  }

  const press = (d: string) => {
    if (checking || waiting) return
    const p = (pin + d).slice(0, 6)
    setPin(p)
    if (p.length >= 4 && p.length === lockLen(lock, p)) void tryPin(p)
  }

  return (
    <div className="pt-safe pb-safe fixed inset-0 z-[80] flex flex-col items-center bg-bg px-6" role="dialog" aria-modal="true" aria-label="Kunci aplikasi">
      <div className="mt-[12vh] flex flex-col items-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <Lock size={30} />
        </span>
        <h1 className="mt-4 text-xl font-bold">Masukkan PIN</h1>
        <p className="mt-1 h-5 text-sm text-muted">
          {waiting ? `Terlalu banyak percobaan. Tunggu ${Math.ceil((waitUntil - Date.now()) / 1000)} detik.` : wrong ? 'PIN salah, coba lagi.' : 'Aplikasi ini dilindungi PIN.'}
        </p>
        <div className="mt-6 flex gap-3" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className={cx('h-3.5 w-3.5 rounded-full border-2 border-accent', i < pin.length && 'bg-accent', i >= 4 && i >= pin.length && 'opacity-30')} />
          ))}
        </div>
      </div>
      <div className="mt-auto mb-10 grid w-full max-w-xs grid-cols-3 gap-3">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <Key key={d} onClick={() => press(d)}>
            {d}
          </Key>
        ))}
        <Key onClick={() => pin.length >= 4 && void tryPin(pin)} label="OK">
          <span className="text-base font-semibold">OK</span>
        </Key>
        <Key onClick={() => press('0')}>0</Key>
        <Key onClick={() => setPin((p) => p.slice(0, -1))} label="Hapus angka">
          <Delete size={22} />
        </Key>
      </div>
    </div>
  )
}

/** Submits automatically once the PIN's length is reached (6 digits when the length is unknown). */
function lockLen(lock: PinLock, p: string) {
  return lock.length || (p.length === 6 ? 6 : -1)
}

function Key({ children, onClick, label }: { children: React.ReactNode; onClick: () => void; label?: string }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="flex h-16 items-center justify-center rounded-2xl bg-surface text-2xl font-medium shadow-sm active:scale-95 active:bg-surface-2">
      {children}
    </button>
  )
}
