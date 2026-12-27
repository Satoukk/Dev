export type Room = 'first_choice' | 'second_choice' | 'interested' | 'applied'
export type Status = 'in_progress' | 'offered' | 'rejected' | 'withdrawn'
export type Result = 'pending' | 'passed' | 'failed'
export type EmotionEvent = 'passed' | 'offered' | 'rejected'
export type Mood = 'good' | 'neutral' | 'tired' | 'difficult'
export type EmotionSave<T> = T & { emotionEvent: EmotionEvent | null }
export type ApplicationType = 'main' | 'internship' | 'other'
export type EventType = 'interview' | 'info_session' | 'es_deadline' | 'other'

export interface Application {
  id: string
  companyId: string
  applicationLabel: string
  applicationType: ApplicationType
  positionName: string | null
  appliedOn: string
  status: Status
  endedOn: string | null
  memo: string | null
  elapsedDays: number
}

export interface Company {
  id: string
  name: string
  characterId: string
  roomCode: Room | null
  websiteUrl: string | null
  industry: string | null
  jobType: string | null
  memo: string | null
  latestApplication?: Application | null
}

export interface Step {
  id: string
  applicationId: string
  stepName: string
  scheduleId?: string | null
  sortOrder: number
  result: Result
  performedOn: string | null
  resultOn: string | null
  questionsText: string | null
  answersText: string | null
  memo: string | null
}

export interface Schedule {
  id: string
  companyId: string | null
  applicationId: string | null
  title: string
  selectionStepId?: string | null
  completedAt?: string | null
  eventType: EventType
  scheduledOn: string
  startTime: string | null
  endTime: string | null
  memo: string | null
}

export interface Settings {
  eventsEnabled: boolean
  animationsEnabled: boolean
  remindersEnabled?: boolean
}

export interface Profile {
  id: string
  displayName: string | null
  graduationYear: number | null
}

export interface Page<T> {
  items: T[]
  page: number
  limit: number
  total: number
}

export interface PendingResult {
  stepId: string
  stepName: string
  performedOn: string
  applicationId: string
  applicationLabel: string
  companyName: string
  characterId: string
}

export interface Task {
  id: string
  companyId: string | null
  applicationId: string | null
  companyName?: string | null
  title: string
  dueOn: string | null
  memo: string | null
  completedAt: string | null
}

export interface BuddyFood {
  applicationId: string
  applicationLabel: string
  companyId: string
  companyName: string
  characterId: string
}
