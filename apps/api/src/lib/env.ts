export const env = {
  PORT: Number(process.env.PORT ?? 4000),
  SUPABASE_URL: process.env.SUPABASE_URL ?? '',
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
  WEB_ORIGIN: process.env.WEB_ORIGIN ?? 'http://localhost:5173',
  AUTHORITY_INVITE_CODE: process.env.AUTHORITY_INVITE_CODE ?? 'change-me',
  BEACON_SECRET_KEY_B64: process.env.BEACON_SECRET_KEY_B64 ?? '',
  LOG_SECRET_KEY_B64: process.env.LOG_SECRET_KEY_B64 ?? '',
  DEMO_MODE: process.env.DEMO_MODE === 'true',
};
