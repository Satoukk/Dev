import { api } from '../../lib/api'
import type { EmotionEvent, Settings } from '../../types/domain'
import { emotionPresentation } from './emotionPresentation'

// 保存済みの結果だけを受け取り、最新の設定を確認する。
// 設定取得が失敗しても保存自体は成功しているので、演出だけを省略する。
export async function loadEmotion(event: EmotionEvent | null | undefined) {
  if (!event) return null
  try {
    return emotionPresentation(event, await api<Settings>('/settings'))
  } catch {
    return null
  }
}
