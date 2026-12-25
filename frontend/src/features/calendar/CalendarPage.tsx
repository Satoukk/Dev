import { useState } from 'react'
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
          <strong>{schedule.title}</strong>
          <small>{events[schedule.eventType]} · {schedule.startTime ?? '終日'}{schedule.endTime ? ' – ' + schedule.endTime : ''}</small> ›
        </button>
      )) : <Empty>予定はありません。</Empty>}
    </Card>
  )
}

export function CalendarPage() {
  const [day, setDay] = useState(today())
  const [month, setMonth] = useState(monthStart(today()))
  const [editor, setEditor] = useState<Schedule | 'new' | null>(null)
  const end = shiftDate(moveMonth(month, 1), -1)
  const schedules = useResource<Schedule[]>('/schedules?from=' + month + '&to=' + end)

  function changeMonth(offset: number) {
    const nextMonth = moveMonth(month, offset)
    setMonth(nextMonth)
    setDay(nextMonth)
  }

  async function saveSchedule(data: unknown) {
    if (!editor) return
    const saved = await api<Schedule>(
      editor === 'new' ? '/schedules' : '/schedules/' + editor.id,
      editor === 'new' ? 'POST' : 'PATCH',
      data,
    )
    setDay(saved.scheduledOn)
    setMonth(monthStart(saved.scheduledOn))
    setEditor(null)
    schedules.refresh()
  }

  async function deleteSchedule() {
    if (!editor || editor === 'new') return
    await api('/schedules/' + editor.id, 'DELETE')
    setEditor(null)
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
      {editor && (
        <ScheduleEditor
          key={editor === 'new' ? 'new' : editor.id}
          schedule={editor === 'new' ? undefined : editor}
          day={day}
          onClose={() => setEditor(null)}
          onSave={saveSchedule}
          onDelete={deleteSchedule}
        />
      )}
    </>
  )
}
