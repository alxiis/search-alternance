/** Un texte importé qui commence par « = », « @ », « + » ou « - » serait exécuté comme une formule par Excel. */
function neutralize(v: string): string {
  return /^\s*[=+\-@]/.test(v) && !/^\s*[+-]?[\d\s().-]+$/.test(v) ? `'${v}` : v
}

export function toCsv(rows: string[][]): string {
  const escape = (raw: string) => {
    const v = neutralize(raw)
    return /[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
  }
  // Séparateur ";" et BOM : ouverture directe correcte dans Excel en français.
  return '﻿' + rows.map((r) => r.map(escape).join(';')).join('\r\n')
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
