// Sharing and file export that work both in the Android app (Capacitor) and in a browser.
import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

/**
 * Write a file and hand it to the user. Android: a copy goes to Documents/Musholamu (when the
 * device allows it) and the share sheet opens (WhatsApp, Drive, email, printer…). Browser: download.
 */
export async function exportFile(filename: string, contents: string | Uint8Array, mime: string, dialogTitle = 'Bagikan file'): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    const isText = typeof contents === 'string'
    const data = isText ? contents : bytesToBase64(contents)
    const enc = isText ? { encoding: Encoding.UTF8 } : {}
    let savedTo = ''
    try {
      await Filesystem.writeFile({ path: `Musholamu/${filename}`, data, directory: Directory.Documents, recursive: true, ...enc })
      savedTo = `Documents/Musholamu/${filename}`
    } catch { /* some devices block Documents; the share sheet still works */ }
    const cached = await Filesystem.writeFile({ path: filename, data, directory: Directory.Cache, ...enc })
    try {
      await Share.share({ title: filename, url: cached.uri, dialogTitle })
    } catch { /* the user closed the sheet */ }
    return savedTo ? `Tersimpan di ${savedTo}` : 'File siap dibagikan'
  }
  const blob = new Blob([contents as BlobPart], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
  return 'File diunduh'
}

export async function shareText(title: string, text: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({ title, text, dialogTitle: title })
      return 'shared'
    }
    if (navigator.share) {
      await navigator.share({ title, text })
      return 'shared'
    }
  } catch (e) {
    if ((e as Error)?.message?.toLowerCase().includes('cancel')) return 'failed'
  }
  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'failed'
  }
}

export function readFileText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(new Error('File tidak bisa dibaca'))
    r.readAsText(file)
  })
}
