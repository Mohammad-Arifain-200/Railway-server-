import crypto from 'crypto';
import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { fromNodeHeaders } from 'better-auth/node';
import { getAllowedClientOrigins } from './auth.ts';
import { getMongoDb, isMongoConnected } from './db.ts';

function resolveBetterAuthSecret(): string {
  const baSecret = process.env.BETTER_AUTH_SECRET?.trim();
  if (baSecret && baSecret.length >= 16) return baSecret;
  const sessionSecret = process.env.SESSION_SECRET?.trim();
  if (sessionSecret && sessionSecret.length >= 16) return sessionSecret;
  return crypto.randomBytes(32).toString('hex');
}

const BETTER_AUTH_RUNTIME_SECRET = resolveBetterAuthSecret();

function resolveConfiguredBaseUrl(fallbackBaseUrl?: string): string | undefined {
  const envUrl = process.env.BETTER_AUTH_URL?.trim().replace(/\/+$/, '');
  if (envUrl) return envUrl;
  return fallbackBaseUrl?.trim().replace(/\/+$/, '') || undefined;
}

function createBetterAuth(resolvedBaseUrl?: string) {
  const mongoDb = getMongoDb();
  const googleConfigured = isGoogleOAuthConfigured();
  const baseURL = resolveConfiguredBaseUrl(resolvedBaseUrl);
  const trustedSet = new Set<string>(getAllowedClientOrigins());
  if (baseURL) trustedSet.add(baseURL);
  const trustedOrigins = Array.from(trustedSet);

  return betterAuth({
    secret: BETTER_AUTH_RUNTIME_SECRET,
    ...(baseURL ? { baseURL } : {}),
    basePath: '/api/auth/ba',
    ...(trustedOrigins.length > 0 ? { trustedOrigins } : {}),
    ...(mongoDb ? { database: mongodbAdapter(mongoDb) } : {}),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 6,
    },
    ...(googleConfigured
      ? {
          socialProviders: {
            google: {
              clientId: process.env.GOOGLE_CLIENT_ID!.trim(),
              clientSecret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
            },
          },
        }
      : {}),
    user: {
      additionalFields: {
        role: {
          type: 'string',
          required: false,
          defaultValue: 'passenger',
          input: false,
        },
        isBlocked: {
          type: 'boolean',
          required: false,
          defaultValue: false,
          input: false,
        },
      },
    },
  });
}

let cachedAuthKey = '';
let cachedAuth: ReturnType<typeof createBetterAuth> | null = null;

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
}

export function getBetterAuth(requestBaseUrl?: string) {
  const baseURL = resolveConfiguredBaseUrl(requestBaseUrl) || '';
  const key = `${baseURL}|${isMongoConnected() ? 'mongo' : 'mem'}`;
  if (!cachedAuth || cachedAuthKey !== key) {
    cachedAuth = createBetterAuth(baseURL || undefined);
    cachedAuthKey = key;
  }
  return cachedAuth;
}

export async function getBetterAuthSessionUser(
  headers: Record<string, string | string[] | undefined>,
  requestBaseUrl?: string
) {
  try {
    const auth = getBetterAuth(requestBaseUrl);
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(headers),
    });
    return session?.user || null;
  } catch {
    return null;
  }
}
