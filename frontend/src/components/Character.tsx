import { useEffect, useRef } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { characters } from '../lib/constants'
import type { EmotionEvent } from '../types/domain'
import styles from './ui.module.css'

export function Character({ id, size = 48 }: { id: string; size?: number }) {
  const key = id in characters ? id : 'chick'
  return (
    <img width={size} height={size} className={styles.pixel}
      alt={characters[key as keyof typeof characters]} src={'/characters/' + key + '.svg'} />
  )
}

interface OverlayProps {
  message: string
  description?: string
  character: string
  onClose: () => void
  animate?: boolean
  kind: EmotionEvent | 'eat' | 'fly'
}

const animations = {
  fly: { y: [24, -65, 0], rotate: [0, 20, 0] },
  eat: { scale: [1, .3, 1] },
  passed: { y: [0, -18, 0, -8, 0], scale: [1, 1.07, 1, 1.03, 1] },
  offered: { y: [0, -32, 0, -20, 0], rotate: [0, -8, 0, 8, 0], scale: [1, 1.16, 1, 1.1, 1] },
  rejected: { rotate: [0, -3, 3, 0], scale: [1, .98, 1] },
}

export function Overlay({ message, description, character, onClose, animate = true, kind }: OverlayProps) {
  const closeButton = useRef<HTMLButtonElement>(null)
  const reducedMotion = useReducedMotion()
  useEffect(() => {
    const previous = document.activeElement
    closeButton.current?.focus()
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [])

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={message} className={styles.modal} data-kind={kind}
        onClick={event => event.stopPropagation()}
        onKeyDown={event => {
          if (event.key === 'Escape') { event.preventDefault(); onClose() }
          if (event.key === 'Tab') { event.preventDefault(); closeButton.current?.focus() }
        }}>
        <motion.div initial={false}
          animate={animate && !reducedMotion ? animations[kind] : undefined}
          transition={{ duration: kind === 'rejected' ? 1.2 : .8 }}>
          <Character id={character} size={100} />
        </motion.div>
        <h2>{message}</h2>
        {description && <p>{description}</p>}
        <button ref={closeButton} className={styles.primary} type="button" onClick={onClose}>閉じる</button>
      </div>
    </div>
  )
}
