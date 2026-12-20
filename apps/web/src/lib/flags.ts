export const flags = {
  apiUrl: import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1',
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
  beaconPubB64: import.meta.env.VITE_BEACON_PUB_B64 || '',
  publicOrigin: import.meta.env.VITE_PUBLIC_ORIGIN || 'http://localhost:5173',
  useMocks: import.meta.env.VITE_USE_MOCKS === 'true',
  enableDrand: import.meta.env.VITE_ENABLE_DRAND === 'true',
  enableTelegram: import.meta.env.VITE_ENABLE_TELEGRAM === 'true',
  enablePwa: import.meta.env.VITE_ENABLE_PWA === 'true',
} as const;
