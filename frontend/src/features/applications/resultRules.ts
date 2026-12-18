import type { Application, Status, Step } from '../../types/domain'

export const resultLabels = { passed: '通過', offered: '内定', rejected: '不採用' } as const
export type QuickResult = keyof typeof resultLabels
export const NEW_STEP = '__new_step__'

export type ResultChange =
  | { kind: 'application'; status: 'offered' | 'rejected'; correction: boolean }
  | { kind: 'step'; stepId: string | null; stepName: string; resultOn: string; correction: boolean }

export type SavedResult =
  | { kind: 'application'; application: Application }
  | { kind: 'step'; step: Step }

// 応募全体の状態と個々の選考の結果は別のAPIで更新する。
export function resultRequest(applicationId: string, change: ResultChange) {
  if (change.kind === 'application') {
    return {
      path: '/applications/' + applicationId,
      method: 'PATCH',
      data: { status: change.status, correction: change.correction },
    } as const
  }

  const data = { result: 'passed', resultOn: change.resultOn, correction: change.correction }
  if (change.stepId) {
    return { path: '/steps/' + change.stepId, method: 'PATCH', data } as const
  }

  return {
    path: '/applications/' + applicationId + '/steps',
    method: 'POST',
    data: { ...data, stepName: change.stepName },
  } as const
}

export function applicationEventMessage(previous: Status, saved: Status, correction: unknown) {
  if (correction || previous !== 'in_progress' || saved === 'in_progress') return ''
  return saved === 'offered' ? '内定おめでとう！' : '今日もおつかれさま。'
}

export function resultEventMessage(application: Application, change: ResultChange, saved: SavedResult) {
  if (saved.kind === 'application') {
    return applicationEventMessage(application.status, saved.application.status, change.correction)
  }
  return !change.correction && application.status === 'in_progress' && saved.step.result === 'passed'
    ? '通過おめでとう！'
    : ''
}

export function applicationSavedMessage(application: Application) {
  const label = application.status === 'offered' ? resultLabels.offered : resultLabels.rejected
  return `「${application.applicationLabel}」（応募日：${application.appliedOn}）を${label}に変更しました。終了日：${application.endedOn ?? '―'}`
}

export function resultSavedMessage(application: Application, saved: SavedResult) {
  return saved.kind === 'application'
    ? applicationSavedMessage(saved.application)
    : `「${application.applicationLabel}」の「${saved.step.stepName}」を通過に変更しました。結果日：${saved.step.resultOn ?? '―'}`
}

// 応募履歴はAPIの最新順。指定がない場合は先頭（最新応募）を対象にする。
export function selectApplicationTarget(applications: Application[], selectedId: string): Application | undefined {
  return applications.find(application => application.id === selectedId) ?? applications[0]
}

export function pendingSteps(steps: Step[]) {
  return steps.filter(step => step.result === 'pending').sort((a, b) => b.sortOrder - a.sortOrder)
}

export function selectPassTarget(steps: Step[], selectedId: string) {
  const pending = pendingSteps(steps)
  if (selectedId === NEW_STEP) return NEW_STEP
  return pending.find(step => step.id === selectedId)?.id ?? pending[0]?.id ?? NEW_STEP
}
