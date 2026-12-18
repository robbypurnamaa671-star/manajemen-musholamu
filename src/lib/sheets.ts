// Opens the transaction form sheet from anywhere in the app.
import { useSyncExternalStore } from 'react'
import type { DonationKind, TxType } from './types'

export interface TxSheetState {
  type: TxType
  editId?: string
  /** Start in donation mode (income with donor details). */
  donation?: DonationKind
  preset?: { amount?: number; category?: string; description?: string; party?: string; maintenanceId?: string; activityId?: string; date?: string }
  /** Bumped on every open so the form resets. */
  key: number
}

let current: TxSheetState | null = null
let n = 0
const ls = new Set<() => void>()
const emit = () => ls.forEach((l) => l())

export function openTx(o: Omit<TxSheetState, 'key'>) {
  current = { ...o, key: ++n }
  emit()
}

export function closeTx() {
  current = null
  emit()
}

export function useTxSheet() {
  return useSyncExternalStore(
    (l) => {
      ls.add(l)
      return () => ls.delete(l)
    },
    () => current,
  )
}
