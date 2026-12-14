export type Bindings = {
    devpath_db: D1Database;
    FIREBASE_PROJECT_ID: string;
};

export type Variables = {
    uid: string;
};

export type AppEnv = {
    Bindings: Bindings;
    Variables: Variables;
};