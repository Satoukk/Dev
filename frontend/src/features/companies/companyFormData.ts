import { optional, value } from '../../lib/formData'
import { readCompanyCategory } from './companyCategories'

export function companyFormData(form: FormData, isNew: boolean) {
  const appliedOn = value(form, 'appliedOn')

  return {
    name: value(form, 'name'),
    characterId: value(form, 'characterId'),
    roomCode: optional(form, 'roomCode'),
    websiteUrl: optional(form, 'websiteUrl'),
    industry: readCompanyCategory(form, 'industry'),
    jobType: readCompanyCategory(form, 'jobType'),
    memo: optional(form, 'memo'),
    ...(isNew && appliedOn ? {
      initialApplication: {
        applicationLabel: value(form, 'applicationLabel'),
        applicationType: value(form, 'applicationType'),
        appliedOn,
      },
    } : {}),
  }
}
