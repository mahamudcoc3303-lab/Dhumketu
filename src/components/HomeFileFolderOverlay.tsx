import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  HomeScriptFolderRecord,
  getGoogleDrivePreviewUrl,
  getHomeScriptKindLabel,
  isSafeExternalUrl,
} from '../utils/homeScriptFolderHelper';
import { getShortAppsScriptLabel } from '../utils/homeSimFolderHelper';
import { isValidSimLogoUrl } from '../utils/logoHelper';
import {
  RemoteFileItem,
  RemoteFileSubFolder,
  deleteRemoteFileFolder,
  deleteRemoteFileItem,
  fetchHomeScriptSubLogos,
  fetchRemoteFileFolderData,
  saveRemoteFileFolder,
  saveRemoteLinkItem,
  uploadRemoteFileItem,
} from '../appsScriptHomeScript';
import { formatAppsScriptError } from '../appsScriptExam';
import { FolderLogoPicker } from './FolderLogoPicker';
import {
  ArrowLeft,
  ChevronRight,
  Download,
  Edit3,
  ExternalLink,
  File as FileIcon,
  FileText,
  Folder,
  FolderPlus,
  Home,
  Image as ImageIcon,
  Link2,
  Loader2,
  Music,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';

interface HomeFileFolderOverlayProps {
  lang: 'bn' | 'en';
  folder: HomeScriptFolderRecord;
  isAdminSignedIn: boolean;
  onRequestAdminSignIn: () => Promise<boolean>;
  onEditFolderSettings: (folder: HomeScriptFolderRecord) => void;
  onClose: () => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function getFileAcceptForKind(kind: HomeScriptFolderRecord['kind']): string {
  if (kind === 'pdf') return 'application/pdf,.pdf';
  if (kind === 'image') return 'image/*';
  if (kind === 'video') return 'video/*';
  return '*/*';
}

function getItemIcon(type: RemoteFileItem['type']) {
  if (type === 'pdf') return <FileText size={20} />;
  if (type === 'image') return <ImageIcon size={20} />;
  if (type === 'video') return <Video size={20} />;
  if (type === 'audio') return <Music size={20} />;
  if (type === 'link') return <Link2 size={20} />;
  return <FileIcon size={20} />;
}

export const HomeFileFolderOverlay: React.FC<HomeFileFolderOverlayProps> = ({
  lang,
  folder,
  isAdminSignedIn,
  onRequestAdminSignIn,
  onEditFolderSettings,
  onClose,
}) => {
  const isBn = lang === 'bn';
  const [subFolders, setSubFolders] = useState<RemoteFileSubFolder[]>([]);
  const [items, setItems] = useState<RemoteFileItem[]>([]);
  const [currentSubFolderId, setCurrentSubFolderId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [fromCache, setFromCache] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Modals
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<RemoteFileSubFolder | null>(null);
  const [subName, setSubName] = useState('');
  const [subDesc, setSubDesc] = useState('');
  const [subLogo, setSubLogo] = useState('');
  const [savingSub, setSavingSub] = useState(false);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadDesc, setUploadDesc] = useState('');
  const [uploading, setUploading] = useState(false);

  const [linkOpen, setLinkOpen] = useState(false);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkDesc, setLinkDesc] = useState('');
  const [savingLink, setSavingLink] = useState(false);

  const [previewItem, setPreviewItem] = useState<RemoteFileItem | null>(null);

  const loadContents = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [res, logos] = await Promise.all([
        fetchRemoteFileFolderData(folder.appsScriptUrl),
        fetchHomeScriptSubLogos().catch(() => ({} as Record<string, string>)),
      ]);
      setSubFolders(
        res.folders.map((f) => ({
          ...f,
          logo: isValidSimLogoUrl(logos[f.id]) ? logos[f.id] : f.logo || '',
        }))
      );
      setItems(res.items);
      setFromCache(res.fromCache);
    } catch (err) {
      setErrorMsg(formatAppsScriptError(err, lang));
    } finally {
      setLoading(false);
    }
  }, [folder.appsScriptUrl, lang]);

  useEffect(() => {
    void loadContents();
  }, [loadContents]);

  const breadcrumbs = useMemo(() => {
    const map = new Map(subFolders.map((f) => [f.id, f]));
    const trail: RemoteFileSubFolder[] = [];
    const seen = new Set<string>();
    let cur = currentSubFolderId ? map.get(currentSubFolderId) : undefined;
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      trail.unshift(cur);
      cur = cur.parentId ? map.get(cur.parentId) : undefined;
    }
    return trail;
  }, [currentSubFolderId, subFolders]);

  const { visibleFolders, visibleItems } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return {
        visibleFolders: subFolders.filter(
          (f) => f.name.toLowerCase().includes(q) || f.description.toLowerCase().includes(q)
        ),
        visibleItems: items.filter(
          (it) =>
            it.title.toLowerCase().includes(q) ||
            it.fileName.toLowerCase().includes(q) ||
            it.description.toLowerCase().includes(q)
        ),
      };
    }
    const idSet = new Set(subFolders.map((f) => f.id));
    const norm = (pid: string) => (pid && idSet.has(pid) ? pid : '');
    return {
      visibleFolders: subFolders.filter((f) => norm(f.parentId) === currentSubFolderId),
      visibleItems: items.filter((it) => norm(it.folderId) === currentSubFolderId),
    };
  }, [subFolders, items, currentSubFolderId, searchQuery]);

  async function handleSaveSubFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!subName.trim()) return;
    if (!isAdminSignedIn && !(await onRequestAdminSignIn())) return;
    setSavingSub(true);
    setErrorMsg('');
    try {
      await saveRemoteFileFolder(folder.appsScriptUrl, {
        folderId: editingSub?.id,
        name: subName.trim(),
        parentId: editingSub ? editingSub.parentId : currentSubFolderId,
        description: subDesc.trim(),
        logo: subLogo,
      });
      setSubModalOpen(false);
      setEditingSub(null);
      await loadContents();
    } catch (err) {
      setErrorMsg(formatAppsScriptError(err, lang));
    } finally {
      setSavingSub(false);
    }
  }

  async function handleDeleteSubFolder(sub: RemoteFileSubFolder) {
    if (!isAdminSignedIn && !(await onRequestAdminSignIn())) return;
    setErrorMsg('');
    try {
      await deleteRemoteFileFolder(folder.appsScriptUrl, sub.id);
      if (currentSubFolderId === sub.id) setCurrentSubFolderId(sub.parentId || '');
      await loadContents();
    } catch (err) {
      setErrorMsg(formatAppsScriptError(err, lang));
    }
  }

  async function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile) return;
    if (!isAdminSignedIn && !(await onRequestAdminSignIn())) return;
    setUploading(true);
    setErrorMsg('');
    try {
      await uploadRemoteFileItem(folder.appsScriptUrl, {
        file: uploadFile,
        title: uploadTitle.trim() || uploadFile.name,
        type:
          folder.kind === 'pdf' || folder.kind === 'image' || folder.kind === 'video'
            ? folder.kind
            : undefined,
        folderId: currentSubFolderId,
        description: uploadDesc.trim(),
      });
      setUploadOpen(false);
      setUploadFile(null);
      setUploadTitle('');
      setUploadDesc('');
      await loadContents();
    } catch (err) {
      setErrorMsg(formatAppsScriptError(err, lang));
    } finally {
      setUploading(false);
    }
  }

  async function handleLinkSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!linkTitle.trim() || !isSafeExternalUrl(linkUrl)) {
      setErrorMsg(
        isBn ? 'সঠিক নাম এবং https:// লিংক দিন।' : 'Enter a valid title and https:// URL.'
      );
      return;
    }
    if (!isAdminSignedIn && !(await onRequestAdminSignIn())) return;
    setSavingLink(true);
    setErrorMsg('');
    try {
      await saveRemoteLinkItem(folder.appsScriptUrl, {
        title: linkTitle.trim(),
        url: linkUrl.trim(),
        type: folder.kind === 'pdf' || folder.kind === 'image' || folder.kind === 'video' ? folder.kind : 'link',
        folderId: currentSubFolderId,
        description: linkDesc.trim(),
      });
      setLinkOpen(false);
      setLinkTitle('');
      setLinkUrl('');
      setLinkDesc('');
      await loadContents();
    } catch (err) {
      setErrorMsg(formatAppsScriptError(err, lang));
    } finally {
      setSavingLink(false);
    }
  }

  async function handleDeleteItem(item: RemoteFileItem) {
    if (!isAdminSignedIn && !(await onRequestAdminSignIn())) return;
    setErrorMsg('');
    try {
      await deleteRemoteFileItem(folder.appsScriptUrl, item.id);
      if (previewItem?.id === item.id) setPreviewItem(null);
      await loadContents();
    } catch (err) {
      setErrorMsg(formatAppsScriptError(err, lang));
    }
  }

  const sheetTag = getShortAppsScriptLabel(folder.appsScriptUrl);
  const uploadLabel =
    folder.kind === 'pdf'
      ? isBn ? 'PDF আপলোড' : 'Upload PDF'
      : folder.kind === 'image'
        ? isBn ? 'ছবি আপলোড' : 'Upload Image'
        : folder.kind === 'video'
          ? isBn ? 'ভিডিও আপলোড' : 'Upload Video'
          : isBn ? 'ফাইল আপলোড' : 'Upload File';

  return (
    <div
      className="home-sim-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="home-file-overlay-title"
    >
      <header className="home-sim-topbar">
        <button
          type="button"
          className="icon-btn"
          onClick={onClose}
          aria-label={isBn ? 'হোমে ফিরুন' : 'Back to Home'}
        >
          <ArrowLeft size={20} />
        </button>

        {isValidSimLogoUrl(folder.logo) && (
          <img src={folder.logo} alt="" className="home-sim-header-logo" />
        )}

        <div className="home-sim-heading">
          <h1 id="home-file-overlay-title" className="home-sim-title">
            {folder.name}
          </h1>
          <div className="home-sim-subtitle tabular-text">
            <span>{getHomeScriptKindLabel(folder.kind, lang)}</span>
            <span aria-hidden="true">·</span>
            <span>{sheetTag}</span>
            {fromCache && (
              <>
                <span aria-hidden="true">·</span>
                <span>{isBn ? 'অফলাইন ক্যাশ' : 'Offline Cache'}</span>
              </>
            )}
          </div>
        </div>

        <div className="home-sim-top-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => void loadContents()}
            disabled={loading}
            aria-label={isBn ? 'রিফ্রেশ' : 'Refresh'}
          >
            <RefreshCw size={18} className={loading ? 'spin-icon' : ''} />
          </button>
          {isAdminSignedIn && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => onEditFolderSettings(folder)}
              aria-label={isBn ? 'ফোল্ডার সেটিংস' : 'Folder settings'}
            >
              <Settings size={18} />
            </button>
          )}
        </div>
      </header>

      <div className="home-sim-body">
        <div className="sim-toolbar" style={{ justifyContent: 'space-between' }}>
          <div className="search-wrap" style={{ flex: 1, minWidth: 180 }}>
            <Search size={17} className="search-icon" aria-hidden="true" />
            <input
              type="search"
              className="search-input"
              placeholder={isBn ? 'এই ফোল্ডারে খুঁজুন...' : 'Search in this folder...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear"
                onClick={() => setSearchQuery('')}
                aria-label={isBn ? 'মুছুন' : 'Clear search'}
              >
                <X size={16} />
              </button>
            )}
          </div>

          {isAdminSignedIn && (
            <div className="exams-header-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setEditingSub(null);
                  setSubName('');
                  setSubDesc('');
                  setSubLogo('');
                  setSubModalOpen(true);
                }}
              >
                <FolderPlus size={15} />
                <span>{isBn ? 'সাব-ফোল্ডার' : 'Sub-folder'}</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setLinkOpen(true)}
              >
                <Link2 size={15} />
                <span>{isBn ? 'লিংক যোগ' : 'Add Link'}</span>
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setUploadOpen(true)}
              >
                <Upload size={15} />
                <span>{uploadLabel}</span>
              </button>
            </div>
          )}
        </div>

        {!searchQuery && subFolders.length > 0 && (
          <nav className="breadcrumbs sim-breadcrumbs" aria-label="Sub-folders">
            <button
              type="button"
              className={`crumb-btn ${currentSubFolderId === '' ? 'active' : ''}`}
              onClick={() => setCurrentSubFolderId('')}
            >
              <Home size={14} />
              <span>{folder.name}</span>
            </button>
            {breadcrumbs.map((sub) => (
              <React.Fragment key={sub.id}>
                <ChevronRight size={14} className="muted-text" aria-hidden="true" />
                <button
                  type="button"
                  className={`crumb-btn ${currentSubFolderId === sub.id ? 'active' : ''}`}
                  onClick={() => setCurrentSubFolderId(sub.id)}
                >
                  {sub.name}
                </button>
              </React.Fragment>
            ))}
          </nav>
        )}

        {errorMsg && (
          <div className="field-error" style={{ marginBottom: 12 }}>
            {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="empty-state">
            <div className="spinner" />
            <p className="muted-text">
              {isBn
                ? 'আলাদা Google Sheet ও Drive থেকে লোড হচ্ছে...'
                : 'Loading from dedicated Google Sheet & Drive...'}
            </p>
          </div>
        ) : (
          <>
            {visibleFolders.length > 0 && (
              <div className="exam-folders-grid">
                {visibleFolders.map((sub) => (
                  <div key={sub.id} className="exam-folder-card">
                    <button
                      type="button"
                      className="exam-folder-main"
                      onClick={() => setCurrentSubFolderId(sub.id)}
                    >
                      <div className="exam-folder-icon">
                        {isValidSimLogoUrl(sub.logo) ? (
                          <img src={sub.logo} alt="" className="exam-folder-logo-img" />
                        ) : (
                          <Folder size={22} />
                        )}
                      </div>
                      <div className="exam-folder-text">
                        <div className="exam-folder-name">{sub.name}</div>
                        {sub.description && (
                          <div className="exam-folder-desc">{sub.description}</div>
                        )}
                      </div>
                    </button>
                    {isAdminSignedIn && (
                      <div className="exam-folder-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => {
                            setEditingSub(sub);
                            setSubName(sub.name);
                            setSubDesc(sub.description);
                            setSubLogo(sub.logo || '');
                            setSubModalOpen(true);
                          }}
                          aria-label={isBn ? 'এডিট' : 'Edit'}
                        >
                          <Edit3 size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ color: 'var(--danger)' }}
                          onClick={() => void handleDeleteSubFolder(sub)}
                          aria-label={isBn ? 'মুছুন' : 'Delete'}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {visibleItems.length > 0 ? (
              <div className="exams-grid">
                {visibleItems.map((item) => {
                  const safeOpen = isSafeExternalUrl(item.viewUrl || item.url)
                    ? item.viewUrl || item.url
                    : '';
                  const safeDownload = isSafeExternalUrl(item.downloadUrl || item.url)
                    ? item.downloadUrl || item.url
                    : '';
                  const thumbUrl =
                    item.type === 'image' && item.driveFileId
                      ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(item.driveFileId)}&sz=w400`
                      : item.type === 'image' && isSafeExternalUrl(item.url)
                        ? item.url
                        : '';
                  return (
                    <article key={item.id} className="exam-card sim-card">
                      {thumbUrl && (
                        <button
                          type="button"
                          className="hscf-image-thumb-btn"
                          onClick={() => setPreviewItem(item)}
                        >
                          <img src={thumbUrl} alt={item.title} className="hscf-image-thumb" loading="lazy" />
                        </button>
                      )}

                      <div className="sim-card-meta-line tabular-text">
                        <span>{item.type.toUpperCase()}</span>
                        {item.sizeBytes > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{formatBytes(item.sizeBytes)}</span>
                          </>
                        )}
                      </div>

                      <h3 className="exam-card-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {!thumbUrl && getItemIcon(item.type)}
                        <span>{item.title}</span>
                      </h3>
                      {item.description && (
                        <p className="exam-card-desc">{item.description}</p>
                      )}

                      <div className="exam-card-footer">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => setPreviewItem(item)}
                        >
                          <span>{isBn ? 'খুলুন / দেখুন' : 'Open'}</span>
                        </button>
                        <div className="exam-admin-btns">
                          {safeDownload && (
                            <a
                              href={safeDownload}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="icon-btn"
                              aria-label={isBn ? 'ডাউনলোড' : 'Download'}
                              title={isBn ? 'ডাউনলোড' : 'Download'}
                            >
                              <Download size={16} />
                            </a>
                          )}
                          {safeOpen && (
                            <a
                              href={safeOpen}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="icon-btn"
                              aria-label={isBn ? 'বাইরে খুলুন' : 'Open link'}
                              title={isBn ? 'বাইরে খুলুন' : 'Open link'}
                            >
                              <ExternalLink size={15} />
                            </a>
                          )}
                          {isAdminSignedIn && (
                            <button
                              type="button"
                              className="icon-btn"
                              style={{ color: 'var(--danger)' }}
                              aria-label={isBn ? 'মুছুন' : 'Delete'}
                              onClick={() => void handleDeleteItem(item)}
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : visibleFolders.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">
                  {folder.kind === 'pdf' ? (
                    <FileText size={28} />
                  ) : folder.kind === 'image' ? (
                    <ImageIcon size={28} />
                  ) : folder.kind === 'video' ? (
                    <Video size={28} />
                  ) : (
                    <Folder size={28} />
                  )}
                </div>
                <h3>
                  {isBn ? 'এই ফোল্ডারে এখনো কিছু নেই' : 'This folder is empty'}
                </h3>
                <p className="muted-text">
                  {isAdminSignedIn
                    ? isBn
                      ? 'উপরের বাটন থেকে ফাইল আপলোড করুন অথবা Google Drive/ওয়েব লিংক যোগ করুন।'
                      : 'Upload files directly or add web/Drive links using the buttons above.'
                    : isBn
                      ? 'অ্যাডমিন এখানে ফাইল যোগ করলে দেখা যাবে।'
                      : 'Files added by the admin will appear here.'}
                </p>
              </div>
            ) : null}
          </>
        )}
      </div>

      {/* Sub-folder Modal */}
      {subModalOpen && (
        <div className="exam-modal-backdrop" role="dialog" aria-modal="true">
          <div className="exam-modal-shell exam-modal-compact">
            <div className="exam-modal-header">
              <h2 className="sheet-title">
                {editingSub
                  ? isBn ? 'সাব-ফোল্ডার সম্পাদনা' : 'Edit Sub-folder'
                  : isBn ? 'নতুন সাব-ফোল্ডার' : 'New Sub-folder'}
              </h2>
              <button type="button" className="icon-btn" onClick={() => setSubModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <form className="exam-modal-body" onSubmit={(e) => void handleSaveSubFolder(e)}>
              <div className="field-group">
                <label className="field-label">{isBn ? 'নাম *' : 'Name *'}</label>
                <input
                  type="text"
                  className="text-input"
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label">{isBn ? 'বিবরণ (ঐচ্ছিক)' : 'Description (Optional)'}</label>
                <input
                  type="text"
                  className="text-input"
                  value={subDesc}
                  onChange={(e) => setSubDesc(e.target.value)}
                />
              </div>
              <FolderLogoPicker
                lang={lang}
                value={subLogo}
                onChange={setSubLogo}
                variant="sub-folder"
              />
              <div className="btn-row">
                <button type="button" className="btn btn-secondary" onClick={() => setSubModalOpen(false)}>
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingSub}>
                  {savingSub ? <Loader2 size={15} className="spin-icon" /> : null}
                  <span>{isBn ? 'সংরক্ষণ করুন' : 'Save'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload File Modal */}
      {uploadOpen && (
        <div className="exam-modal-backdrop" role="dialog" aria-modal="true">
          <div className="exam-modal-shell exam-modal-compact">
            <div className="exam-modal-header">
              <h2 className="sheet-title">{uploadLabel}</h2>
              <button type="button" className="icon-btn" onClick={() => setUploadOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <form className="exam-modal-body" onSubmit={(e) => void handleUploadSubmit(e)}>
              <div className="field-group">
                <label className="field-label">{isBn ? 'ফাইল নির্বাচন করুন *' : 'Select File *'}</label>
                <input
                  type="file"
                  accept={getFileAcceptForKind(folder.kind)}
                  className="text-input"
                  required
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setUploadFile(f);
                    if (f && !uploadTitle) {
                      setUploadTitle(f.name.replace(/\.[^.]+$/, ''));
                    }
                  }}
                />
                <p className="field-hint">
                  {isBn
                    ? 'সর্বোচ্চ ~19 MB সরাসরি আপলোড। বড় ফাইলের জন্য "লিংক যোগ" ব্যবহার করুন।'
                    : 'Direct upload max ~19 MB. For larger files, use "Add Link".'}
                </p>
              </div>
              <div className="field-group">
                <label className="field-label">{isBn ? 'শিরোনাম *' : 'Title *'}</label>
                <input
                  type="text"
                  className="text-input"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label">{isBn ? 'বিবরণ (ঐচ্ছিক)' : 'Description (Optional)'}</label>
                <input
                  type="text"
                  className="text-input"
                  value={uploadDesc}
                  onChange={(e) => setUploadDesc(e.target.value)}
                />
              </div>
              <div className="btn-row">
                <button type="button" className="btn btn-secondary" onClick={() => setUploadOpen(false)}>
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button type="submit" className="btn btn-primary" disabled={uploading || !uploadFile}>
                  {uploading ? <Loader2 size={15} className="spin-icon" /> : null}
                  <span>{uploading ? (isBn ? 'আপলোড হচ্ছে...' : 'Uploading...') : isBn ? 'আপলোড করুন' : 'Upload'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Link Modal */}
      {linkOpen && (
        <div className="exam-modal-backdrop" role="dialog" aria-modal="true">
          <div className="exam-modal-shell exam-modal-compact">
            <div className="exam-modal-header">
              <h2 className="sheet-title">{isBn ? 'লিংক যোগ করুন' : 'Add Link'}</h2>
              <button type="button" className="icon-btn" onClick={() => setLinkOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <form className="exam-modal-body" onSubmit={(e) => void handleLinkSubmit(e)}>
              <div className="field-group">
                <label className="field-label">{isBn ? 'শিরোনাম *' : 'Title *'}</label>
                <input
                  type="text"
                  className="text-input"
                  value={linkTitle}
                  onChange={(e) => setLinkTitle(e.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label">{isBn ? 'URL (https://...) *' : 'URL (https://...) *'}</label>
                <input
                  type="url"
                  className="text-input"
                  placeholder="https://drive.google.com/file/d/..."
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label">{isBn ? 'বিবরণ (ঐচ্ছিক)' : 'Description (Optional)'}</label>
                <input
                  type="text"
                  className="text-input"
                  value={linkDesc}
                  onChange={(e) => setLinkDesc(e.target.value)}
                />
              </div>
              <div className="btn-row">
                <button type="button" className="btn btn-secondary" onClick={() => setLinkOpen(false)}>
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingLink}>
                  {savingLink ? <Loader2 size={15} className="spin-icon" /> : null}
                  <span>{isBn ? 'সেভ করুন' : 'Save'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewItem && (
        <div className="exam-modal-backdrop" role="dialog" aria-modal="true">
          <div className="exam-modal-shell" style={{ maxWidth: 920, height: '86vh', display: 'flex', flexDirection: 'column' }}>
            <div className="exam-modal-header">
              <h2 className="sheet-title" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {previewItem.title}
              </h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {isSafeExternalUrl(previewItem.downloadUrl || previewItem.url) && (
                  <a
                    href={previewItem.downloadUrl || previewItem.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    <Download size={14} />
                    <span>{isBn ? 'ডাউনলোড / খুলুন' : 'Open / Download'}</span>
                  </a>
                )}
                <button type="button" className="icon-btn" onClick={() => setPreviewItem(null)}>
                  <X size={20} />
                </button>
              </div>
            </div>
            <div className="hscf-preview-body">
              {previewItem.type === 'image' && previewItem.driveFileId ? (
                <img
                  src={`https://drive.google.com/thumbnail?id=${encodeURIComponent(previewItem.driveFileId)}&sz=w1600`}
                  alt={previewItem.title}
                  className="hscf-preview-img"
                />
              ) : previewItem.type === 'image' && isSafeExternalUrl(previewItem.url) ? (
                <img src={previewItem.url} alt={previewItem.title} className="hscf-preview-img" />
              ) : getGoogleDrivePreviewUrl(previewItem.driveFileId) ? (
                <iframe
                  title={previewItem.title}
                  src={getGoogleDrivePreviewUrl(previewItem.driveFileId)}
                  className="hscf-preview-frame"
                  allow="autoplay; fullscreen"
                />
              ) : isSafeExternalUrl(previewItem.url) ? (
                <div className="empty-state">
                  <Link2 size={32} />
                  <p className="muted-text">{previewItem.url}</p>
                  <a
                    href={previewItem.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary"
                  >
                    <ExternalLink size={16} />
                    <span>{isBn ? 'লিংক খুলুন' : 'Open Link'}</span>
                  </a>
                </div>
              ) : (
                <div className="empty-state">
                  <p className="muted-text">
                    {isBn ? 'প্রিভিউ পাওয়া যায়নি।' : 'Preview unavailable.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
