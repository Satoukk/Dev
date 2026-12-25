import type { Schedule } from '../../types/domain'

// Google Calendar displays a confirmation screen; no account tokens are stored.
export function googleCalendarUrl(schedule: Schedule) {
  const date = schedule.scheduledOn.replaceAll('-', '')
  function timed(time: string) {
    return date + 'T' + time.replace(':', '') + '00'
  }
  const nextDay = new Date(Date.parse(schedule.scheduledOn) + 86400000).toISOString().slice(0, 10).replaceAll('-', '')
  let dates: string
  if (schedule.startTime) {
    const start = timed(schedule.startTime)
    const end = schedule.endTime ? timed(schedule.endTime) : (() => {
      const value = new Date(schedule.scheduledOn + 'T' + schedule.startTime + ':00Z')
      value.setUTCMinutes(value.getUTCMinutes() + 60)
      return value.toISOString().slice(0,19).replace(/[-:]/g,'')
    })()
    dates = start + '/' + end
  } else {
    dates = date + '/' + nextDay
  }
  const params = new URLSearchParams({ action: 'TEMPLATE', text: schedule.title, dates, ctz: 'Asia/Tokyo' })
  return 'https://calendar.google.com/calendar/render?' + params
}
