export const csvColumns: Record<string, readonly string[]> = {
  companies: ['id','name','characterId','roomCode','websiteUrl','industry','jobType','memo','createdAt','updatedAt'],
  applications: ['id','companyId','applicationLabel','applicationType','positionName','appliedOn','status','endedOn','memo','createdAt','updatedAt'],
  steps: ['id','applicationId','scheduleId','stepName','sortOrder','result','performedOn','resultOn','questionsText','answersText','memo','createdAt','updatedAt'],
  schedules: ['id','companyId','applicationId','title','eventType','scheduledOn','startTime','endTime','memo','completedAt','createdAt','updatedAt'],
  conditions: ['companyId','baseMonthlyPay','fixedOvertimePay','fixedOvertimeMinutes','annualHolidays','location','bonus','housingSupport','vocationalEligible','clientSite','sourceUrl','checkedOn','updatedAt'],
  tasks: ['id','companyId','applicationId','title','dueOn','memo','completedAt','createdAt','updatedAt'],
}
export function escapeCsv(value: unknown): string {
  let text = value == null ? '' : String(value)
  // Prevent spreadsheet formula interpretation, including leading whitespace/control characters.
  let offset = 0
  while (offset < text.length && (text.charCodeAt(offset) <= 32 || /\s/u.test(text[offset]))) offset++
  if (typeof value === 'string' && (/^[=+\-@]/.test(text.slice(offset)) || /^[\t\r\n]/.test(text))) text = "'" + text
  return '"' + text.replaceAll('"','""') + '"'
}
export function createCsv(columns: readonly string[], records: Record<string, unknown>[]) {
  return '\ufeff' + [columns.map(escapeCsv).join(','), ...records.map(row => columns.map(key => escapeCsv(row[key])).join(','))].join('\r\n') + '\r\n'
}
