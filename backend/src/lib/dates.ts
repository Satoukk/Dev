const JST_OFFSET_MS = 9 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

export const now = () => new Date().toISOString()
export const today = () => new Date(Date.now() + JST_OFFSET_MS).toISOString().slice(0, 10)

export function days(start: string, end: string) {
  return (Date.parse(end) - Date.parse(start)) / DAY_MS
}
