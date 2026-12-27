import { useState } from 'react'
import { Header } from '../../components/ui'
import { buddyMessageSet } from './buddyMessages'
import type { BuddyContext } from './buddyMessages'
import styles from './home.module.css'

const sprites = {
  neutral: 'chick.svg',
  cheer: 'chick-cheer.svg',
  rest: 'chick-rest.svg',
  focus: 'chick-focus.svg',
}

function Conversation({ title, words, tone, animations }: {
  title: string
  words: readonly string[]
  tone: keyof typeof sprites
  animations: boolean
}) {
  const [turn, setTurn] = useState(0)
  return (
    <section aria-label="相棒">
      <div className={styles.buddyBackground} data-buddy-background aria-hidden="true">
        <img key={turn} className={styles.buddySprite + (animations && turn > 0 ? ' ' + styles.buddyMotion : '')}
          data-buddy-tone={tone} width={216} height={216} src={'/characters/buddy/' + sprites[tone]} alt="" />
      </div>
      <div className={styles.buddyForeground}>
        <Header title={title} />
        <div className={styles.buddyText}>
          <p aria-live="polite">{words[turn % words.length]}</p>
          <button type="button" className={styles.buddySpeak} aria-label="相棒のメッセージを変更"
            onClick={() => setTurn(value => value + 1)}>話しかける</button>
        </div>
      </div>
    </section>
  )
}

export function BuddyPanel({ title, context, interviewNear }: { title: string, context?: BuddyContext, interviewNear: boolean }) {
  const { words, tone } = buddyMessageSet(context, interviewNear)
  return <Conversation key={words[0]} title={title} words={words} tone={tone} animations={!!context?.eventsEnabled && !!context.animationsEnabled} />
}
