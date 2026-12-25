import type { EmotionEvent, Settings } from '../../types/domain'

export interface EmotionPresentation {
  kind: EmotionEvent
  message: string
  description: string
  animate: boolean
}

const presentations = {
  passed: {
    message: '選考通過おめでとう！',
    description: '一歩前進だね。次の選考も自分のペースで進もう。',
  },
  offered: {
    message: '内定おめでとう！',
    description: 'ここまで積み重ねてきた努力を、今日は一緒にお祝いしよう。',
  },
  rejected: {
    message: 'ここまでよくがんばったね。',
    description: '不合格・不採用の結果を記録したよ。少し休んでから、また自分のペースで進もう。',
  },
}

export function emotionPresentation(event: EmotionEvent | null | undefined, settings: Settings | undefined): EmotionPresentation | null {
  if (!event || !settings?.eventsEnabled || !Object.hasOwn(presentations, event)) return null
  return { kind: event, ...presentations[event], animate: settings.animationsEnabled === true }
}
