export function safePath(path: unknown): string {
  return typeof path === 'string'
    && path.startsWith('/')
    && !path.startsWith('//')
    && !path.includes('\\')
    && !/^\/(login|signup|verify-email|reset-password)(\/|\?|$)/.test(path)
    ? path
    : '/'
}
