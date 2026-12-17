type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 500 | 503

export class ApiError extends Error {
  constructor(public status: ErrorStatus, public code: string, message: string) {
    super(message)
  }
}

export function bad(message: string): never {
  throw new ApiError(400, 'VALIDATION_ERROR', message)
}

export function missing(): never {
  throw new ApiError(404, 'NOT_FOUND', '対象が見つかりません')
}

export function conflict(message: string): never {
  throw new ApiError(409, 'CONFLICT', message)
}
