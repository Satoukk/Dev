import { buddySettings, recordedMood, recentBuddyResult } from '../repositories/buddy'
import { today } from '../lib/dates'

export async function loadBuddyContext(db: D1Database, uid: string, day = today()) {
  const settings = await buddySettings(db, uid)
  const eventsEnabled = Boolean(settings.events_enabled)
  const animationsEnabled = eventsEnabled && Boolean(settings.animations_enabled)
  // 感情イベントOFF時は気分や選考結果自体を取得しない。
  if (!eventsEnabled) return { eventsEnabled, animationsEnabled, mood: null, recentResult: null }

  const from = new Date(Date.parse(day) - 2 * 86400000).toISOString().slice(0, 10)
  const [mood, recentResult] = await Promise.all([
    recordedMood(db, uid, day),
    recentBuddyResult(db, uid, from, day),
  ])
  return { eventsEnabled, animationsEnabled, mood, recentResult }
}
