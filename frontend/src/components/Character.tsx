import { motion } from 'motion/react'
import { characters } from '../lib/constants'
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
  character: string
  onClose: () => void
  animate?: boolean
  kind?: 'result' | 'eat' | 'fly'
}

const animations = {
  fly: { y: [24, -65, 0], rotate: [0, 20, 0] },
  eat: { scale: [1, .3, 1] },
  result: { scale: [.3, 1.15, 1], y: 0 },
}

export function Overlay({ message, character, onClose, animate = true, kind = 'result' }: OverlayProps) {
  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={message} className={styles.modal}
        onClick={event => event.stopPropagation()}>
        <motion.div initial={animate ? { scale: .3, y: 24 } : false}
          animate={animate ? animations[kind] : undefined} transition={{ duration: 0.7 }}>
          <Character id={character} size={100} />
        </motion.div>
        <h2>{message}</h2>
        <button className={styles.primary} onClick={onClose}>閉じる</button>
      </div>
    </div>
  )
}
