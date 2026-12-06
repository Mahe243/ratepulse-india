export interface WorkerEnv {
  DATABASE_URL?: string;
  ADMIN_API_TOKEN?: string;
  TURNSTILE_SECRET_KEY?: string;
  ENVIRONMENT?: string;
  ASSETS?: Fetcher;
}
