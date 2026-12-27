export type FeedingPhase = 'idle' | 'ready' | 'suck' | 'chew' | 'chew-open' | 'swallow' | 'celebrate'

export const SUCTION_MS = 650
export const FEEDING_DURATION_MS = 2220

// 口の位置は動かさずに吸い込み、その後は表情と体の動きを切り替える。
export const FEEDING_TIMELINE = [
  { at: SUCTION_MS, phase: 'chew' },
  { at: 850, phase: 'chew-open' },
  { at: 1050, phase: 'chew' },
  { at: 1250, phase: 'swallow' },
  { at: 1500, phase: 'celebrate' },
] as const

export const feedingSprites: Record<Exclude<FeedingPhase, 'idle'>, string> = {
  ready: 'chick-eat.svg',
  suck: 'chick-eat.svg',
  chew: 'chick-chew.svg',
  'chew-open': 'chick-chew-open.svg',
  swallow: 'chick-swallow.svg',
  celebrate: 'chick-cheer.svg',
}
