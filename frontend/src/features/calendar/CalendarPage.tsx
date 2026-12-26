import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Card, Empty, Header, Loading } from '../../components/ui'
import { useResource } from '../../hooks/useResource'
import { api } from '../../lib/api'
import { events, shiftDate, today } from '../../lib/constants'
import type { Schedule } from '../../types/domain'
import { monthStart, moveMonth } from './calendarDates'
import { ScheduleEditor } from './ScheduleEditor'
import styles from './calendar.module.css'

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土']

function MonthGrid({ month, day, end, schedules, onDayChange, onMonthChange }: {
  month: string
  day: string
  end: string
  schedules?: Schedule[]
  onDayChange: (date: string) => void
  onMonthChange: (offset: number) => void
}) {
  const offset = new Date(month + 'T00:00:00Z').getUTCDay()
  const count = Number(end.slice(-2))

  return (
    <Card>
      <div className={styles.header}>
        <button onClick={() => onMonthChange(-1)} aria-label="前月">‹</button>
        <h2>{month.slice(0, 4)}年 {Number(month.slice(5, 7))}月</h2>
        <button onClick={() => onMonthChange(1)} aria-label="翌月">›</button>
      </div>
      <div className={styles.grid}>
        {WEEKDAYS.map(weekday => <span key={weekday}>{weekday}</span>)}
        {Array.from({ length: offset }, (_, index) => <span key={'empty' + index} />)}
        {Array.from({ length: count }, (_, index) => {
          const date = shiftDate(month, index)
          const daySchedules = schedules?.filter(schedule => schedule.scheduledOn === date) ?? []
          const eventCount = daySchedules.length
          return (
            <button
              key={date}
              className={styles.dateCell + (date === day ? ' ' + styles.active : '')}
              aria-label={date + ' ' + eventCount + '件'}
              aria-pressed={date === day}
              onClick={() => onDayChange(date)}
            >
              <span className={styles.dateNumber}>{index + 1}</span>
              <small className={styles.mobileDot}>{eventCount ? '●' : ''}</small>
              <span className={styles.dateEvents} aria-hidden="true">
                {daySchedules.slice(0, 2).map(schedule => (
                  <span key={schedule.id} className={styles.dateEvent} title={schedule.title}>
                    {schedule.startTime ? schedule.startTime + ' ' : ''}{schedule.title}
                  </span>
                ))}
                {eventCount > 2 && <span className={styles.moreEvents}>＋{eventCount - 2}件</span>}
              </span>
            </button>
          )
        })}
      </div>
    </Card>
  )
}

function DayEvents({ schedules, onEdit }: { schedules: Schedule[]; onEdit: (schedule: Schedule) => void }) {
  return (
    <Card>
      {schedules.length ? schedules.map(schedule => (
        <button key={schedule.id} className={styles.event} onClick={() => onEdit(schedule)}>
          <strong>{schedule.title}{schedule.completedAt ? '（完了）' : ''}</strong>
          <small>{events[schedule.eventType]} · {schedule.startTime ?? '終日'}{schedule.endTime ? ' – ' + schedule.endTime : ''}</small> ›
        </button>
      )) : <Empty>予定はありません。</Empty>}
    </Card>
  )
}

export function CalendarPage() {
  const [params, setParams] = useSearchParams()
  const requestedDate = params.get('date')
  const initialDate = requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) && Number.isFinite(Date.parse(requestedDate)) && new Date(requestedDate).toISOString().slice(0, 10) === requestedDate ? requestedDate : today()
  const [day, setDay] = useState(initialDate)
  const [month, setMonth] = useState(monthStart(initialDate))
  const [editor, setEditor] = useState<Schedule | 'new' | null>(null)
  const end = shiftDate(moveMonth(month, 1), -1)
  const schedules = useResource<Schedule[]>('/schedules?from=' + month + '&to=' + end)
  const linkedEditor = schedules.data?.find(schedule => schedule.id === params.get('schedule'))
  const activeEditor = editor ?? linkedEditor ?? null
  function closeEditor() {
    setEditor(null)
    if (params.has('schedule')) { const next = new URLSearchParams(params); next.delete('schedule'); setParams(next, { replace: true }) }
  }

  function changeMonth(offset: number) {
    const nextMonth = moveMonth(month, offset)
    setMonth(nextMonth)
    setDay(nextMonth)
  }

  async function saveSchedule(data: unknown) {
    if (!activeEditor) return
    const saved = await api<Schedule>(
      activeEditor === 'new' ? '/schedules' : '/schedules/' + activeEditor.id,
      activeEditor === 'new' ? 'POST' : 'PATCH',
      data,
    )
    setDay(saved.scheduledOn)
    setMonth(monthStart(saved.scheduledOn))
    closeEditor()
    schedules.refresh()
  }

  async function deleteSchedule() {
    if (!activeEditor || activeEditor === 'new') return
    await api('/schedules/' + activeEditor.id, 'DELETE')
    closeEditor()
    schedules.refresh()
  }

  return (
    <>
      <Header title="カレンダー" />
      <div className={styles.workspace}>
        <div className={styles.monthPanel}>
          <MonthGrid
            month={month}
            day={day}
            end={end}
            schedules={schedules.data}
            onDayChange={setDay}
            onMonthChange={changeMonth}
          />
        </div>
        <section className={styles.dayPanel}>
          <div className={styles.header}>
            <h2>{day} の予定</h2>
            <button onClick={() => setEditor('new')}>＋ 登録</button>
          </div>
          {schedules.data ? (
            <DayEvents schedules={schedules.data.filter(schedule => schedule.scheduledOn === day)} onEdit={setEditor} />
          ) : <Loading error={schedules.error} retry={schedules.refresh} />}
        </section>
      </div>
      {activeEditor && (
        <ScheduleEditor
          key={activeEditor === 'new' ? 'new' : activeEditor.id}
          schedule={activeEditor === 'new' ? undefined : activeEditor}
          day={day}
          onClose={closeEditor}
          onSave={saveSchedule}
          onDelete={deleteSchedule}
        />
      )}
    </>
  )
}
