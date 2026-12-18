/** App mark: a mushola dome and crescent on a deep-green tile with a gold accent. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden>
      <rect width="96" height="96" rx="24" fill="#0f3d24" />
      <rect x="3" y="3" width="90" height="90" rx="21" fill="none" stroke="#d4af37" strokeOpacity="0.55" strokeWidth="2" />
      <path d="M48 20c-1.6 3.2-4 4.6-4 7.8a4 4 0 0 0 8 0c0-3.2-2.4-4.6-4-7.8z" fill="#d4af37" />
      <path d="M26 56c0-13 10-21 22-24 12 3 22 11 22 24z" fill="#f7f4ec" />
      <rect x="22" y="56" width="52" height="20" rx="3" fill="#f7f4ec" />
      <path d="M43 76V66a5 5 0 0 1 10 0v10z" fill="#166534" />
      <rect x="28" y="62" width="7" height="8" rx="3.5" fill="#166534" />
      <rect x="61" y="62" width="7" height="8" rx="3.5" fill="#166534" />
    </svg>
  )
}
