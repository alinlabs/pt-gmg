import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  canPerformAdminAction,
  isValidAdminRole,
  MIN_ADMIN_PASSWORD_LENGTH,
  type AdminPermissionAction,
  type AdminUserPublic,
} from '@/lib/keamanan/admin-permissions';
import { recordAuditLog } from '@/services/audit-log';
import { SlidingWindowRateLimiter } from '@/services/rate-limit';
import type { PeranAdmin } from '@/types/domain';

export const ADMIN_SESSION_COOKIE_NAME = 'gmg_admin_session';
export const ADMIN_SESSION_TOKEN_HEADER = 'x-gmg-admin-token';
export {
  canPerformAdminAction,
  isValidAdminRole,
  MIN_ADMIN_PASSWORD_LENGTH,
  type AdminPermissionAction,
  type AdminUserPublic,
};
export const ADMIN_SESSION_EXPIRES = false;
export const ADMIN_SESSION_COOKIE_MAX_AGE_SECONDS = 400 * 24 * 60 * 60; // 400 hari (batas maksimum browser), selalu diperpanjang otomatis
export const ADMIN_SESSION_TTL_SECONDS = ADMIN_SESSION_COOKIE_MAX_AGE_SECONDS;
const SESSION_TTL_SECONDS = ADMIN_SESSION_COOKIE_MAX_AGE_SECONDS;
const NEVER_EXPIRES_MS = Number.MAX_SAFE_INTEGER;

export interface AdminUserRecord {
  id: string;
  email: string;
  nama: string;
  passwordHash: string;
  role: PeranAdmin;
  aktif: boolean;
  createdAtIso: string;
  updatedAtIso: string;
}

interface AdminSessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAtMs: number;
  revokedAtIso: string | null;
  createdAtIso: string;
}

export interface VerifiedAdminSession {
  sessionId: string;
  user: AdminUserPublic;
  /** Server-side only Cloudflare Worker D1 session token. Never serialize to clients. */
  workerToken?: string;
}

const globalAuthStore = globalThis as unknown as {
  __gmgEphemeralSessionSecret?: Buffer;
  __gmgAdminUsers?: AdminUserRecord[];
  __gmgAdminSessions?: AdminSessionRecord[];
  __gmgRevokedSessionIds?: Set<string>;
  __gmgLoginLimiter?: SlidingWindowRateLimiter;
};

const DEFAULT_SUPER_ADMIN_HASH =
  'pbkdf2_sha256$100000$bd0b3e358ee774f67ce570c48e265a3e$b64c1db99c3eb464f4df6888a4354126923f74f578d8146b18770cea8088ec32';

function createInitialAdminUsers(): AdminUserRecord[] {
  return [
    {
      id: 'usr-gmg-direktur',
      email: 'pt.gmg.id@gmail.com',
      nama: 'Harry Manaek Gultom',
      passwordHash: DEFAULT_SUPER_ADMIN_HASH,
      role: 'super_admin',
      aktif: true,
      createdAtIso: '2026-12-01T08:00:00.000Z',
      updatedAtIso: '2026-12-19T06:00:00.000Z',
    },
  ];
}

const userStore: AdminUserRecord[] =
  (globalAuthStore.__gmgAdminUsers ??= createInitialAdminUsers());
const sessionStore: AdminSessionRecord[] =
  (globalAuthStore.__gmgAdminSessions ??= []);
const revokedSessionIds: Set<string> =
  (globalAuthStore.__gmgRevokedSessionIds ??= new Set<string>());
const loginRateLimiter: SlidingWindowRateLimiter =
  (globalAuthStore.__gmgLoginLimiter ??= new SlidingWindowRateLimiter(
    8,
    15 * 60 * 1000,
  ));

function getSessionSecretTmpFilePath(): string {
  return path.join(os.tmpdir(), 'gmg-admin-session-secret.hex');
}

function loadOrCreatePersistentFallbackSecret(): Buffer {
  try {
    const tmpFile = getSessionSecretTmpFilePath();
    if (fs.existsSync(tmpFile)) {
      const hex = fs.readFileSync(tmpFile, 'utf8').trim();
      if (/^[0-9a-f]{64}$/i.test(hex)) {
        return Buffer.from(hex, 'hex');
      }
    }
    const generated = crypto.randomBytes(32);
    try {
      fs.writeFileSync(tmpFile, generated.toString('hex'), {
        mode: 0o600,
        flag: 'wx',
      });
      return generated;
    } catch {
      if (fs.existsSync(tmpFile)) {
        const hex = fs.readFileSync(tmpFile, 'utf8').trim();
        if (/^[0-9a-f]{64}$/i.test(hex)) {
          return Buffer.from(hex, 'hex');
        }
      }
      return generated;
    }
  } catch {
    return crypto.randomBytes(32);
  }
}

function getSessionSigningKey(): Buffer {
  const configured =
    typeof process !== 'undefined'
      ? process.env?.SESSION_SECRET?.trim()
      : undefined;
  if (configured && configured.length >= 16) {
    return crypto.createHash('sha256').update(configured).digest();
  }
  if (!globalAuthStore.__gmgEphemeralSessionSecret) {
    globalAuthStore.__gmgEphemeralSessionSecret =
      loadOrCreatePersistentFallbackSecret();
  }
  return globalAuthStore.__gmgEphemeralSessionSecret;
}

function getWorkerTokenEncryptionKey(): Buffer {
  return crypto
    .createHash('sha256')
    .update('gmg-worker-token-aes:')
    .update(getSessionSigningKey())
    .digest();
}

export function encryptWorkerToken(rawToken: string | undefined | null): string | undefined {
  const clean = typeof rawToken === 'string' ? rawToken.trim() : '';
  if (!clean) return undefined;
  try {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv(
      'aes-256-gcm',
      getWorkerTokenEncryptionKey(),
      iv,
    );
    const encrypted = Buffer.concat([
      cipher.update(clean, 'utf8'),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();
    return `${iv.toString('base64url')}.${authTag.toString('base64url')}.${encrypted.toString('base64url')}`;
  } catch {
    return undefined;
  }
}

export function decryptWorkerToken(encoded: string | undefined | null): string | undefined {
  if (!encoded || typeof encoded !== 'string') return undefined;
  const parts = encoded.split('.');
  if (parts.length !== 3) return undefined;
  const [ivB64, tagB64, dataB64] = parts;
  if (!ivB64 || !tagB64 || !dataB64) return undefined;
  try {
    const iv = Buffer.from(ivB64, 'base64url');
    const authTag = Buffer.from(tagB64, 'base64url');
    const ciphertext = Buffer.from(dataB64, 'base64url');
    if (iv.length !== 12 || authTag.length !== 16 || ciphertext.length === 0) {
      return undefined;
    }
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getWorkerTokenEncryptionKey(),
      iv,
    );
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString('utf8');
    return decrypted.trim() || undefined;
  } catch {
    return undefined;
  }
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPasswordScrypt(
  password: string,
  storedHash: string,
): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;

  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hexDigest, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function verifyPasswordPbkdf2(
  password: string,
  storedHash: string,
): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;
  const iterations = Number(parts[1]);
  const saltHex = parts[2];
  const hexDigest = parts[3];
  if (
    !Number.isInteger(iterations) ||
    iterations < 10000 ||
    !saltHex ||
    !hexDigest ||
    !/^[0-9a-f]+$/i.test(saltHex) ||
    !/^[0-9a-f]+$/i.test(hexDigest)
  ) {
    return false;
  }

  try {
    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(hexDigest, 'hex');
    const derived = crypto.pbkdf2Sync(
      password,
      salt,
      iterations,
      expected.length,
      'sha256',
    );
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function verifyPasswordHash(
  password: string,
  storedHash: string,
): boolean {
  if (storedHash.startsWith('pbkdf2_sha256$')) {
    return verifyPasswordPbkdf2(password, storedHash);
  }
  return verifyPasswordScrypt(password, storedHash);
}

export function toPublicUser(user: AdminUserRecord): AdminUserPublic {
  return {
    id: user.id,
    email: user.email,
    nama: user.nama,
    role: user.role,
    aktif: user.aktif,
    createdAtIso: user.createdAtIso,
  };
}

export function needsBootstrapAdmin(): boolean {
  return !userStore.some((item) => item.role === 'super_admin' && item.aktif);
}

export function assertAdminPermission(
  session: VerifiedAdminSession | null,
  action: AdminPermissionAction,
): { ok: true; session: VerifiedAdminSession } | { ok: false; status: 401 | 403; message: string } {
  if (!session) {
    return {
      ok: false,
      status: 401,
      message: 'Autentikasi diperlukan untuk mengakses fitur admin.',
    };
  }

  if (!canPerformAdminAction(session.user, action)) {
    return {
      ok: false,
      status: 403,
      message:
        'Akses ditolak: peran akun Anda tidak memiliki izin untuk tindakan ini.',
    };
  }

  return { ok: true, session };
}

interface SignedSessionClaims {
  sid: string;
  uid: string;
  email: string;
  nama: string;
  role: PeranAdmin;
  createdAtIso: string;
  exp?: number;
  wtEnc?: string;
}

function signSessionClaims(claims: SignedSessionClaims): string {
  const encodedPayload = Buffer.from(JSON.stringify(claims), 'utf8').toString(
    'base64url',
  );
  const body = `v2.${encodedPayload}`;
  const sigHex = crypto
    .createHmac('sha256', getSessionSigningKey())
    .update(body)
    .digest('hex');
  return `${body}.${sigHex}`;
}

function verifySignedSessionClaims(
  tokenValue: string,
):
  | { kind: 'v2'; claims: SignedSessionClaims }
  | { kind: 'legacy'; rawToken: string }
  | null {
  if (tokenValue.startsWith('v2.')) {
    const lastDot = tokenValue.lastIndexOf('.');
    if (lastDot <= 3) return null;
    const body = tokenValue.slice(0, lastDot);
    const sigHex = tokenValue.slice(lastDot + 1);
    if (!/^[0-9a-f]{64}$/i.test(sigHex)) return null;

    const expectedHex = crypto
      .createHmac('sha256', getSessionSigningKey())
      .update(body)
      .digest('hex');

    try {
      const a = Buffer.from(sigHex, 'hex');
      const b = Buffer.from(expectedHex, 'hex');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return null;
      }
      const encodedPayload = body.slice(3);
      const parsed = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8'),
      ) as Partial<SignedSessionClaims>;
      if (
        !parsed ||
        typeof parsed.sid !== 'string' ||
        typeof parsed.uid !== 'string' ||
        typeof parsed.email !== 'string' ||
        typeof parsed.nama !== 'string' ||
        !isValidAdminRole(parsed.role) ||
        (parsed.exp !== undefined &&
          parsed.exp !== null &&
          typeof parsed.exp !== 'number')
      ) {
        return null;
      }
      return {
        kind: 'v2',
        claims: {
          sid: parsed.sid,
          uid: parsed.uid,
          email: parsed.email,
          nama: parsed.nama,
          role: parsed.role,
          createdAtIso:
            typeof parsed.createdAtIso === 'string'
              ? parsed.createdAtIso
              : new Date().toISOString(),
          exp: typeof parsed.exp === 'number' ? parsed.exp : 0,
          ...(typeof parsed.wtEnc === 'string' && parsed.wtEnc
            ? { wtEnc: parsed.wtEnc }
            : {}),
        },
      };
    } catch {
      return null;
    }
  }

  const dotIdx = tokenValue.indexOf('.');
  if (dotIdx <= 0) return null;
  const rawToken = tokenValue.slice(0, dotIdx);
  const sigHex = tokenValue.slice(dotIdx + 1);
  if (!/^[0-9a-f]{64}$/i.test(rawToken) || !/^[0-9a-f]{64}$/i.test(sigHex)) {
    return null;
  }

  const expectedHex = crypto
    .createHmac('sha256', getSessionSigningKey())
    .update(rawToken)
    .digest('hex');

  try {
    const a = Buffer.from(sigHex, 'hex');
    const b = Buffer.from(expectedHex, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    return { kind: 'legacy', rawToken };
  } catch {
    return null;
  }
}

function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function parseCookies(cookieHeader: string | null): Map<string, string> {
  const map = new Map<string, string>();
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (key) {
      try {
        map.set(key, decodeURIComponent(val));
      } catch {
        map.set(key, val);
      }
    }
  }
  return map;
}

export function isHttpsRequest(request: Request): boolean {
  const proto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  if (proto) {
    return proto.toLowerCase() === 'https';
  }
  const forwarded = request.headers.get('forwarded');
  if (forwarded && /proto=https\b/i.test(forwarded)) {
    return true;
  }
  if (request.headers.get('x-forwarded-ssl')?.trim().toLowerCase() === 'on') {
    return true;
  }
  const host = (
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    request.headers.get('host')?.trim() ||
    ''
  ).toLowerCase();
  if (host.endsWith('.run.app')) {
    return true;
  }
  const hostnameOnly =
    host.replace(/^\[([^\]]+)\](?::\d+)?$/, '$1').split(':')[0] ?? '';
  const isLoopback =
    hostnameOnly === 'localhost' ||
    hostnameOnly === '127.0.0.1' ||
    hostnameOnly === '::1';
  if (isLoopback) {
    try {
      return new URL(request.url).protocol === 'https:';
    } catch {
      return false;
    }
  }
  const origin = request.headers.get('origin')?.trim();
  if (origin && origin.toLowerCase().startsWith('https://')) {
    return true;
  }
  const referer = request.headers.get('referer')?.trim();
  if (referer && referer.toLowerCase().startsWith('https://')) {
    return true;
  }
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function isCrossSiteIframeRequest(request: Request): boolean {
  const secFetchDest = request.headers.get('sec-fetch-dest')?.trim().toLowerCase();
  if (secFetchDest === 'iframe' || secFetchDest === 'embed' || secFetchDest === 'object') {
    return true;
  }
  const secFetchSite = request.headers.get('sec-fetch-site')?.trim().toLowerCase();
  if (secFetchSite === 'cross-site') {
    return true;
  }
  const host = (
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    request.headers.get('host')?.trim() ||
    ''
  ).toLowerCase();
  if (host.endsWith('.run.app')) {
    return true;
  }
  return false;
}

export function buildSessionSetCookieHeader(
  signedValue: string,
  request: Request,
  maxAgeSeconds = SESSION_TTL_SECONDS,
): string {
  const https = isHttpsRequest(request);
  const crossSite = isCrossSiteIframeRequest(request);
  const base = `${ADMIN_SESSION_COOKIE_NAME}=${encodeURIComponent(signedValue)}; Path=/; HttpOnly; Max-Age=${maxAgeSeconds}`;
  if (!https) {
    return `${base}; SameSite=Lax`;
  }
  return crossSite
    ? `${base}; Secure; SameSite=None; Partitioned`
    : `${base}; Secure; SameSite=Lax`;
}

export function buildClearSessionCookieHeader(request: Request): string {
  const https = isHttpsRequest(request);
  const crossSite = isCrossSiteIframeRequest(request);
  const base = `${ADMIN_SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0`;
  if (!https) {
    return `${base}; SameSite=Lax`;
  }
  return crossSite
    ? `${base}; Secure; SameSite=None; Partitioned`
    : `${base}; Secure; SameSite=Lax`;
}

export function createSessionForUser(
  user: AdminUserRecord,
  request: Request,
  options?: { workerToken?: string | null },
): {
  signedCookieHeader: string;
  clientToken: string;
  session: VerifiedAdminSession;
} {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const now = Date.now();
  const expiresAtMs = NEVER_EXPIRES_MS;
  const sessionId = `ses_${crypto.randomUUID()}`;
  const cleanWorkerToken =
    typeof options?.workerToken === 'string' && options.workerToken.trim()
      ? options.workerToken.trim()
      : undefined;
  const wtEnc = cleanWorkerToken
    ? encryptWorkerToken(cleanWorkerToken)
    : undefined;

  sessionStore.push({
    id: sessionId,
    userId: user.id,
    tokenHash,
    expiresAtMs,
    revokedAtIso: null,
    createdAtIso: new Date(now).toISOString(),
  });

  const signedVal = signSessionClaims({
    sid: sessionId,
    uid: user.id,
    email: user.email,
    nama: user.nama,
    role: user.role,
    createdAtIso: user.createdAtIso,
    exp: 0,
    ...(wtEnc ? { wtEnc } : {}),
  });

  return {
    signedCookieHeader: buildSessionSetCookieHeader(signedVal, request),
    clientToken: signedVal,
    session: {
      sessionId,
      user: toPublicUser(user),
      ...(cleanWorkerToken ? { workerToken: cleanWorkerToken } : {}),
    },
  };
}

export function buildRefreshedSessionCredentials(
  session: VerifiedAdminSession,
  request: Request,
): { signedCookieHeader: string; clientToken: string } {
  const wtEnc = session.workerToken
    ? encryptWorkerToken(session.workerToken)
    : undefined;

  const signedVal = signSessionClaims({
    sid: session.sessionId,
    uid: session.user.id,
    email: session.user.email,
    nama: session.user.nama,
    role: session.user.role,
    createdAtIso: session.user.createdAtIso,
    exp: 0,
    ...(wtEnc ? { wtEnc } : {}),
  });

  return {
    signedCookieHeader: buildSessionSetCookieHeader(signedVal, request),
    clientToken: signedVal,
  };
}

function extractCandidateSessionTokens(request: Request): string[] {
  const candidates: string[] = [];
  const cookies = parseCookies(request.headers.get('cookie'));
  const rawCookie = cookies.get(ADMIN_SESSION_COOKIE_NAME);
  if (rawCookie) candidates.push(rawCookie);

  const headerToken = request.headers.get(ADMIN_SESSION_TOKEN_HEADER)?.trim();
  if (headerToken) candidates.push(headerToken);

  const authHeader = request.headers.get('authorization')?.trim();
  if (authHeader && /^Bearer\s+/i.test(authHeader)) {
    const bearer = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (bearer) candidates.push(bearer);
  }

  return candidates;
}

export type SessionDiagnosisReason =
  | 'ok'
  | 'missing_credentials'
  | 'invalid_signature'
  | 'revoked_session'
  | 'inactive_user'
  | 'session_not_found';

export interface AdminSessionDiagnosis {
  session: VerifiedAdminSession | null;
  reason: SessionDiagnosisReason;
  candidateCount: number;
  hasWorkerToken: boolean;
  envSessionSecretConfigured: boolean;
}

export function diagnoseAdminSessionFromRequest(
  request: Request,
): AdminSessionDiagnosis {
  const envSessionSecretConfigured = Boolean(
    typeof process !== 'undefined' &&
      process.env?.SESSION_SECRET?.trim() &&
      process.env.SESSION_SECRET.trim().length >= 16,
  );
  const candidates = extractCandidateSessionTokens(request);
  if (candidates.length === 0) {
    return {
      session: null,
      reason: 'missing_credentials',
      candidateCount: 0,
      hasWorkerToken: false,
      envSessionSecretConfigured,
    };
  }

  let lastReason: SessionDiagnosisReason = 'invalid_signature';

  for (const tokenCandidate of candidates) {
    const verified = verifySignedSessionClaims(tokenCandidate);
    if (!verified) {
      lastReason = 'invalid_signature';
      continue;
    }

    if (verified.kind === 'v2') {
      const { claims } = verified;
      if (revokedSessionIds.has(claims.sid)) {
        lastReason = 'revoked_session';
        continue;
      }

      const existingSession = sessionStore.find((s) => s.id === claims.sid);
      if (existingSession && existingSession.revokedAtIso !== null) {
        lastReason = 'revoked_session';
        continue;
      }

      const workerToken = decryptWorkerToken(claims.wtEnc);
      const userInStore = userStore.find(
        (u) => u.id === claims.uid || u.email === claims.email,
      );
      if (userInStore) {
        if (!userInStore.aktif || !isValidAdminRole(userInStore.role)) {
          lastReason = 'inactive_user';
          continue;
        }
        return {
          session: {
            sessionId: claims.sid,
            user: toPublicUser(userInStore),
            ...(workerToken ? { workerToken } : {}),
          },
          reason: 'ok',
          candidateCount: candidates.length,
          hasWorkerToken: Boolean(workerToken),
          envSessionSecretConfigured,
        };
      }

      return {
        session: {
          sessionId: claims.sid,
          user: {
            id: claims.uid,
            email: claims.email,
            nama: claims.nama,
            role: claims.role,
            aktif: true,
            createdAtIso: claims.createdAtIso,
          },
          ...(workerToken ? { workerToken } : {}),
        },
        reason: 'ok',
        candidateCount: candidates.length,
        hasWorkerToken: Boolean(workerToken),
        envSessionSecretConfigured,
      };
    }

    const tokenHash = hashSessionToken(verified.rawToken);
    const session = sessionStore.find((item) => item.tokenHash === tokenHash);
    if (!session) {
      lastReason = 'session_not_found';
      continue;
    }
    if (session.revokedAtIso !== null || revokedSessionIds.has(session.id)) {
      lastReason = 'revoked_session';
      continue;
    }

    const user = userStore.find((u) => u.id === session.userId);
    if (!user || !user.aktif || !isValidAdminRole(user.role)) {
      lastReason = 'inactive_user';
      continue;
    }

    return {
      session: {
        sessionId: session.id,
        user: toPublicUser(user),
      },
      reason: 'ok',
      candidateCount: candidates.length,
      hasWorkerToken: false,
      envSessionSecretConfigured,
    };
  }

  return {
    session: null,
    reason: lastReason,
    candidateCount: candidates.length,
    hasWorkerToken: false,
    envSessionSecretConfigured,
  };
}

export function verifyAdminSessionFromRequest(
  request: Request,
): VerifiedAdminSession | null {
  return diagnoseAdminSessionFromRequest(request).session;
}

export function revokeAdminSessionWithDetails(request: Request): {
  clearCookieHeader: string;
  session: VerifiedAdminSession | null;
} {
  const verified = verifyAdminSessionFromRequest(request);
  if (verified) {
    revokedSessionIds.add(verified.sessionId);
    const session = sessionStore.find((s) => s.id === verified.sessionId);
    if (session) {
      session.revokedAtIso = new Date().toISOString();
    }
    recordAuditLog({
      actorUserId: verified.user.id,
      actorEmail: verified.user.email,
      actorRole: verified.user.role,
      action: 'LOGOUT',
      resourceType: 'sesi_admin',
      resourceId: verified.sessionId,
    });
  }
  return {
    clearCookieHeader: buildClearSessionCookieHeader(request),
    session: verified,
  };
}

export function revokeAdminSession(request: Request): string {
  return revokeAdminSessionWithDetails(request).clearCookieHeader;
}

export function upsertAdminUserFromWorker(params: {
  id: string;
  email: string;
  nama: string;
  role: PeranAdmin;
  aktif: boolean;
  passwordForLocalCache?: string;
}): AdminUserRecord {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanNama = params.nama.trim() || cleanEmail;
  const nowIso = new Date().toISOString();
  const existing = userStore.find(
    (u) => u.email === cleanEmail || u.id === params.id,
  );
  if (existing) {
    existing.nama = cleanNama;
    existing.role = params.role;
    existing.aktif = params.aktif;
    if (params.passwordForLocalCache && params.passwordForLocalCache.length >= 1) {
      existing.passwordHash = hashPasswordScrypt(params.passwordForLocalCache);
    }
    existing.updatedAtIso = nowIso;
    return existing;
  }
  const created: AdminUserRecord = {
    id: params.id || `usr_${crypto.randomUUID()}`,
    email: cleanEmail,
    nama: cleanNama,
    passwordHash: params.passwordForLocalCache
      ? hashPasswordScrypt(params.passwordForLocalCache)
      : hashPasswordScrypt(crypto.randomBytes(32).toString('hex')),
    role: params.role,
    aktif: params.aktif,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };
  userStore.push(created);
  return created;
}

export async function bootstrapFirstSuperAdmin(params: {
  nama: string;
  email: string;
  password: string;
  bootstrapToken?: string;
}): Promise<
  | { ok: true; user: AdminUserRecord }
  | { ok: false; status: 400 | 403 | 409; message: string }
> {
  if (!needsBootstrapAdmin()) {
    return {
      ok: false,
      status: 409,
      message:
        'Akun Super Admin pertama sudah diaktivasi. Gunakan formulir login reguler.',
    };
  }

  const requiredToken =
    typeof process !== 'undefined'
      ? process.env?.ADMIN_BOOTSTRAP_TOKEN?.trim()
      : undefined;
  if (requiredToken) {
    const provided = params.bootstrapToken?.trim() ?? '';
    const a = Buffer.from(provided);
    const b = Buffer.from(requiredToken);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return {
        ok: false,
        status: 403,
        message: 'Token aktivasi awal tidak valid.',
      };
    }
  }

  const cleanNama = params.nama.trim();
  const cleanEmail = params.email.trim().toLowerCase();
  if (cleanNama.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return {
      ok: false,
      status: 400,
      message: 'Nama lengkap dan format email resmi wajib valid.',
    };
  }

  if (params.password.length < MIN_ADMIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      status: 400,
      message: `Kata sandi minimal ${MIN_ADMIN_PASSWORD_LENGTH} karakter.`,
    };
  }

  const nowIso = new Date().toISOString();
  const created: AdminUserRecord = {
    id: `usr_${crypto.randomUUID()}`,
    email: cleanEmail,
    nama: cleanNama,
    passwordHash: hashPasswordScrypt(params.password),
    role: 'super_admin',
    aktif: true,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };

  userStore.push(created);

  recordAuditLog({
    actorUserId: created.id,
    actorEmail: created.email,
    actorRole: 'super_admin',
    action: 'BOOTSTRAP_SUPER_ADMIN',
    resourceType: 'pengguna_admin',
    resourceId: created.id,
  });

  return { ok: true, user: created };
}

export function authenticateAdminCredentials(params: {
  email: string;
  password: string;
  clientKey: string;
}):
  | { ok: true; user: AdminUserRecord }
  | { ok: false; status: 401 | 429; message: string; retryAfterSeconds?: number } {
  const rate = loginRateLimiter.consume(params.clientKey);
  if (!rate.allowed) {
    return {
      ok: false,
      status: 429,
      retryAfterSeconds: rate.retryAfterSeconds,
      message: `Terlalu banyak percobaan masuk. Coba kembali dalam ${rate.retryAfterSeconds} detik.`,
    };
  }

  const cleanEmail = params.email.trim().toLowerCase();
  const matched = userStore.find((u) => u.email === cleanEmail);

  const genericInvalid =
    'Email atau kata sandi tidak valid, atau akun belum aktif.';

  if (!matched || !matched.aktif || !isValidAdminRole(matched.role)) {
    recordAuditLog({
      actorEmail: cleanEmail || null,
      action: 'LOGIN_GAGAL',
      resourceType: 'sesi_admin',
      detail: { reason: 'kredensial_tidak_cocok' },
    });
    return { ok: false, status: 401, message: genericInvalid };
  }

  if (!verifyPasswordHash(params.password, matched.passwordHash)) {
    recordAuditLog({
      actorUserId: matched.id,
      actorEmail: matched.email,
      actorRole: matched.role,
      action: 'LOGIN_GAGAL',
      resourceType: 'sesi_admin',
      detail: { reason: 'sandi_tidak_cocok' },
    });
    return { ok: false, status: 401, message: genericInvalid };
  }

  recordAuditLog({
    actorUserId: matched.id,
    actorEmail: matched.email,
    actorRole: matched.role,
    action: 'LOGIN_BERHASIL',
    resourceType: 'sesi_admin',
  });

  return { ok: true, user: matched };
}

export function checkAndRecordWorkerLoginAttempt(
  clientKey: string,
  succeeded?: boolean,
): { allowed: true } | { allowed: false; retryAfterSeconds: number; message: string } {
  const cleanKey = clientKey.trim() || 'unknown';
  if (succeeded) {
    loginRateLimiter.reset(cleanKey);
    return { allowed: true };
  }
  const rate = loginRateLimiter.consume(cleanKey);
  if (!rate.allowed) {
    return {
      allowed: false,
      retryAfterSeconds: rate.retryAfterSeconds,
      message: `Terlalu banyak percobaan masuk. Coba kembali dalam ${rate.retryAfterSeconds} detik.`,
    };
  }
  return { allowed: true };
}

export function isLoginRateLimited(clientKey: string): {
  limited: boolean;
  retryAfterSeconds: number;
  message?: string;
} {
  const rate = loginRateLimiter.consume(clientKey);
  if (!rate.allowed) {
    return {
      limited: true,
      retryAfterSeconds: rate.retryAfterSeconds,
      message: `Terlalu banyak percobaan masuk. Coba kembali dalam ${rate.retryAfterSeconds} detik.`,
    };
  }
  return { limited: false, retryAfterSeconds: 0 };
}

export function listAdminUsersForSuperAdmin(): AdminUserPublic[] {
  return userStore.map(toPublicUser);
}

export function createAdminUserBySuperAdmin(params: {
  actor: AdminUserPublic;
  nama: string;
  email: string;
  password: string;
  role: PeranAdmin;
}):
  | { ok: true; user: AdminUserPublic }
  | { ok: false; status: 400 | 403 | 409; message: string } {
  if (params.actor.role !== 'super_admin') {
    return {
      ok: false,
      status: 403,
      message: 'Hanya super_admin yang berhak membuat akun admin baru.',
    };
  }

  const cleanEmail = params.email.trim().toLowerCase();
  const cleanNama = params.nama.trim();
  if (cleanNama.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return {
      ok: false,
      status: 400,
      message: 'Nama dan email pengguna harus valid.',
    };
  }

  if (!isValidAdminRole(params.role)) {
    return { ok: false, status: 400, message: 'Peran admin tidak dikenali.' };
  }

  if (params.password.length < MIN_ADMIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      status: 400,
      message: `Kata sandi minimal ${MIN_ADMIN_PASSWORD_LENGTH} karakter.`,
    };
  }

  if (userStore.some((u) => u.email === cleanEmail)) {
    return {
      ok: false,
      status: 409,
      message: 'Email tersebut sudah terdaftar pada panel admin.',
    };
  }

  const nowIso = new Date().toISOString();
  const created: AdminUserRecord = {
    id: `usr_${crypto.randomUUID()}`,
    email: cleanEmail,
    nama: cleanNama,
    passwordHash: hashPasswordScrypt(params.password),
    role: params.role,
    aktif: true,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };
  userStore.push(created);

  recordAuditLog({
    actorUserId: params.actor.id,
    actorEmail: params.actor.email,
    actorRole: params.actor.role,
    action: 'TAMBAH_PENGGUNA_ADMIN',
    resourceType: 'pengguna_admin',
    resourceId: created.id,
    detail: { roleBaru: created.role },
  });

  return { ok: true, user: toPublicUser(created) };
}

export function updateAdminUserRoleOrStatus(params: {
  actor: AdminUserPublic;
  targetUserId: string;
  role?: PeranAdmin;
  aktif?: boolean;
}):
  | { ok: true; user: AdminUserPublic }
  | { ok: false; status: 400 | 403 | 404; message: string } {
  if (params.actor.role !== 'super_admin') {
    return {
      ok: false,
      status: 403,
      message: 'Hanya super_admin yang berhak mengubah peran atau status pengguna.',
    };
  }

  const target = userStore.find((u) => u.id === params.targetUserId);
  if (!target) {
    return { ok: false, status: 404, message: 'Pengguna tidak ditemukan.' };
  }

  if (target.id === params.actor.id && params.aktif === false) {
    return {
      ok: false,
      status: 400,
      message: 'Anda tidak dapat menonaktifkan akun yang sedang dipakai.',
    };
  }

  const activeSuperAdmins = userStore.filter(
    (u) => u.role === 'super_admin' && u.aktif,
  );
  const targetIsActiveSuperAdmin =
    target.role === 'super_admin' && target.aktif;
  if (targetIsActiveSuperAdmin && activeSuperAdmins.length <= 1) {
    if (params.aktif === false) {
      return {
        ok: false,
        status: 400,
        message: 'Super Admin aktif terakhir tidak dapat dinonaktifkan.',
      };
    }
    if (params.role !== undefined && params.role !== 'super_admin') {
      return {
        ok: false,
        status: 400,
        message: 'Super Admin aktif terakhir tidak dapat diturunkan perannya.',
      };
    }
  }

  if (params.role !== undefined) {
    if (!isValidAdminRole(params.role)) {
      return { ok: false, status: 400, message: 'Peran target tidak valid.' };
    }
    target.role = params.role;
  }
  if (params.aktif !== undefined) {
    target.aktif = params.aktif;
    if (!params.aktif) {
      // Revoke active sessions immediately on deactivation
      for (const s of sessionStore) {
        if (s.userId === target.id && !s.revokedAtIso) {
          s.revokedAtIso = new Date().toISOString();
          revokedSessionIds.add(s.id);
        }
      }
    }
  }
  target.updatedAtIso = new Date().toISOString();

  recordAuditLog({
    actorUserId: params.actor.id,
    actorEmail: params.actor.email,
    actorRole: params.actor.role,
    action: 'UBAH_PERAN_PENGGUNA',
    resourceType: 'pengguna_admin',
    resourceId: target.id,
    detail: { role: target.role, aktif: target.aktif },
  });

  return { ok: true, user: toPublicUser(target) };
}

export function updateAdminUserDetails(params: {
  actor: AdminUserPublic;
  targetUserId: string;
  nama?: string;
  role?: PeranAdmin;
  aktif?: boolean;
  newPassword?: string;
}):
  | { ok: true; user: AdminUserPublic }
  | { ok: false; status: 400 | 403 | 404; message: string } {
  if (params.actor.role !== 'super_admin') {
    return {
      ok: false,
      status: 403,
      message: 'Hanya super_admin yang berhak mengubah data akun pengguna.',
    };
  }

  const target = userStore.find((u) => u.id === params.targetUserId);
  if (!target) {
    return { ok: false, status: 404, message: 'Pengguna tidak ditemukan.' };
  }

  if (target.id === params.actor.id && params.aktif === false) {
    return {
      ok: false,
      status: 400,
      message: 'Anda tidak dapat menonaktifkan akun yang sedang dipakai.',
    };
  }

  const activeSuperAdmins = userStore.filter(
    (u) => u.role === 'super_admin' && u.aktif,
  );
  const targetIsActiveSuperAdmin =
    target.role === 'super_admin' && target.aktif;
  if (targetIsActiveSuperAdmin && activeSuperAdmins.length <= 1) {
    if (params.aktif === false) {
      return {
        ok: false,
        status: 400,
        message: 'Super Admin aktif terakhir tidak dapat dinonaktifkan.',
      };
    }
    if (params.role !== undefined && params.role !== 'super_admin') {
      return {
        ok: false,
        status: 400,
        message: 'Super Admin aktif terakhir tidak dapat diturunkan perannya.',
      };
    }
  }

  if (params.nama !== undefined) {
    const cleanNama = params.nama.trim();
    if (cleanNama.length < 2 || cleanNama.length > 100) {
      return {
        ok: false,
        status: 400,
        message: 'Nama lengkap wajib terdiri dari 2 hingga 100 karakter.',
      };
    }
    target.nama = cleanNama;
  }

  if (params.role !== undefined) {
    if (!isValidAdminRole(params.role)) {
      return { ok: false, status: 400, message: 'Peran target tidak valid.' };
    }
    target.role = params.role;
  }

  if (params.aktif !== undefined) {
    target.aktif = params.aktif;
    if (!params.aktif) {
      for (const s of sessionStore) {
        if (s.userId === target.id && !s.revokedAtIso) {
          s.revokedAtIso = new Date().toISOString();
          revokedSessionIds.add(s.id);
        }
      }
    }
  }

  let passwordChanged = false;
  if (params.newPassword && params.newPassword.length > 0) {
    if (params.newPassword.length < MIN_ADMIN_PASSWORD_LENGTH) {
      return {
        ok: false,
        status: 400,
        message: `Kata sandi baru minimal ${MIN_ADMIN_PASSWORD_LENGTH} karakter.`,
      };
    }
    if (params.newPassword.length > 128) {
      return {
        ok: false,
        status: 400,
        message: 'Kata sandi baru maksimal 128 karakter.',
      };
    }
    target.passwordHash = hashPasswordScrypt(params.newPassword);
    passwordChanged = true;
  }

  target.updatedAtIso = new Date().toISOString();

  recordAuditLog({
    actorUserId: params.actor.id,
    actorEmail: params.actor.email,
    actorRole: params.actor.role,
    action: 'UBAH_PROFIL_PENGGUNA',
    resourceType: 'pengguna_admin',
    resourceId: target.id,
    detail: {
      role: target.role,
      aktif: target.aktif,
      sandiDiubah: passwordChanged,
    },
  });

  return { ok: true, user: toPublicUser(target) };
}

export function removeAdminUserFromLocalCache(targetUserId: string): boolean {
  const idx = userStore.findIndex((u) => u.id === targetUserId);
  if (idx === -1) return false;
  const nowIso = new Date().toISOString();
  for (const s of sessionStore) {
    if (s.userId === targetUserId && !s.revokedAtIso) {
      s.revokedAtIso = nowIso;
      revokedSessionIds.add(s.id);
    }
  }
  userStore.splice(idx, 1);
  return true;
}

export function deleteAdminUserBySuperAdmin(params: {
  actor: AdminUserPublic;
  targetUserId: string;
}):
  | { ok: true; deletedUser: AdminUserPublic }
  | { ok: false; status: 400 | 403 | 404; message: string } {
  if (params.actor.role !== 'super_admin') {
    return {
      ok: false,
      status: 403,
      message: 'Hanya super_admin yang berhak menghapus akun pengguna.',
    };
  }

  const target = userStore.find((u) => u.id === params.targetUserId);
  if (!target) {
    return { ok: false, status: 404, message: 'Pengguna tidak ditemukan.' };
  }

  if (target.id === params.actor.id) {
    return {
      ok: false,
      status: 400,
      message: 'Anda tidak dapat menghapus akun yang sedang dipakai.',
    };
  }

  const activeSuperAdmins = userStore.filter(
    (u) => u.role === 'super_admin' && u.aktif,
  );
  if (
    target.role === 'super_admin' &&
    target.aktif &&
    activeSuperAdmins.length <= 1
  ) {
    return {
      ok: false,
      status: 400,
      message: 'Super Admin aktif terakhir tidak dapat dihapus.',
    };
  }

  const snapshot = toPublicUser(target);
  removeAdminUserFromLocalCache(target.id);

  recordAuditLog({
    actorUserId: params.actor.id,
    actorEmail: params.actor.email,
    actorRole: params.actor.role,
    action: 'HAPUS_PENGGUNA_ADMIN',
    resourceType: 'pengguna_admin',
    resourceId: snapshot.id,
    detail: { email: snapshot.email, role: snapshot.role },
  });

  return { ok: true, deletedUser: snapshot };
}

export function updateOwnAdminProfile(params: {
  actorUserId: string;
  actorEmail: string;
  nama: string;
}):
  | { ok: true; user: AdminUserPublic; persistedInLocalStore: boolean }
  | { ok: false; status: 400 | 403 | 404; message: string } {
  const cleanNama = params.nama.trim();
  if (cleanNama.length < 2 || cleanNama.length > 100) {
    return {
      ok: false,
      status: 400,
      message: 'Nama tampilan wajib terdiri dari 2 hingga 100 karakter.',
    };
  }

  const cleanEmail = params.actorEmail.trim().toLowerCase();
  const target = userStore.find(
    (u) => u.id === params.actorUserId || u.email === cleanEmail,
  );
  if (!target) {
    return {
      ok: false,
      status: 404,
      message: 'Data akun lokal tidak ditemukan untuk diperbarui.',
    };
  }
  if (!target.aktif) {
    return {
      ok: false,
      status: 403,
      message: 'Akun sedang nonaktif sehingga profil tidak dapat diubah.',
    };
  }

  target.nama = cleanNama;
  target.updatedAtIso = new Date().toISOString();

  recordAuditLog({
    actorUserId: target.id,
    actorEmail: target.email,
    actorRole: target.role,
    action: 'UBAH_PROFIL_SENDIRI',
    resourceType: 'pengguna_admin',
    resourceId: target.id,
    detail: { namaDiperbarui: true },
  });

  return {
    ok: true,
    user: toPublicUser(target),
    persistedInLocalStore: true,
  };
}

export function changeOwnAdminPassword(params: {
  actorUserId: string;
  actorEmail: string;
  currentPassword: string;
  newPassword: string;
}):
  | { ok: true; user: AdminUserPublic; updatedAtIso: string }
  | { ok: false; status: 400 | 401 | 403 | 404; message: string } {
  const current = String(params.currentPassword ?? '');
  const next = String(params.newPassword ?? '');

  if (!current) {
    return {
      ok: false,
      status: 400,
      message: 'Kata sandi saat ini wajib diisi.',
    };
  }
  if (next.length < MIN_ADMIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      status: 400,
      message: `Kata sandi baru minimal ${MIN_ADMIN_PASSWORD_LENGTH} karakter.`,
    };
  }
  if (next.length > 128) {
    return {
      ok: false,
      status: 400,
      message: 'Kata sandi baru maksimal 128 karakter.',
    };
  }
  if (next === current) {
    return {
      ok: false,
      status: 400,
      message: 'Kata sandi baru harus berbeda dari kata sandi saat ini.',
    };
  }

  const cleanEmail = params.actorEmail.trim().toLowerCase();
  const target = userStore.find(
    (u) => u.id === params.actorUserId || u.email === cleanEmail,
  );
  if (!target) {
    return {
      ok: false,
      status: 404,
      message:
        'Akun ini dikelola penuh oleh Cloudflare Worker D1. Endpoint ganti kata sandi Worker belum tersedia.',
    };
  }
  if (!target.aktif) {
    return {
      ok: false,
      status: 403,
      message: 'Akun sedang nonaktif.',
    };
  }

  if (!verifyPasswordHash(current, target.passwordHash)) {
    recordAuditLog({
      actorUserId: target.id,
      actorEmail: target.email,
      actorRole: target.role,
      action: 'GANTI_SANDI_GAGAL',
      resourceType: 'pengguna_admin',
      resourceId: target.id,
      detail: { reason: 'sandi_lama_tidak_cocok' },
    });
    return {
      ok: false,
      status: 401,
      message: 'Kata sandi saat ini tidak cocok.',
    };
  }

  const nowIso = new Date().toISOString();
  target.passwordHash = hashPasswordScrypt(next);
  target.updatedAtIso = nowIso;

  recordAuditLog({
    actorUserId: target.id,
    actorEmail: target.email,
    actorRole: target.role,
    action: 'GANTI_SANDI_BERHASIL',
    resourceType: 'pengguna_admin',
    resourceId: target.id,
  });

  return {
    ok: true,
    user: toPublicUser(target),
    updatedAtIso: nowIso,
  };
}

export function resetAdminAuthStoreForTest(): void {
  userStore.length = 0;
  sessionStore.length = 0;
  revokedSessionIds.clear();
  loginRateLimiter.reset();
}
