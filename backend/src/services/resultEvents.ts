// イベントの判定は画面の古い表示ではなく、DB更新前の状態に基づく。
// 訂正、再保存、終了済み応募の選考更新ではイベントを発生させない。
export type EmotionEvent = 'passed' | 'offered' | 'rejected'

export function applicationEmotion(previous: string, next: string | null, correction: unknown): EmotionEvent | null {
  if (correction || previous !== 'in_progress') return null
  return next === 'offered' || next === 'rejected' ? next : null
}

export function stepEmotion(applicationStatus: string, previous: string, next: string | null, correction: unknown): EmotionEvent | null {
  if (correction || applicationStatus !== 'in_progress' || previous !== 'pending') return null
  if (next === 'passed') return 'passed'
  if (next === 'failed') return 'rejected'
  return null
}
