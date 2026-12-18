import type { Application, Status } from '../../types/domain'

export interface OfferChange {
  status: 'offered'
  correction: boolean
}

export function offerChange(correction: boolean): OfferChange {
  return { status: 'offered', correction }
}

export function isNewOffer(previous: Status, saved: Status, correction: unknown) {
  return previous === 'in_progress' && saved === 'offered' && !correction
}

export function offerSavedMessage(application: Application) {
  return `「${application.applicationLabel}」（応募日：${application.appliedOn}）を内定に変更しました。終了日：${application.endedOn ?? '―'}`
}

// 応募履歴はAPIの最新順。指定がない場合は先頭（最新応募）を対象にする。
export function selectOfferTarget(applications: Application[], selectedId: string): Application | undefined {
  return applications.find(application => application.id === selectedId) ?? applications[0]
}
