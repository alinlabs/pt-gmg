import crypto from 'node:crypto';
import { recordAuditLog } from '@/services/audit-log';
import { SlidingWindowRateLimiter } from '@/services/rate-limit';
import type { PeranAdmin } from '@/types/domain';

export const ADMIN_SESSION_COOKIE_NAME = 'gmg_admin_session';
export const MIN_ADMIN_PASSWORD_LENGTH = 12;
const SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 jam

const VALID_ROLES: readonly PeranAdmin[] = [
  'viewer',
  'editor',
  'admin',
  'super_admin',
];

export type AdminPermissionAction =
  | 'dashboard:view'
  | 'berita:read'
  | 'berita:write_draft'
  | 'berita:publish'
  | 'portofolio:read'
  | 'portofolio:write'
  | 'portofolio:publish'
  | 'media:read_public'
  | 'media:upload_public'
  | 'media:access_private'
  | 'kontak:read'
  | 'audit:read'
  | 'users:manage'
  | 'settings:manage'
  | 'crm:read_own'
  | 'crm:read_all'
  | 'crm:write'
  | 'pricing:submit'
  | 'pricing:approve'
  | 'finance:read'
  | 'finance:write'
  | 'operations:read'
  | 'operations:write'
  | 'notes:read'
  | 'notes:write'
  | 'filing:read'
  | 'filing:write';

const ROLE_PERMISSIONS: Record<PeranAdmin, ReadonlySet<AdminPermissionAction>> = {
  viewer: new Set([
    'dashboard:view',
    'berita:read',
    'portofolio:read',
    'media:read_public',
    'operations:read',
    'notes:read',
    'filing:read',
  ]),
  editor: new Set([
    'dashboard:view',
    'berita:read',
    'berita:write_draft',
    'portofolio:read',
    'portofolio:write',
    'media:read_public',
    'media:upload_public',
    'crm:read_own',
    'crm:write',
    'pricing:submit',
    'operations:read',
    'notes:read',
    'notes:write',
    'filing:read',
    'filing:write',
  ]),
  admin: new Set([
    'dashboard:view',
    'berita:read',
    'berita:write_draft',
    'berita:publish',
    'portofolio:read',
    'portofolio:write',
    'portofolio:publish',
    'media:read_public',
    'media:upload_public',
    'media:access_private',
    'kontak:read',
    'audit:read',
    'crm:read_own',
    'crm:read_all',
    'crm:write',
    'pricing:submit',
    'pricing:approve',
    'finance:read',
    'finance:write',
    'operations:read',
    'operations:write',
    'notes:read',
    'notes:write',
    'filing:read',
    'filing:write',
  ]),
  super_admin: new Set([
    'dashboard:view',
    'berita:read',
    'berita:write_draft',
    'berita:publish',
    'portofolio:read',
    'portofolio:write',
    'portofolio:publish',
    'media:read_public',
    'media:upload_public',
    'media:access_private',
    'kontak:read',
    'audit:read',
    'users:manage',
    'settings:manage',
    'crm:read_own',
    'crm:read_all',
    'crm:write',
    'pricing:submit',
    'pricing:approve',
    'finance:read',
    'finance:write',
    'operations:read',
    'operations:write',
    'notes:read',
    'notes:write',
    'filing:read',
    'filing:write',
  ]),
};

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

export interface AdminUserPublic {
  id: string;
  email: string;
  nama: string;
  role: PeranAdmin;
  aktif: boolean;
  createdAtIso: string;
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
}

const globalAuthStore = globalThis as unknown as {
  __gmgEphemeralSessionSecret?: Buffer;
  __gmgAdminUsers?: AdminUserRecord[];
  __gmgAdminSessions?: AdminSessionRecord[];
  __gmgLoginLimiter?: SlidingWindowRateLimiter;
};

const userStore: AdminUserRecord[] = (globalAuthStore.__gmgAdminUsers ??= []);
const sessionStore: AdminSessionRecord[] =
  (globalAuthStore.__gmgAdminSessions ??= []);
const loginRateLimiter: SlidingWindowRateLimiter =
  (globalAuthStore.__gmgLoginLimiter ??= new SlidingWindowRateLimiter(
    8,
    15 * 60 * 1000,
  ));

function getSessionSigningKey(): Buffer {
  const configured =
    typeof process !== 'undefined'
      ? process.env?.SESSION_SECRET?.trim()
      : undefined;
  if (configured && configured.length >= 16) {
    return crypto.createHash('sha256').update(configured).digest();
  }
  if (!globalAuthStore.__gmgEphemeralSessionSecret) {
    globalAuthStore.__gmgEphemeralSessionSecret = crypto.randomBytes(32);
  }
  return globalAuthStore.__gmgEphemeralSessionSecret;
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

export function isValidAdminRole(role: unknown): role is PeranAdmin {
  return typeof role === 'string' && VALID_ROLES.includes(role as PeranAdmin);
}

export function canPerformAdminAction(
  userOrRole: Pick<AdminUserPublic, 'role' | 'aktif'> | PeranAdmin | null | undefined,
  action: AdminPermissionAction,
): boolean {
  if (!userOrRole) return false;

  if (typeof userOrRole === 'string') {
    if (!isValidAdminRole(userOrRole)) return false;
    return ROLE_PERMISSIONS[userOrRole].has(action);
  }

  if (!userOrRole.aktif || !isValidAdminRole(userOrRole.role)) {
    return false;
  }

  return ROLE_PERMISSIONS[userOrRole.role].has(action);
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

function signSessionToken(rawToken: string): string {
  const hmac = crypto
    .createHmac('sha256', getSessionSigningKey())
    .update(rawToken)
    .digest('hex');
  return `${rawToken}.${hmac}`;
}

function verifySignedSessionToken(cookieVal: string): string | null {
  const dotIdx = cookieVal.indexOf('.');
  if (dotIdx <= 0) return null;
  const rawToken = cookieVal.slice(0, dotIdx);
  const sigHex = cookieVal.slice(dotIdx + 1);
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
    return rawToken;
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
      map.set(key, decodeURIComponent(val));
    }
  }
  return map;
}

export function isHttpsRequest(request: Request): boolean {
  const proto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  if (proto) {
    return proto.toLowerCase() === 'https';
  }
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function buildSessionSetCookieHeader(
  signedValue: string,
  request: Request,
  maxAgeSeconds = SESSION_TTL_SECONDS,
): string {
  const https = isHttpsRequest(request);
  const base = `${ADMIN_SESSION_COOKIE_NAME}=${encodeURIComponent(signedValue)}; Path=/; HttpOnly; Max-Age=${maxAgeSeconds}`;
  return https
    ? `${base}; Secure; SameSite=None; Partitioned`
    : `${base}; SameSite=Lax`;
}

export function buildClearSessionCookieHeader(request: Request): string {
  const https = isHttpsRequest(request);
  const base = `${ADMIN_SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0`;
  return https
    ? `${base}; Secure; SameSite=None; Partitioned`
    : `${base}; SameSite=Lax`;
}

export function createSessionForUser(
  user: AdminUserRecord,
  request: Request,
): { signedCookieHeader: string; session: VerifiedAdminSession } {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const now = Date.now();
  const sessionId = `ses_${crypto.randomUUID()}`;

  sessionStore.push({
    id: sessionId,
    userId: user.id,
    tokenHash,
    expiresAtMs: now + SESSION_TTL_SECONDS * 1000,
    revokedAtIso: null,
    createdAtIso: new Date(now).toISOString(),
  });

  const signedVal = signSessionToken(rawToken);
  return {
    signedCookieHeader: buildSessionSetCookieHeader(signedVal, request),
    session: {
      sessionId,
      user: toPublicUser(user),
    },
  };
}

export function verifyAdminSessionFromRequest(
  request: Request,
): VerifiedAdminSession | null {
  const cookies = parseCookies(request.headers.get('cookie'));
  const rawCookie = cookies.get(ADMIN_SESSION_COOKIE_NAME);
  if (!rawCookie) return null;

  const rawToken = verifySignedSessionToken(rawCookie);
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const session = sessionStore.find((item) => item.tokenHash === tokenHash);
  if (!session) return null;
  if (session.revokedAtIso !== null) return null;
  if (session.expiresAtMs <= Date.now()) return null;

  const user = userStore.find((u) => u.id === session.userId);
  if (!user || !user.aktif || !isValidAdminRole(user.role)) {
    return null;
  }

  return {
    sessionId: session.id,
    user: toPublicUser(user),
  };
}

export function revokeAdminSession(request: Request): string {
  const verified = verifyAdminSessionFromRequest(request);
  if (verified) {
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
  return buildClearSessionCookieHeader(request);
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

  if (!verifyPasswordScrypt(params.password, matched.passwordHash)) {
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

export function ensureDevAdminSessionUser():
  | { ok: true; user: AdminUserRecord }
  | { ok: false; status: 403; message: string } {
  const isProduction =
    typeof process !== 'undefined' && process.env?.NODE_ENV === 'production';
  if (isProduction) {
    return {
      ok: false,
      status: 403,
      message: 'Akses langsung mode development tidak tersedia pada lingkungan produksi.',
    };
  }

  let target = userStore.find((u) => u.role === 'super_admin' && u.aktif);
  if (!target) {
    const nowIso = new Date().toISOString();
    target = {
      id: `usr_dev_${crypto.randomUUID()}`,
      email: 'direktur@pt-gmg.com',
      nama: 'Harry Manaek Gultom (Mode Dev)',
      passwordHash: hashPasswordScrypt(crypto.randomBytes(24).toString('hex')),
      role: 'super_admin',
      aktif: true,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };
    userStore.push(target);
  }

  recordAuditLog({
    actorUserId: target.id,
    actorEmail: target.email,
    actorRole: target.role,
    action: 'DEV_QUICK_LOGIN',
    resourceType: 'sesi_admin',
    detail: { env: 'development' },
  });

  return { ok: true, user: target };
}

export function isAdminBypassAllowed(): boolean {
  if (typeof process === 'undefined') return true;
  return process.env?.DISABLE_ADMIN_BYPASS?.trim().toLowerCase() !== 'true';
}

export function ensureBypassAdminSessionUser():
  | { ok: true; user: AdminUserRecord }
  | { ok: false; status: 403; message: string } {
  if (!isAdminBypassAllowed()) {
    return {
      ok: false,
      status: 403,
      message: 'Akses bypass langsung dinonaktifkan oleh konfigurasi server.',
    };
  }

  let target = userStore.find((u) => u.role === 'super_admin' && u.aktif);
  if (!target) {
    const nowIso = new Date().toISOString();
    target = {
      id: `usr_bypass_${crypto.randomUUID()}`,
      email: 'direktur@pt-gmg.com',
      nama: 'Harry Manaek Gultom',
      passwordHash: hashPasswordScrypt(crypto.randomBytes(24).toString('hex')),
      role: 'super_admin',
      aktif: true,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };
    userStore.push(target);
  }

  recordAuditLog({
    actorUserId: target.id,
    actorEmail: target.email,
    actorRole: target.role,
    action: 'BYPASS_URL_LOGIN',
    resourceType: 'sesi_admin',
    detail: { mode: 'query_bypass' },
  });

  return { ok: true, user: target };
}

export function resetAdminAuthStoreForTest(): void {
  userStore.length = 0;
  sessionStore.length = 0;
  loginRateLimiter.reset();
}
