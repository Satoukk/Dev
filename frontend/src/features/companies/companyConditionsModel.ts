export interface Conditions {
  baseMonthlyPay: number | null
  fixedOvertimePay: number | null
  fixedOvertimeMinutes: number | null
  annualHolidays: number | null
  location: string | null
  bonus: string | null
  housingSupport: string | null
  vocationalEligible: string | null
  clientSite: string | null
  sourceUrl: string | null
  checkedOn: string | null
}
export const labels: Record<keyof Conditions, string> = {
  baseMonthlyPay: '基本月給（円）', fixedOvertimePay: '固定残業代（円）', fixedOvertimeMinutes: '固定残業（月・分）',
  annualHolidays: '年間休日（日）', location: '勤務地', bonus: '賞与', housingSupport: '住宅補助',
  vocationalEligible: '専門卒応募可否', clientSite: '客先常駐の有無', sourceUrl: '情報元URL', checkedOn: '確認日',
}
export const conditionsKeys = Object.keys(labels) as (keyof Conditions)[]
export const conditionLabel = (key: keyof Conditions) => labels[key]
export function conditionValue(key: keyof Conditions, data?: Conditions | null) {
  const value = data?.[key]
  if (value == null || value === '') return '未確認'
  if (key === 'vocationalEligible') return value === 'yes' ? '応募可' : '応募不可'
  if (key === 'clientSite') return value === 'yes' ? 'あり' : 'なし'
  if (typeof value === 'number') return value.toLocaleString('ja-JP')
  return value
}
