import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { FEEDING_DURATION_MS, FEEDING_TIMELINE, SUCTION_MS, feedingSprites } from '../frontend/src/features/home/buddyFeedingAnimation.ts'

test('feeding finishes each phase in order with matching sprite files', () => {
  assert.deepEqual(FEEDING_TIMELINE.map(step => step.phase), ['chew', 'chew-open', 'chew', 'swallow', 'celebrate'])
  assert.equal(FEEDING_TIMELINE[0].at, SUCTION_MS)
  assert.ok(FEEDING_DURATION_MS > FEEDING_TIMELINE.at(-1).at)
  for (let i = 1; i < FEEDING_TIMELINE.length; i++) {
    assert.ok(FEEDING_TIMELINE[i].at > FEEDING_TIMELINE[i - 1].at)
  }
  for (const filename of Object.values(feedingSprites)) {
    assert.ok(existsSync(new URL('../frontend/public/characters/buddy/' + filename, import.meta.url)), filename)
  }
})
