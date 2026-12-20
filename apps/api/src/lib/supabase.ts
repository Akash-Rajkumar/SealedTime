import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Profile, Role } from '@sealedtime/contracts';
import { AppError } from '../middleware/error.js';
import { env } from './env.js';

export interface ProfileRow {
  id: string;
  role: Role;
  display_name: string;
  sign_pub: string;
  box_pub: string;
  centre_code: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  telegram_chat_id: number | null;
}

export function mapProfileRow(row: ProfileRow): Profile {
  return {
    id: row.id,
    role: row.role,
    display_name: row.display_name,
    sign_pub: row.sign_pub,
    box_pub: row.box_pub,
    centre_code: row.centre_code,
    city: row.city,
    lat: row.lat,
    lng: row.lng,
    telegram_linked: row.telegram_chat_id !== null,
  };
}

export interface ApiAuthAdapter {
  getUserIdFromToken(token: string): Promise<string | null>;
  getProfileById(userId: string): Promise<Profile | null>;
}

export function createSupabaseClient(): SupabaseClient {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new AppError('INTERNAL', 'Supabase environment variables are not configured');
  }
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function createSupabaseAuthAdapter(client?: SupabaseClient): ApiAuthAdapter {
  let cachedClient = client;
  const getClient = (): SupabaseClient => {
    if (!cachedClient) {
      cachedClient = createSupabaseClient();
    }
    return cachedClient;
  };

  return {
    async getUserIdFromToken(token: string): Promise<string | null> {
      const { data, error } = await getClient().auth.getUser(token);
      if (error || !data.user) {
        return null;
      }
      return data.user.id;
    },

    async getProfileById(userId: string): Promise<Profile | null> {
      const { data, error } = await getClient()
        .from('profiles')
        .select('id, role, display_name, sign_pub, box_pub, centre_code, city, lat, lng, telegram_chat_id')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        throw new AppError('INTERNAL', 'Failed to load user profile');
      }
      if (!data) {
        return null;
      }
      return mapProfileRow(data as ProfileRow);
    },
  };
}
