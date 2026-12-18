export const OTHER_CATEGORY = '__other__'
export const CATEGORY_MAX_LENGTH = 100

export type CompanyCategory = 'industry' | 'jobType'

interface CategoryDefinition {
  label: string
  options: readonly string[]
}

// 選択肢の表示名をそのまま既存APIへ送る。DBの文字列仕様は変更しない。
export const companyCategories: Record<CompanyCategory, CategoryDefinition> = {
  industry: {
    label: '業界',
    options: [
      'IT・ソフトウェア',
      'SIer',
      'Web・インターネット',
      '通信・ネットワーク',
      'ゲーム・エンターテインメント',
      'ITコンサルティング',
      'メーカー（製造業）',
      '自動車・輸送機器',
      '電機・電子機器',
      '食品・飲料',
      '金融・保険',
      '商社',
      '小売・流通',
      '物流・運輸',
      '建設・不動産',
      'インフラ・エネルギー',
      'コンサルティング',
      '広告・メディア',
      '人材・教育',
      '医療・福祉',
      'サービス',
      '旅行・ホテル',
      '官公庁・公共',
    ],
  },
  jobType: {
    label: '職種',
    options: [
      'システムエンジニア（SE）',
      'プログラマー',
      'バックエンドエンジニア',
      'フロントエンドエンジニア',
      'フルスタックエンジニア',
      'アプリケーションエンジニア',
      'モバイルアプリエンジニア',
      'インフラエンジニア',
      'クラウドエンジニア',
      'ネットワークエンジニア',
      'セキュリティエンジニア',
      'データエンジニア',
      'AI・機械学習エンジニア',
      '組み込みエンジニア',
      'ゲームエンジニア',
      'QA・テストエンジニア',
      '社内SE',
      'ITコンサルタント',
      'UI/UXデザイナー',
      '研究・開発職',
      '営業職',
      '事務・管理職',
      '企画・マーケティング',
      '販売・接客職',
      '人事・総務',
      '経理・財務',
      '医療・福祉職',
      '教育職',
      '公務員',
    ],
  },
}

export function initialCategory(name: CompanyCategory, existing?: string | null) {
  if (!existing?.trim()) return { choice: '', custom: '' }
  if (companyCategories[name].options.includes(existing)) {
    return { choice: existing, custom: '' }
  }
  // 既存の自由入力値は「その他」の入力欄に表示し、編集時に失わないようにする。
  return { choice: OTHER_CATEGORY, custom: existing }
}

export function readCompanyCategory(form: FormData, name: CompanyCategory): string | null {
  const { label, options } = companyCategories[name]
  const choice = form.get(name)
  if (choice === null || choice === '') return null

  if (choice === OTHER_CATEGORY) {
    const custom = form.get(name + 'Other')
    if (typeof custom !== 'string' || !custom.trim()) {
      throw new Error(label + 'のその他の内容を入力してください')
    }
    if (custom.length > CATEGORY_MAX_LENGTH) {
      throw new Error(label + 'は100文字以内で入力してください')
    }
    return custom.trim()
  }

  if (typeof choice !== 'string' || !options.includes(choice)) {
    throw new Error(label + 'の選択肢を確認してください')
  }
  return choice
}
