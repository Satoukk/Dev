export type Bindings = {
  devpath_db: D1Database
  FIREBASE_PROJECT_ID: string
  FIREBASE_API_KEY: string
  FIREBASE_SERVICE_ACCOUNT_EMAIL?: string
  FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY?: string
}
export type Env = { Bindings: Bindings; Variables: { uid: string; authTime: number } }
