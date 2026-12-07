import crypto from 'crypto';
import type { CookieOptions, Request } from 'express';
import type { UserRole } from '../src/types.ts';

function resolveServerSecret(): string {
  const sessionSecret = process.env.SESSION_SECRET?.trim();
  if (sessionSecret && sessionSecret.length >= 16) return sessionSecret;
  const baSecret = process.env.BETTER_AUTH_SECRET?.trim();
  if (baSecret && baSecret.length >= 16) return baSecret;
  return crypto.randomBytes(32).toString('hex');
}

const RUNTIME_SESSION_SECRET = resolveServerSecret();

export const SESSION_COOKIE_NAME = 'br_session';

export interface TokenPayload {
  userId: string;
  email: string;
  phone?: string;
  name: string;
  role: UserRole;
  exp: number;
}

interface OAuthHandoffPayload {
  purpose: 'oauth_handoff';
  userId: string;
  nonce: string;
  exp: number;
}

const usedOAuthNonces = new Map<string, number>();

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: `${salt}:${derived}`, salt };
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const expectedBuf = Buffer.from(keyHex, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function signSessionToken(payload: Omit<TokenPayload, 'exp'>, ttlHours = 12): string {
  const fullPayload: TokenPayload = {
    ...payload,
    exp: Date.now() + ttlHours * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', RUNTIME_SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string | undefined): TokenPayload | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', RUNTIME_SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  if (!safeEqualStrings(sig, expectedSig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!decoded.exp || decoded.exp < Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function signOAuthHandoffToken(userId: string): string {
  const payload: OAuthHandoffPayload = {
    purpose: 'oauth_handoff',
    userId,
    nonce: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + 90 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', RUNTIME_SESSION_SECRET)
    .update(`handoff:${encoded}`)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifyOAuthHandoffToken(token: string | undefined): string | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', RUNTIME_SESSION_SECRET)
    .update(`handoff:${encoded}`)
    .digest('base64url');
  if (!safeEqualStrings(sig, expectedSig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as OAuthHandoffPayload;
    if (decoded.purpose !== 'oauth_handoff' || !decoded.userId || !decoded.exp || decoded.exp < Date.now()) {
      return null;
    }
    const now = Date.now();
    for (const [k, exp] of usedOAuthNonces.entries()) {
      if (exp < now) usedOAuthNonces.delete(k);
    }
    if (usedOAuthNonces.has(decoded.nonce)) {
      return null;
    }
    usedOAuthNonces.set(decoded.nonce, decoded.exp);
    return decoded.userId;
  } catch {
    return null;
  }
}

export function parseCookieHeader(header: string | undefined): Record<string, string> {
  if (!header) return {};
  const out: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

export function getCookieValue(req: Request, name: string): string | undefined {
  const cookies = parseCookieHeader(req.headers.cookie);
  return cookies[name];
}

export function isHttpsRequest(req: Request): boolean {
  const xfProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return req.secure || xfProto.includes('https');
}

export function buildSessionCookieOptions(req: Request, maxAgeMs = 12 * 60 * 60 * 1000): CookieOptions & { partitioned?: boolean } {
  const https = isHttpsRequest(req);
  return {
    httpOnly: true,
    secure: https,
    sameSite: https ? 'none' : 'lax',
    ...(https ? { partitioned: true } : {}),
    path: '/',
    maxAge: maxAgeMs,
  };
}

export function getAllowedClientOrigins(): string[] {
  const raw = process.env.CLIENT_URL || '';
  return raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function isOriginAllowedForClient(origin: string, currentHost?: string): boolean {
  try {
    const parsed = new URL(origin);
    const normalized = parsed.origin;
    if (currentHost && parsed.host === currentHost) return true;
    const isLocalOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized);
    if (isLocalOrigin) return true;

    const allowed = getAllowedClientOrigins();
    if (allowed.includes(normalized)) return true;

    // Allow Vercel preview subdomains for configured *.vercel.app client apps (e.g. railway-client-*.vercel.app)
    for (const entry of allowed) {
      const m = entry.match(/^https:\/\/([a-z0-9-]+)\.vercel\.app$/i);
      if (m) {
        const prefix = m[1];
        if (parsed.protocol === 'https:' && parsed.hostname.startsWith(`${prefix}-`) && parsed.hostname.endsWith('.vercel.app')) {
          return true;
        }
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function verifyMutationCsrf(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const xhr = req.headers['x-requested-with'];
  if (xhr === 'XMLHttpRequest') return true;

  const origin = req.headers.origin;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (origin && isOriginAllowedForClient(origin, host)) {
    return true;
  }
  return !getCookieValue(req, SESSION_COOKIE_NAME);
}

// Required password policy: minimum 6 chars, 1 uppercase, 1 lowercase
export function validateStrongPassword(password: string): { valid: boolean; message?: string } {
  if (password.length < 6) {
    return { valid: false, message: 'Password must be at least 6 characters.' };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, message: 'Password must include at least one uppercase letter (A-Z).' };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, message: 'Password must include at least one lowercase letter (a-z).' };
  }
  return { valid: true };
}

export function normalizeBdPhone(raw: string): string {
  const digits = raw.replace(/[\s-]/g, '').trim();
  if (digits.startsWith('+880')) return `0${digits.slice(4)}`;
  if (digits.startsWith('880') && digits.length === 13) return `0${digits.slice(3)}`;
  return digits;
}

export function isValidBdPhone(raw: string): boolean {
  const normalized = normalizeBdPhone(raw);
  return /^01[3-9]\d{8}$/.test(normalized);
}

const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (timestamps.length >= maxRequests) {
    rateBuckets.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  return true;
}
