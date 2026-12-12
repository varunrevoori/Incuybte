import dotenv from 'dotenv';
import path from 'path';

export interface AppConfig {
  port: number;
  nodeEnv: string;
  corsOrigin: string;
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  adminInviteCode?: string;
}

export function loadConfig(): AppConfig {
  // Load from backend/.env, root .env, and module-relative paths (unless in test mode)
  if (process.env.NODE_ENV !== 'test') {
    const candidatePaths = [
      path.resolve(process.cwd(), '.env'),
      path.resolve(process.cwd(), '../.env'),
      path.resolve(__dirname, '../../.env'),
      path.resolve(__dirname, '../../../.env'),
    ];
    for (const envPath of candidatePaths) {
      dotenv.config({ path: envPath });
    }
  }

  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const jwtSecret = process.env.JWT_SECRET?.trim();

  const missing: string[] = [];
  if (!supabaseUrl || supabaseUrl.includes('your-project-ref')) missing.push('SUPABASE_URL');
  if (!supabaseServiceRoleKey || supabaseServiceRoleKey.includes('your-supabase-service-role-key')) {
    missing.push('SUPABASE_SERVICE_ROLE_KEY');
  }
  if (!jwtSecret) missing.push('JWT_SECRET');

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. Check .env.example for setup instructions.`
    );
  }

  return {
    port: Number(process.env.PORT || 4000),
    nodeEnv: process.env.NODE_ENV || 'development',
    corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    supabaseUrl: supabaseUrl!,
    supabaseServiceRoleKey: supabaseServiceRoleKey!,
    jwtSecret: jwtSecret!,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
    adminInviteCode: process.env.ADMIN_INVITE_CODE?.trim() || undefined,
  };
}
