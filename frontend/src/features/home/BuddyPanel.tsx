import { useState } from 'react'
import { Card } from '../../components/ui'
import { buddyMessageSet } from './buddyMessages'
import type { BuddyContext } from './buddyMessages'
import styles from './home.module.css'

const sprites = {
  neutral: 'chick.svg',
  cheer: 'chick-cheer.svg',
  rest: 'chick-rest.svg',
  focus: 'chick-focus.svg',
}

function Conversation({ words, tone, animations }: {
  words: readonly string[]
  tone: keyof typeof sprites
  animations: boolean
}) {
  const [turn, setTurn] = useState(0)
  return <div className={styles.buddy}>
    <img key={turn} className={styles.buddySprite + (animations && turn > 0 ? ' ' + styles.buddyMotion : '')}
      data-buddy-tone={tone} width={216} height={216} src={'/characters/buddy/' + sprites[tone]} alt="" />
    <div className={styles.buddyText}>
      <p aria-live="polite">{words[turn % words.length]}</p>
      <button type="button" className={styles.buddySpeak} aria-label="相棒のメッセージを変更"
        onClick={() => setTurn(value => value + 1)}>話しかける</button>
    </div>
  </div>
}

export function BuddyPanel({ context, interviewNear }: { context?: BuddyContext, interviewNear: boolean }) {
  const { words, tone } = buddyMessageSet(context, interviewNear)
  return <Card>
    <Conversation key={words[0]} words={words} tone={tone} animations={!!context?.eventsEnabled && !!context.animationsEnabled} />
  </Card>
}
