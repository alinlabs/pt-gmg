import type { PeranAdmin } from '@/types/domain';

export const MIN_ADMIN_PASSWORD_LENGTH = 12;

export const VALID_ADMIN_ROLES: readonly PeranAdmin[] = [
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

export interface AdminUserPublic {
  id: string;
  email: string;
  nama: string;
  role: PeranAdmin;
  aktif: boolean;
  createdAtIso: string;
}

export function isValidAdminRole(role: unknown): role is PeranAdmin {
  return typeof role === 'string' && VALID_ADMIN_ROLES.includes(role as PeranAdmin);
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
