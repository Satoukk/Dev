import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent, RefObject } from 'react'
import { Character } from '../../components/ui'
import { api, ApiError } from '../../lib/api'
import type { BuddyFood } from '../../types/domain'
import styles from './buddyFeeding.module.css'

interface Point { x: number, y: number }
interface Drag {
  food: BuddyFood
  pointerId: number
  start: Point
  point: Point
  moved: boolean
  mouth?: Point
  ready: boolean
}
interface Flight { food: BuddyFood, start: Point, mouth: Point }

interface Props {
  foods: BuddyFood[]
  loadError?: string
  refresh: () => void
  animations: boolean
  spriteRef: RefObject<HTMLImageElement | null>
  onEatingChange: (eating: boolean) => void
}

function middle(rect: DOMRect): Point {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

function mouthOf(rect: DOMRect): Point {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height * 11 / 24 }
}

function overBuddy(point: Point, rect: DOMRect | undefined) {
  if (!rect) return false
  return point.x >= rect.left + rect.width * .18 && point.x <= rect.right - rect.width * .18
    && point.y >= rect.top + rect.height * .09 && point.y <= rect.bottom - rect.height * .04
}

export function BuddyFeeding({ foods, loadError, refresh, animations, spriteRef, onEatingChange }: Props) {
  const activeDrag = useRef<Drag | null>(null)
  const ignoreClick = useRef(false)
  const inFlight = useRef(false)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [busy, setBusy] = useState(false)
  const [flight, setFlight] = useState<Flight | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!flight) return
    const timer = window.setTimeout(() => {
      setFlight(null)
      setBusy(false)
      inFlight.current = false
      onEatingChange(false)
    }, 800)
    return () => window.clearTimeout(timer)
  }, [flight, onEatingChange])

  async function feed(food: BuddyFood, start: Point) {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError('')
    setMessage('')
    try {
      // DBに反映できた時だけキャラクターを消化済みにする。
      await api<void>('/records/buddy-food/' + encodeURIComponent(food.applicationId) + '/eat', 'POST')
      const rect = spriteRef.current?.getBoundingClientRect()
      if (rect && animations && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        onEatingChange(true)
        setFlight({ food, start, mouth: mouthOf(rect) })
      } else {
        setBusy(false)
        inFlight.current = false
      }
      setMessage(food.companyName + 'のキャラクターを食べたよ！お疲れさま。')
      refresh()
    } catch (err) {
      setBusy(false)
      inFlight.current = false
      if (err instanceof ApiError && [404, 409].includes(err.status)) {
        setError('イベントが更新されました。最新の状態を読み込みます。')
        refresh()
      } else {
        setError(err instanceof Error ? err.message : '食べさせる操作に失敗しました。もう一度お試しください。')
      }
    }
  }

  function startDrag(event: PointerEvent<HTMLButtonElement>, food: BuddyFood) {
    if (inFlight.current || activeDrag.current || event.button !== 0) return
    ignoreClick.current = false
    const point = { x: event.clientX, y: event.clientY }
    activeDrag.current = { food, pointerId: event.pointerId, start: point, point, moved: false, ready: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const current = activeDrag.current
    if (!current || event.pointerId !== current.pointerId) return
    const point = { x: event.clientX, y: event.clientY }
    const moved = current.moved || Math.hypot(point.x - current.start.x, point.y - current.start.y) >= 8
    const rect = spriteRef.current?.getBoundingClientRect()
    const next = { ...current, point, moved, mouth: rect ? mouthOf(rect) : undefined, ready: overBuddy(point, rect) }
    activeDrag.current = next
    if (moved) setDrag(next)
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>, cancelled = false) {
    const current = activeDrag.current
    if (!current || event.pointerId !== current.pointerId) return
    activeDrag.current = null
    setDrag(null)
    if (current.moved || cancelled) ignoreClick.current = true
    if (cancelled || !current.moved) return
    const point = { x: event.clientX, y: event.clientY }
    if (overBuddy(point, spriteRef.current?.getBoundingClientRect())) {
      void feed(current.food, point)
    }
  }

  const mouth = drag?.mouth ?? null
  const ready = drag?.ready ?? false
  const flightStyle = flight ? {
    left: flight.start.x, top: flight.start.y,
    '--feed-dx': (flight.mouth.x - flight.start.x) + 'px',
    '--feed-dy': (flight.mouth.y - flight.start.y) + 'px',
  } as CSSProperties : undefined

  if (!foods.length && !flight && !busy && !message && !error && !loadError) return null

  return (
    <div className={styles.stage} aria-label="不合格キャラクターの食事イベント">
      {foods.length > 0 && <>
        <div className={styles.instructions}>
          <strong>相棒に食べさせよう！</strong>
          <span>企業キャラクターを相棒へドラッグ＆ドロップ（タップでもOK）</span>
          {foods.length > 4 && <span>残り {foods.length} 件・4件ずつ表示</span>}
        </div>
        <div className={styles.foodGrid}>
          {foods.slice(0, 4).map(food => (
            <button key={food.applicationId} type="button" className={styles.food}
              data-buddy-food={food.applicationId}
              data-dragging={drag?.food.applicationId === food.applicationId}
              aria-label={food.companyName + '（' + food.applicationLabel + '）を食べさせる'}
              title={food.companyName + ' / ' + food.applicationLabel}
              disabled={busy}
              onPointerDown={event => startDrag(event, food)}
              onPointerMove={moveDrag}
              onPointerUp={event => endDrag(event)}
              onPointerCancel={event => endDrag(event, true)}
              onLostPointerCapture={event => endDrag(event, true)}
              onClick={event => {
                if (event.detail !== 0 && ignoreClick.current) { ignoreClick.current = false; return }
                void feed(food, middle(event.currentTarget.getBoundingClientRect()))
              }}>
              <Character id={food.characterId} size={52} />
              <span>{food.companyName}</span>
            </button>
          ))}
        </div>
      </>}
      {drag && <div className={styles.dragGhost} aria-hidden="true" style={{ left: drag.point.x, top: drag.point.y }}>
        <Character id={drag.food.characterId} size={64} />
      </div>}
      {mouth && <div className={styles.dropTarget} data-ready={ready} aria-hidden="true"
        style={{ left: mouth.x, top: mouth.y }}>ここにドロップ</div>}
      {flight && <div className={styles.flight} data-buddy-flight aria-hidden="true" style={flightStyle}>
        <Character id={flight.food.characterId} size={64} />
      </div>}
      {busy && !flight && <p className={styles.notice} role="status">保存中…</p>}
      {message && <p className={styles.notice} role="status">{message}</p>}
      {(error || loadError) && <div className={styles.notice} role="alert">
        {error || loadError} {loadError && <button type="button" onClick={refresh}>再試行</button>}
      </div>}
    </div>
  )
}
