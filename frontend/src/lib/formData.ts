export function value(form: FormData, key: string): string {
  return String(form.get(key) ?? '')
}

export function optional(form: FormData, key: string): string | null {
  return value(form, key).trim() || null
}
