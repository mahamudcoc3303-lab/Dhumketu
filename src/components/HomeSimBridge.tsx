import React, { useEffect, useState } from 'react';
import {
  HomeSimFolderRecord,
  parseHomeSimFoldersFromSettings,
} from '../utils/homeSimFolderHelper';
import {
  deleteHomeSimFolder,
  fetchHomeSimFolders,
} from '../appsScriptHomeSim';
import {
  requestAdminLoginSheet,
  seedMainLibrarySettingsCache,
  subscribeAppsScriptAuth,
} from '../appsScriptExam';
import {
  HomeScriptFolderKind,
  HomeScriptFolderRecord,
  parseHomeScriptFoldersFromSettings,
} from '../utils/homeScriptFolderHelper';
import {
  deleteHomeScriptFolder,
  fetchHomeScriptFolders,
} from '../appsScriptHomeScript';
import {
  HomeLibraryParentOption,
  HomeSimFolderModal,
} from './HomeSimFolderModal';
import { HomeSimFolderOverlay } from './HomeSimFolderOverlay';
import { HomeScriptFolderModal } from './HomeScriptFolderModal';
import { HomeFileFolderOverlay } from './HomeFileFolderOverlay';
import { HomeExamFolderOverlay } from './HomeExamFolderOverlay';
import { AppsScriptCodesModal } from './AppsScriptCodesModal';

function readInitialLang(): 'bn' | 'en' {
  try {
    return localStorage.getItem('libLang') === 'en' ? 'en' : 'bn';
  } catch {
    return 'bn';
  }
}

export const HomeSimBridge: React.FC = () => {
  const [lang, setLang] = useState<'bn' | 'en'>(readInitialLang);
  const [isAdmin, setIsAdmin] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<HomeSimFolderRecord | null>(null);
  const [defaultParentId, setDefaultParentId] = useState('');
  const [parentOptions, setParentOptions] = useState<HomeLibraryParentOption[]>([]);

  const [activeFolder, setActiveFolder] = useState<HomeSimFolderRecord | null>(null);

  const [scriptModalOpen, setScriptModalOpen] = useState(false);
  const [editingScriptFolder, setEditingScriptFolder] =
    useState<HomeScriptFolderRecord | null>(null);
  const [scriptDefaultKind, setScriptDefaultKind] =
    useState<HomeScriptFolderKind>('pdf');
  const [scriptDefaultParentId, setScriptDefaultParentId] = useState('');
  const [scriptParentOptions, setScriptParentOptions] = useState<
    HomeLibraryParentOption[]
  >([]);
  const [activeScriptFolder, setActiveScriptFolder] =
    useState<HomeScriptFolderRecord | null>(null);
  const [codesModalOpen, setCodesModalOpen] = useState(false);

  useEffect(() => {
    const unsub = subscribeAppsScriptAuth((auth) => {
      setIsAdmin(auth.isAdmin);
    });
    return unsub;
  }, []);

  useEffect(() => {
    void fetchHomeSimFolders();
    void fetchHomeScriptFolders();
  }, []);

  useEffect(() => {
    const onStateChange = (evt: Event) => {
      const detail = (evt as CustomEvent<{ lang?: 'bn' | 'en' }>).detail;
      if (detail?.lang === 'bn' || detail?.lang === 'en') {
        setLang(detail.lang);
      } else {
        setLang(readInitialLang());
      }
    };

    const onSettingsLoaded = (evt: Event) => {
      const settings = (evt as CustomEvent<{ settings?: Record<string, unknown> }>).detail?.settings;
      if (settings) {
        seedMainLibrarySettingsCache(settings);
        const parsed = parseHomeSimFoldersFromSettings(settings);
        window.dispatchEvent(
          new CustomEvent('lib:home-sim-folders-change', { detail: { folders: parsed, fromFallback: false } })
        );
        const parsedScript = parseHomeScriptFoldersFromSettings(settings);
        window.dispatchEvent(
          new CustomEvent('lib:home-script-folders-change', {
            detail: { folders: parsedScript, fromFallback: false },
          })
        );
      }
    };

    const onOpenCreator = (evt: Event) => {
      const detail = (
        evt as CustomEvent<{
          editingFolder?: HomeSimFolderRecord | null;
          defaultParentId?: string;
          parentOptions?: HomeLibraryParentOption[];
        }>
      ).detail;
      setEditingFolder(detail?.editingFolder || null);
      setDefaultParentId(detail?.defaultParentId || '');
      setParentOptions(
        detail?.parentOptions && detail.parentOptions.length > 0
          ? detail.parentOptions
          : [{ id: '', label: readInitialLang() === 'bn' ? 'হোম (মূল তালিকা)' : 'Home (Root)' }]
      );
      setModalOpen(true);
    };

    const onOpenFolder = (evt: Event) => {
      const folder = (evt as CustomEvent<{ folder?: HomeSimFolderRecord }>).detail?.folder;
      if (folder && folder.appsScriptUrl) {
        setActiveScriptFolder(null);
        setActiveFolder(folder);
      }
    };

    const onDeleteFolder = async (evt: Event) => {
      const folder = (evt as CustomEvent<{ folder?: HomeSimFolderRecord }>).detail?.folder;
      if (!folder?.id) return;
      try {
        await deleteHomeSimFolder(folder.id);
        setActiveFolder((prev) => (prev?.id === folder.id ? null : prev));
      } catch (err) {
        window.dispatchEvent(
          new CustomEvent('lib:home-sim-toast', {
            detail: {
              message: err instanceof Error ? err.message : 'Failed to remove simulation folder.',
              kind: 'error',
            },
          })
        );
      }
    };

    const onOpenScriptCreator = (evt: Event) => {
      const detail = (
        evt as CustomEvent<{
          editingFolder?: HomeScriptFolderRecord | null;
          defaultKind?: HomeScriptFolderKind;
          defaultParentId?: string;
          parentOptions?: HomeLibraryParentOption[];
        }>
      ).detail;
      setEditingScriptFolder(detail?.editingFolder || null);
      setScriptDefaultKind(detail?.defaultKind || detail?.editingFolder?.kind || 'pdf');
      setScriptDefaultParentId(detail?.defaultParentId || '');
      setScriptParentOptions(
        detail?.parentOptions && detail.parentOptions.length > 0
          ? detail.parentOptions
          : [{ id: '', label: readInitialLang() === 'bn' ? 'হোম (মূল তালিকা)' : 'Home (Root)' }]
      );
      setScriptModalOpen(true);
    };

    const onOpenScriptFolder = (evt: Event) => {
      const folder = (evt as CustomEvent<{ folder?: HomeScriptFolderRecord }>).detail?.folder;
      if (folder && folder.appsScriptUrl) {
        setActiveFolder(null);
        setActiveScriptFolder(folder);
      }
    };

    const onDeleteScriptFolder = async (evt: Event) => {
      const folder = (evt as CustomEvent<{ folder?: HomeScriptFolderRecord }>).detail?.folder;
      if (!folder?.id) return;
      try {
        await deleteHomeScriptFolder(folder.id);
        setActiveScriptFolder((prev) => (prev?.id === folder.id ? null : prev));
      } catch (err) {
        window.dispatchEvent(
          new CustomEvent('lib:home-sim-toast', {
            detail: {
              message: err instanceof Error ? err.message : 'Failed to remove folder.',
              kind: 'error',
            },
          })
        );
      }
    };

    const onOpenCodesModal = async () => {
      if (!isAdmin) {
        const ok = await requestAdminLoginSheet();
        if (!ok) return;
      }
      setCodesModalOpen(true);
    };

    window.addEventListener('lib:statechange', onStateChange);
    window.addEventListener('lib:settings-loaded', onSettingsLoaded);
    window.addEventListener('lib:open-home-sim-folder-creator', onOpenCreator);
    window.addEventListener('lib:open-home-sim-folder', onOpenFolder);
    window.addEventListener('lib:delete-home-sim-folder', onDeleteFolder);
    window.addEventListener('lib:open-home-script-folder-creator', onOpenScriptCreator);
    window.addEventListener('lib:open-home-script-folder', onOpenScriptFolder);
    window.addEventListener('lib:delete-home-script-folder', onDeleteScriptFolder);
    window.addEventListener('lib:open-apps-script-codes', onOpenCodesModal);
    return () => {
      window.removeEventListener('lib:statechange', onStateChange);
      window.removeEventListener('lib:settings-loaded', onSettingsLoaded);
      window.removeEventListener('lib:open-home-sim-folder-creator', onOpenCreator);
      window.removeEventListener('lib:open-home-sim-folder', onOpenFolder);
      window.removeEventListener('lib:delete-home-sim-folder', onDeleteFolder);
      window.removeEventListener('lib:open-home-script-folder-creator', onOpenScriptCreator);
      window.removeEventListener('lib:open-home-script-folder', onOpenScriptFolder);
      window.removeEventListener('lib:delete-home-script-folder', onDeleteScriptFolder);
      window.removeEventListener('lib:open-apps-script-codes', onOpenCodesModal);
    };
  }, [isAdmin]);

  const openScriptSettings = (folderToEdit: HomeScriptFolderRecord) => {
    setEditingScriptFolder(folderToEdit);
    setScriptDefaultKind(folderToEdit.kind);
    setScriptDefaultParentId(folderToEdit.parentId || '');
    setScriptParentOptions((prev) =>
      prev.length > 0
        ? prev
        : [{ id: '', label: lang === 'bn' ? 'হোম (মূল তালিকা)' : 'Home (Root)' }]
    );
    setScriptModalOpen(true);
  };

  return (
    <>
      {activeFolder && (
        <HomeSimFolderOverlay
          lang={lang}
          folder={activeFolder}
          isAdminSignedIn={isAdmin}
          onRequestAdminSignIn={requestAdminLoginSheet}
          onEditFolderSettings={(folderToEdit) => {
            setEditingFolder(folderToEdit);
            setDefaultParentId(folderToEdit.parentId || '');
            setParentOptions((prev) =>
              prev.length > 0
                ? prev
                : [{ id: '', label: lang === 'bn' ? 'হোম (মূল তালিকা)' : 'Home (Root)' }]
            );
            setModalOpen(true);
          }}
          onClose={() => setActiveFolder(null)}
        />
      )}

      {activeScriptFolder && activeScriptFolder.kind === 'exam' && (
        <HomeExamFolderOverlay
          lang={lang}
          folder={activeScriptFolder}
          isAdminSignedIn={isAdmin}
          onRequestAdminSignIn={requestAdminLoginSheet}
          onEditFolderSettings={openScriptSettings}
          onClose={() => setActiveScriptFolder(null)}
        />
      )}

      {activeScriptFolder && activeScriptFolder.kind !== 'exam' && (
        <HomeFileFolderOverlay
          lang={lang}
          folder={activeScriptFolder}
          isAdminSignedIn={isAdmin}
          onRequestAdminSignIn={requestAdminLoginSheet}
          onEditFolderSettings={openScriptSettings}
          onClose={() => setActiveScriptFolder(null)}
        />
      )}

      {modalOpen && (
        <HomeSimFolderModal
          lang={lang}
          editingFolder={editingFolder}
          defaultParentId={defaultParentId}
          parentOptions={parentOptions}
          isAdminSignedIn={isAdmin}
          onRequestAdminSignIn={requestAdminLoginSheet}
          onClose={() => {
            setModalOpen(false);
            setEditingFolder(null);
          }}
          onSaved={(saved) => {
            setModalOpen(false);
            setEditingFolder(null);
            if (activeFolder && activeFolder.id === saved.id) {
              setActiveFolder(saved);
            }
            window.dispatchEvent(
              new CustomEvent('lib:home-sim-toast', {
                detail: {
                  message:
                    lang === 'bn'
                      ? `"${saved.name}" সিমুলেশন ফোল্ডার সংরক্ষিত হয়েছে!`
                      : `Simulation folder "${saved.name}" saved!`,
                  kind: 'success',
                },
              })
            );
          }}
        />
      )}

      {scriptModalOpen && (
        <HomeScriptFolderModal
          lang={lang}
          editingFolder={editingScriptFolder}
          defaultKind={scriptDefaultKind}
          defaultParentId={scriptDefaultParentId}
          parentOptions={scriptParentOptions}
          isAdminSignedIn={isAdmin}
          onRequestAdminSignIn={requestAdminLoginSheet}
          onClose={() => {
            setScriptModalOpen(false);
            setEditingScriptFolder(null);
          }}
          onSaved={(saved) => {
            setScriptModalOpen(false);
            setEditingScriptFolder(null);
            if (activeScriptFolder && activeScriptFolder.id === saved.id) {
              setActiveScriptFolder(saved);
            }
            window.dispatchEvent(
              new CustomEvent('lib:home-sim-toast', {
                detail: {
                  message:
                    lang === 'bn'
                      ? `"${saved.name}" ফোল্ডার সংরক্ষিত হয়েছে!`
                      : `Folder "${saved.name}" saved!`,
                  kind: 'success',
                },
              })
            );
          }}
        />
      )}
      {codesModalOpen && (
        <AppsScriptCodesModal
          lang={lang}
          onClose={() => setCodesModalOpen(false)}
        />
      )}
    </>
  );
};
