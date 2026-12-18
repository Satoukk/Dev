export const rooms = {
  first_choice: '第一志望',
  second_choice: '第二志望',
  interested: '興味あり',
  applied: '応募済み',
} as const

export const characters = {
  chick: 'ひよこ',
  bear: 'くま',
  rabbit: 'うさぎ',
  penguin: 'ペンギン',
  fox: 'きつね',
  cat: 'ねこ',
  dog: 'いぬ',
  frog: 'かえる',
} as const

export const statuses = {
  in_progress: '選考中',
  offered: '内定',
  rejected: '不採用',
  withdrawn: '辞退',
} as const

export const results = { pending: '結果待ち', passed: '通過', failed: '不合格' } as const
export const applicationTypes = { main: '本選考', internship: 'インターン', other: 'その他' } as const
export const events = { interview: '面接', info_session: '説明会', es_deadline: 'ES締切', other: 'その他' } as const

export const today = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10)
export const shiftDate = (date: string, days: number) => new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10)
