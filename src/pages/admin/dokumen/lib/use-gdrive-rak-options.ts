import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminFetch } from '@/lib/keamanan/admin-session-client';
import {
  buildRakFolderOptions,
  extractUniqueCategoriesFromItems,
  mergeRakFolderLists,
  resolveDefaultRakFolder,
  sanitizeRakFolderName,
  type RakFolderOption,
} from '@/lib/utilitas/dokumen-rak';
import {
  loadCachedGdriveRemoteRaks,
  loadOrSeedFilingDocs,
  loadSavedGdriveCustomRaks,
  rememberGdriveCustomRak,
  saveCachedGdriveRemoteRaks,
} from '@/services/local-portal-db';
import type { DokumenFilingRecord } from '@/types/blueprint';

interface UseGdriveRakOptionsParams {
  appsScriptConfigured: boolean;
  seedDocs?: readonly DokumenFilingRecord[];
  liveDocs?: readonly DokumenFilingRecord[];
}

export interface UseGdriveRakOptionsResult {
  rakOptions: RakFolderOption[];
  defaultRak: string;
  isSyncing: boolean;
  remoteSynced: boolean;
  rootFolderName?: string;
  rememberRak: (rak: string) => Promise<void>;
}

export function useGdriveRakOptions({
  appsScriptConfigured,
  seedDocs,
  liveDocs,
}: UseGdriveRakOptionsParams): UseGdriveRakOptionsResult {
  const [customFolders, setCustomFolders] = useState<string[]>([]);
  const [docFolders, setDocFolders] = useState<string[]>([]);
  const [remoteDocFolders, setRemoteDocFolders] = useState<string[]>([]);
  const [remoteState, setRemoteState] = useState<{
    synced: boolean;
    folders: string[];
    hasRootFiles: boolean;
    rootFolderName?: string;
  }>({
    synced: false,
    folders: [],
    hasRootFiles: false,
  });
  const [isSyncing, setIsSyncing] = useState(appsScriptConfigured);

  useEffect(() => {
    let active = true;

    async function hydrate() {
      const [savedCustom, cachedRemote, storedDocs] = await Promise.all([
        loadSavedGdriveCustomRaks(),
        loadCachedGdriveRemoteRaks(),
        loadOrSeedFilingDocs(seedDocs ?? []),
      ]);
      if (!active) return;

      setCustomFolders(savedCustom);
      setDocFolders(extractUniqueCategoriesFromItems(storedDocs));
      setRemoteDocFolders(
        extractUniqueCategoriesFromItems(
          storedDocs.filter((doc) => doc.sumber === 'google_apps_script'),
        ),
      );

      if (appsScriptConfigured && cachedRemote.synced) {
        setRemoteState({
          synced: true,
          folders: cachedRemote.folders,
          hasRootFiles: Boolean(cachedRemote.hasRootFiles),
          rootFolderName: cachedRemote.rootFolderName,
        });
      }

      if (!appsScriptConfigured) {
        setIsSyncing(false);
        return;
      }

      try {
        const res = await adminFetch('/api/admin/gdrive-apps-script', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'list_folders' }),
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          configured?: boolean;
          folders?: string[];
          hasRootFiles?: boolean;
          rootFolderName?: string;
        } | null;

        if (!active) return;
        if (res.ok && data?.ok && Array.isArray(data.folders)) {
          const saved = await saveCachedGdriveRemoteRaks({
            folders: data.folders,
            hasRootFiles: data.hasRootFiles,
            rootFolderName: data.rootFolderName,
          });
          if (!active) return;
          setRemoteState({
            synced: true,
            folders: saved.folders,
            hasRootFiles: Boolean(saved.hasRootFiles),
            rootFolderName: saved.rootFolderName,
          });
        }
      } catch {
        // Biarkan memakai cache folder G-Drive terakhir jika koneksi sementara gagal
      } finally {
        if (active) setIsSyncing(false);
      }
    }

    hydrate();
    return () => {
      active = false;
    };
  }, [appsScriptConfigured, seedDocs]);

  const liveDocCategories = useMemo(
    () => (liveDocs ? extractUniqueCategoriesFromItems(liveDocs) : []),
    [liveDocs],
  );
  const liveRemoteDocCategories = useMemo(
    () =>
      liveDocs
        ? extractUniqueCategoriesFromItems(
            liveDocs.filter((doc) => doc.sumber === 'google_apps_script'),
          )
        : [],
    [liveDocs],
  );

  const rakOptions = useMemo(() => {
    const useRemote = appsScriptConfigured && remoteState.synced;
    const effectiveDocCategories = useRemote
      ? mergeRakFolderLists(remoteDocFolders, liveRemoteDocCategories)
      : mergeRakFolderLists(docFolders, liveDocCategories);
    return buildRakFolderOptions({
      remoteSynced: useRemote,
      remoteFolders: remoteState.folders,
      hasRemoteRootFiles: remoteState.hasRootFiles,
      customFolders,
      docCategories: effectiveDocCategories,
    });
  }, [
    appsScriptConfigured,
    remoteState,
    remoteDocFolders,
    liveRemoteDocCategories,
    docFolders,
    liveDocCategories,
    customFolders,
  ]);

  const defaultRak = useMemo(
    () => resolveDefaultRakFolder(rakOptions, 'Umum'),
    [rakOptions],
  );

  const rememberRak = useCallback(async (rawRak: string) => {
    const clean = sanitizeRakFolderName(rawRak);
    if (!clean) return;
    const next = await rememberGdriveCustomRak(clean);
    setCustomFolders(next);
    setRemoteState((prev) => {
      if (!prev.synced) return prev;
      const merged = mergeRakFolderLists(prev.folders, [clean]);
      return { ...prev, folders: merged };
    });
  }, []);

  return {
    rakOptions,
    defaultRak,
    isSyncing,
    remoteSynced: appsScriptConfigured && remoteState.synced,
    rootFolderName: remoteState.rootFolderName,
    rememberRak,
  };
}
