export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number | null | undefined>>): void {
  const esc = (c: string) => `"${c.replace(/"/g, '""')}"`
  const csv = [
    headers.map(esc).join(','),
    ...rows.map(row => row.map(cell => esc(String(cell ?? ''))).join(','))
  ].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
