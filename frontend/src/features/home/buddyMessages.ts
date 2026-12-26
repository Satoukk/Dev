import type { EmotionEvent, Mood } from '../../types/domain'
export interface BuddyContext {
  eventsEnabled: boolean
  animationsEnabled: boolean
  mood: Mood | null
  recentResult: EmotionEvent | null
}

const messages = {
  neutral: {
    tone: 'neutral',
    words: ['今日も、自分のペースで進もう。', '小さな一歩も、ちゃんと前進だよ。', '休むことも大切。ここでひとやすみ。'],
  },
  rest: {
    tone: 'rest',
    words: ['今日は無理をしなくていいよ。休む時間も大切にね。', '何もしない時間があっても大丈夫。', '話したくなったら、いつでもここにいるよ。'],
  },
  offered: {
    tone: 'cheer',
    words: ['内定おめでとう！ここまで、本当におつかれさま。', 'うれしい気持ちも、不安な気持ちも、大切にしてね。', '次のことは、落ち着いてから考えても大丈夫。'],
  },
  passed: {
    tone: 'cheer',
    words: ['選考通過おめでとう！一歩進んだね。', '今日は、頑張った自分をねぎらってね。', '焦らず、次の準備をしていこう。'],
  },
  rejected: {
    tone: 'rest',
    words: ['結果に関わらず、ここまで取り組んだ時間は大切だよ。', 'つらい日は、ひとやすみしてもいいんだよ。', '一つの結果が、あなたの価値を決めるわけじゃないよ。'],
  },
  focus: {
    tone: 'focus',
    words: ['面接が近いね。深呼吸して、いつもの自分で。', '準備はできるところからで大丈夫。', '自分の言葉で伝えられるといいね。'],
  },
  good: {
    tone: 'cheer',
    words: ['いい感じなんだね！その気持ちを大切にしよう。', 'できたことを一つ思い出してみよう。', '今日は自分のペースで楽しんでね。'],
  },
} as const

export function buddyMessageSet(context: BuddyContext | undefined, interviewNear: boolean) {
  if (!context?.eventsEnabled) return messages.neutral
  if (context.mood === 'tired' || context.mood === 'difficult') return messages.rest
  if (context.recentResult) return messages[context.recentResult]
  if (interviewNear) return messages.focus
  if (context.mood === 'good') return messages.good
  return messages.neutral
}
