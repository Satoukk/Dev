import { api } from '../../lib/api'
import type { Application, EmotionSave, Step } from '../../types/domain'
import { resultLabels, resultRequest } from './resultRules'
import type { ResultChange, SavedResult } from './resultRules'

export async function saveQuickResult(application: Application, change: ResultChange): Promise<SavedResult> {
  const request = resultRequest(application.id, change)
  if (change.kind === 'application') {
    const saved = await api<EmotionSave<Application>>(request.path, request.method, { ...request.data, expectedStatus: application.status })
    if (saved.id !== application.id || saved.status !== change.status) {
      throw new Error(resultLabels[change.status] + 'への変更を確認できません。再読み込みしてください。')
    }
    return { kind: 'application', application: saved }
  }

  const step = await api<EmotionSave<Step>>(request.path, request.method, {
    ...request.data,
    ...(change.stepId && application.status === 'in_progress' ? { onlyIfPending: true } : {}),
  })
  if (step.applicationId !== application.id || step.result !== 'passed' || (change.stepId && step.id !== change.stepId)) {
    throw new Error('通過への変更を確認できません。再読み込みしてください。')
  }
  return { kind: 'step', step }
}
