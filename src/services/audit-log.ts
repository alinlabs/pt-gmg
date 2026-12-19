import crypto from 'node:crypto';
import type { PeranAdmin } from '@/types/domain';

export interface AuditLogEntry {
  id: string;
  actorUserId: string | null;
  actorEmail: string | null;
  actorRole: PeranAdmin | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  detail: Record<string, string | number | boolean | null>;
  createdAtIso: string;
}

const SENSITIVE_KEY_PATTERN =
  /password|passcode|token|secret|authorization|cookie|hash/i;

function sanitizeAuditDetail(
  rawDetail?: Record<string, unknown>,
): Record<string, string | number | boolean | null> {
  if (!rawDetail) return {};
  const clean: Record<string, string | number | boolean | null> = {};
  for (const [key, val] of Object.entries(rawDetail)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      continue;
    }
    if (
      val === null ||
      typeof val === 'string' ||
      typeof val === 'number' ||
      typeof val === 'boolean'
    ) {
      clean[key] =
        typeof val === 'string' && val.length > 200 ? val.slice(0, 200) : val;
    }
  }
  return clean;
}

const globalForAudit = globalThis as unknown as {
  __gmgAuditLogs?: AuditLogEntry[];
};

const auditStore: AuditLogEntry[] = (globalForAudit.__gmgAuditLogs ??= []);

export function recordAuditLog(params: {
  actorUserId?: string | null;
  actorEmail?: string | null;
  actorRole?: PeranAdmin | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  detail?: Record<string, unknown>;
}): AuditLogEntry {
  const entry: AuditLogEntry = {
    id: `aud_${crypto.randomUUID()}`,
    actorUserId: params.actorUserId ?? null,
    actorEmail: params.actorEmail ?? null,
    actorRole: params.actorRole ?? null,
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId ?? null,
    detail: sanitizeAuditDetail(params.detail),
    createdAtIso: new Date().toISOString(),
  };

  auditStore.unshift(entry);
  if (auditStore.length > 500) {
    auditStore.length = 500;
  }

  return entry;
}

export function listAuditLogs(limit = 100): AuditLogEntry[] {
  return auditStore.slice(0, Math.max(1, limit));
}

export function clearAuditLogsForTest(): void {
  auditStore.length = 0;
}
