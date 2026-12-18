export function monthStart(date: string) {
  return date.slice(0, 7) + '-01'
}

export function moveMonth(date: string, offset: number) {
  const month = new Date(date + 'T00:00:00Z')
  month.setUTCMonth(month.getUTCMonth() + offset)
  return month.toISOString().slice(0, 10)
}
