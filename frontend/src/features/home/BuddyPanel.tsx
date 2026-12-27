import { useRef, useState } from 'react'
import { Header } from '../../components/ui'
import { buddyMessageSet } from './buddyMessages'
import type { BuddyContext } from './buddyMessages'
import styles from './home.module.css'
import type { BuddyFood } from '../../types/domain'
import { BuddyFeeding } from './BuddyFeeding'

const sprites = {
  neutral: 'chick.svg',
  cheer: 'chick-cheer.svg',
  rest: 'chick-rest.svg',
  focus: 'chick-focus.svg',
}

function Conversation({ title, words, tone, animations, events, foods, foodError, refreshFood }: {
  title: string
  words: readonly string[]
  tone: keyof typeof sprites
  animations: boolean
  events: boolean
  foods: BuddyFood[]
  foodError?: string
  refreshFood: () => void
}) {
  const [turn, setTurn] = useState(0)
  const [eating, setEating] = useState(false)
  const spriteRef = useRef<HTMLImageElement>(null)
  return (
    <section aria-label="相棒">
      <div className={styles.buddyBackground} data-buddy-background aria-hidden="true">
        <img key={turn} ref={spriteRef} className={styles.buddySprite + (eating ? ' ' + styles.buddyChomp : animations && turn > 0 ? ' ' + styles.buddyMotion : '')}
          data-buddy-tone={tone} data-buddy-eating={eating} width={216} height={216}
          src={'/characters/buddy/' + (eating ? 'chick-eat.svg' : sprites[tone])} alt="" />
      </div>
      <div className={styles.buddyForeground}>
        <Header title={title} />
        {events && <BuddyFeeding foods={foods} loadError={foodError} refresh={refreshFood}
          animations={animations} spriteRef={spriteRef} onEatingChange={setEating} />}
        <div className={styles.buddyText}>
          <p aria-live="polite">{words[turn % words.length]}</p>
          <button type="button" className={styles.buddySpeak} aria-label="相棒のメッセージを変更"
            onClick={() => setTurn(value => value + 1)}>話しかける</button>
        </div>
      </div>
    </section>
  )
}

export function BuddyPanel({ title, context, interviewNear, foods, foodError, refreshFood }: {
  title: string, context?: BuddyContext, interviewNear: boolean,
  foods: BuddyFood[], foodError?: string, refreshFood: () => void
}) {
  const { words, tone } = buddyMessageSet(context, interviewNear)
  return <Conversation key={words[0]} title={title} words={words} tone={tone}
    animations={!!context?.eventsEnabled && !!context.animationsEnabled} events={!!context?.eventsEnabled}
    foods={foods} foodError={foodError} refreshFood={refreshFood} />
}
