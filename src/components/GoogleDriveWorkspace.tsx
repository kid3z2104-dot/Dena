import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CustomWallTexture,
  DecalStyle,
  LightingSettings,
  StudioProjectSnapshot,
  WallDimensions,
} from '../types';
import {
  deleteDriveFile,
  downloadDriveFileBlob,
  downloadDriveJson,
  DriveAuthExpiredError,
  DriveFileFilter,
  DriveFileItem,
  formatBytes,
  listDriveFiles,
  renameDriveFile,
  uploadFileToDrive,
} from '../services/googleDrive';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  CheckCircle2,
  Cloud,
  Download,
  Edit3,
  FileJson,
  FileText,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  Layers,
  LogOut,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Upload,
  AlertCircle,
  X,
} from 'lucide-react';

interface Props {
  user: User | null;
  needsAuth: boolean;
  isLoggingIn: boolean;
  onLogin: () => Promise<void>;
  onLogout: () => Promise<void>;
  onAuthExpired: () => void;
  wallDims: WallDimensions;
  selectedStyle: DecalStyle;
  lighting: LightingSettings;
  showSeamLines: boolean;
  activeTexture: CustomWallTexture | null;
  onApplyDriveTexture: (texture: CustomWallTexture) => void;
  onLoadProject: (snapshot: StudioProjectSnapshot) => void;
}

interface PendingConfirmState {
  title: string;
  description: string;
  details?: string[];
  confirmLabel: string;
  variant: 'danger' | 'warning' | 'primary';
  action: () => Promise<void>;
}

export const GoogleDriveWorkspace: React.FC<Props> = ({
  user,
  needsAuth,
  isLoggingIn,
  onLogin,
  onLogout,
  onAuthExpired,
  wallDims,
  selectedStyle,
  lighting,
  showSeamLines,
  activeTexture,
  onApplyDriveTexture,
  onLoadProject,
}) => {
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<DriveFileFilter>('all');
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busyFileId, setBusyFileId] = useState<string | null>(null);

  // Project save input (auto-updates with wallDims/style until user customizes it)
  const defaultProjectName = `Decal3D_${wallDims.length}x${wallDims.height}m_${selectedStyle.id}`;
  const [projectName, setProjectName] = useState(defaultProjectName);
  const [isProjectNameDirty, setIsProjectNameDirty] = useState(false);

  useEffect(() => {
    if (!isProjectNameDirty) {
      setProjectName(defaultProjectName);
    }
  }, [defaultProjectName, isProjectNameDirty]);

  // Rename state
  const [renamingFile, setRenamingFile] = useState<DriveFileItem | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  // Mandatory confirmation dialog state for all mutating/destructive operations
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmState | null>(null);
  const [isConfirmProcessing, setIsConfirmProcessing] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showNotice = (type: 'success' | 'error', text: string) => {
    setStatusMessage({ type, text });
  };

  const handleDriveError = (err: unknown, fallbackMsg: string) => {
    if (err instanceof DriveAuthExpiredError) {
      onAuthExpired();
      showNotice('error', err.message);
      return;
    }
    const msg = err instanceof Error ? err.message : fallbackMsg;
    showNotice('error', msg);
  };

  const fetchFiles = async (overrideQuery?: string, overrideFilter?: DriveFileFilter) => {
    if (needsAuth) return;
    setIsLoading(true);
    try {
      const results = await listDriveFiles({
        searchQuery: overrideQuery !== undefined ? overrideQuery : searchQuery,
        filter: overrideFilter !== undefined ? overrideFilter : filter,
        pageSize: 30,
      });
      setFiles(results);
    } catch (err) {
      handleDriveError(err, 'Không thể tải danh sách tệp từ Google Drive.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!needsAuth) {
      fetchFiles();
    } else {
      setFiles([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsAuth, filter]);

  const executeConfirmedAction = async () => {
    if (!pendingConfirm) return;
    setIsConfirmProcessing(true);
    try {
      await pendingConfirm.action();
      setPendingConfirm(null);
    } catch (err) {
      handleDriveError(err, 'Thao tác trên Google Drive thất bại.');
      setPendingConfirm(null);
    } finally {
      setIsConfirmProcessing(false);
    }
  };

  // Apply image from Drive directly onto the 3D room wall
  const handleApplyImageTo3D = async (file: DriveFileItem) => {
    setBusyFileId(file.id);
    try {
      const blob = await downloadDriveFileBlob(file.id);
      const objectUrl = URL.createObjectURL(blob);
      onApplyDriveTexture({
        url: objectUrl,
        name: file.name,
        source: 'google_drive',
        driveFileId: file.id,
        mappingMode: 'full_wall',
      });
      showNotice('success', `Đã áp ảnh "${file.name}" lên mảng tường 3D ${wallDims.length}m × ${wallDims.height}m.`);
    } catch (err) {
      handleDriveError(err, 'Không thể tải ảnh texture từ Google Drive.');
    } finally {
      setBusyFileId(null);
    }
  };

  // Load Studio project JSON from Drive
  const handleOpenProjectJson = async (file: DriveFileItem) => {
    setBusyFileId(file.id);
    try {
      const data = await downloadDriveJson<Partial<StudioProjectSnapshot>>(file.id);
      if (!data.wallDims || !data.selectedStyle || !data.lighting) {
        showNotice('error', `Tệp "${file.name}" không đúng định dạng dự án Decal 3D Studio.`);
        return;
      }
      onLoadProject({
        version: data.version || 1,
        projectName: data.projectName || file.name.replace(/\.decal3d\.json$|\.json$/i, ''),
        savedAt: data.savedAt || new Date().toISOString(),
        wallDims: data.wallDims,
        selectedStyle: data.selectedStyle,
        lighting: data.lighting,
        showSeamLines: data.showSeamLines ?? true,
      });
      showNotice('success', `Đã mở dự án "${file.name}" từ Google Drive.`);
    } catch (err) {
      handleDriveError(err, 'Không thể đọc tệp dự án JSON từ Google Drive.');
    } finally {
      setBusyFileId(null);
    }
  };

  // Download file locally
  const handleDownloadLocal = async (file: DriveFileItem) => {
    setBusyFileId(file.id);
    try {
      const blob = await downloadDriveFileBlob(file.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showNotice('success', `Đã tải xuống "${file.name}".`);
    } catch (err) {
      handleDriveError(err, 'Không thể tải xuống tệp từ Google Drive.');
    } finally {
      setBusyFileId(null);
    }
  };

  // Prompt confirmation before saving current studio project to Drive
  const requestSaveProjectToDrive = () => {
    const cleanName = (projectName.trim() || `Decal3D_${wallDims.length}x${wallDims.height}m`)
      .replace(/\.decal3d\.json$|\.json$/i, '');
    const fileName = `${cleanName}.decal3d.json`;
    const existing = files.find((f) => f.name.toLowerCase() === fileName.toLowerCase());

    setPendingConfirm({
      title: existing ? 'Ghi đè tệp dự án trên Google Drive?' : 'Lưu dự án lên Google Drive?',
      description: existing
        ? `Tệp "${fileName}" đã tồn tại trên Google Drive của bạn. Xác nhận để ghi đè cấu hình mới nhất lên tệp này.`
        : `Ứng dụng sẽ tạo tệp dự án mới "${fileName}" trong Google Drive của bạn gồm kích thước tường, mẫu vật liệu và cấu hình ánh sáng LED.`,
      details: [
        `Tên tệp: ${fileName}`,
        `Kích thước tường: ${wallDims.length}m × ${wallDims.height}m (khổ ${wallDims.panelWidth}m)`,
        `Phong cách: ${selectedStyle.nameVi}`,
      ],
      confirmLabel: existing ? 'Xác nhận ghi đè' : 'Xác nhận lưu lên Drive',
      variant: existing ? 'warning' : 'primary',
      action: async () => {
        const snapshot: StudioProjectSnapshot = {
          version: 1,
          projectName: cleanName,
          savedAt: new Date().toISOString(),
          wallDims,
          selectedStyle,
          lighting,
          showSeamLines,
        };
        const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
        await uploadFileToDrive({
          fileName,
          mimeType: 'application/json',
          content: blob,
          existingFileId: existing?.id,
        });
        showNotice(
          'success',
          existing
            ? `Đã cập nhật dự án "${fileName}" trên Google Drive.`
            : `Đã lưu dự án "${fileName}" lên Google Drive.`
        );
        await fetchFiles();
      },
    });
  };

  // Prompt confirmation before uploading a local file to Drive
  const handleLocalFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    setPendingConfirm({
      title: 'Tải tệp lên Google Drive?',
      description: `Xác nhận tải tệp "${file.name}" lên Google Drive của bạn để lưu trữ và dùng làm texture 3D.`,
      details: [
        `Tên tệp: ${file.name}`,
        `Định dạng: ${file.type || 'application/octet-stream'}`,
        `Dung lượng: ${formatBytes(String(file.size))}`,
      ],
      confirmLabel: 'Xác nhận tải lên',
      variant: 'primary',
      action: async () => {
        await uploadFileToDrive({
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          content: file,
        });
        showNotice('success', `Đã tải lên "${file.name}" vào Google Drive.`);
        await fetchFiles();
      },
    });
  };

  // Prompt confirmation before renaming a file on Drive
  const requestConfirmRename = () => {
    if (!renamingFile) return;
    const trimmed = renameDraft.trim();
    if (!trimmed || trimmed === renamingFile.name) {
      setRenamingFile(null);
      return;
    }

    const target = renamingFile;
    setRenamingFile(null);

    setPendingConfirm({
      title: 'Xác nhận đổi tên tệp trên Google Drive?',
      description: `Thao tác này sẽ đổi tên tệp trực tiếp trên Google Drive của bạn.`,
      details: [`Tên cũ: ${target.name}`, `Tên mới: ${trimmed}`],
      confirmLabel: 'Xác nhận đổi tên',
      variant: 'warning',
      action: async () => {
        await renameDriveFile(target.id, trimmed);
        showNotice('success', `Đã đổi tên thành "${trimmed}".`);
        await fetchFiles();
      },
    });
  };

  // Prompt confirmation before deleting a file on Drive
  const requestConfirmDelete = (file: DriveFileItem) => {
    setPendingConfirm({
      title: 'Xóa vĩnh viễn tệp khỏi Google Drive?',
      description: `Bạn có chắc chắn muốn xóa "${file.name}" khỏi Google Drive? Hành động này không thể hoàn tác.`,
      details: [`Tên tệp: ${file.name}`, `Dung lượng: ${formatBytes(file.size)}`],
      confirmLabel: 'Xác nhận xóa',
      variant: 'danger',
      action: async () => {
        await deleteDriveFile(file.id);
        showNotice('success', `Đã xóa "${file.name}" khỏi Google Drive.`);
        await fetchFiles();
      },
    });
  };

  // Sign-In View when not authenticated
  if (needsAuth) {
    return (
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-8 lg:p-12 flex flex-col items-center text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
          <HardDrive className="w-8 h-8 text-amber-400" />
        </div>

        <div className="max-w-lg space-y-2">
          <h3 className="text-xl font-bold text-neutral-100">
            Kết Nối Google Drive Cho Decal 3D Studio
          </h3>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Đăng nhập bằng tài khoản Google của bạn để lấy ảnh bản in 3D từ Drive áp trực tiếp lên mảng tường{' '}
            <strong className="text-amber-400">
              {wallDims.length}m × {wallDims.height}m
            </strong>
            , đồng bộ cấu hình dự án và lưu file in UV kỹ thuật trực tiếp lên Google Drive.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-2xl text-left">
          <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5 space-y-1">
            <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5" /> Nạp Ảnh Texture 3D
            </div>
            <p className="text-[11px] text-neutral-400">
              Chọn ảnh từ Google Drive để phủ trực tiếp lên tường 3D và kiểm tra tỷ lệ thực tế.
            </p>
          </div>
          <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5 space-y-1">
            <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
              <Save className="w-3.5 h-3.5" /> Lưu / Mở Dự Án
            </div>
            <p className="text-[11px] text-neutral-400">
              Lưu kích thước tường, kiểu đèn LED và phong cách thiết kế dưới dạng tệp .json trên Drive.
            </p>
          </div>
          <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5 space-y-1">
            <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5" /> Xuất File In Lên Drive
            </div>
            <p className="text-[11px] text-neutral-400">
              Đẩy trực tiếp từng tấm file in PNG khổ {wallDims.panelWidth}m × {wallDims.height}m lên kho lưu trữ.
            </p>
          </div>
        </div>

        <div className="pt-2">
          <GoogleSignInButton onClick={onLogin} loading={isLoggingIn} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Account & Quick Project Sync Bar */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'Google User'}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full border border-amber-500/40"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 font-bold text-sm">
              {(user?.displayName || user?.email || 'G')[0].toUpperCase()}
            </div>
          )}
          <div>
            <div className="text-sm font-bold text-neutral-100 flex items-center gap-2">
              <span>{user?.displayName || 'Tài khoản Google Drive'}</span>
              <span className="text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                Đã kết nối
              </span>
            </div>
            <div className="text-xs text-neutral-400">{user?.email}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.json,.pdf"
            onChange={handleLocalFileSelected}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-neutral-800 hover:bg-neutral-700 text-neutral-100 border border-neutral-700 transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-amber-400" />
            Tải tệp lên Drive
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-neutral-950 hover:bg-neutral-800 text-neutral-300 border border-neutral-800 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Đăng xuất
          </button>
        </div>
      </div>

      {/* Save Current Project Snapshot Card */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h4 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
            <Save className="w-4 h-4 text-amber-400" />
            Lưu Cấu Hình Dự Án Hiện Tại Lên Google Drive
          </h4>
          <p className="text-xs text-neutral-400">
            Lưu toàn bộ kích thước ({wallDims.length}m × {wallDims.height}m), mẫu &quot;{selectedStyle.nameVi}&quot; và ánh sáng LED thành tệp{' '}
            <span className="font-mono text-amber-300">.decal3d.json</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={projectName}
            onChange={(e) => {
              setIsProjectNameDirty(true);
              setProjectName(e.target.value);
            }}
            placeholder="Nhập tên dự án..."
            className="bg-neutral-950 border border-neutral-700 focus:border-amber-400 rounded-xl px-3 py-2 text-xs text-neutral-100 outline-none w-56 font-mono"
          />
          <button
            type="button"
            onClick={requestSaveProjectToDrive}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-neutral-950 shadow-md transition-colors"
          >
            <Cloud className="w-3.5 h-3.5" />
            Lưu Dự Án (.json)
          </button>
        </div>
      </div>

      {/* Status Banner */}
      {statusMessage && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs ${
            statusMessage.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/10 border-red-500/30 text-red-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="opacity-70 hover:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Drive File Explorer */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Filter Tabs */}
          <div className="flex items-center gap-1.5 bg-neutral-950 p-1 rounded-xl border border-neutral-800">
            {[
              { id: 'all' as DriveFileFilter, label: 'Tất cả tệp' },
              { id: 'images' as DriveFileFilter, label: 'Ảnh Texture 3D' },
              { id: 'projects' as DriveFileFilter, label: 'Dự án (.json)' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  filter === tab.id
                    ? 'bg-amber-500 text-neutral-950'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search & Refresh */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchFiles();
            }}
            className="flex items-center gap-2 flex-1 max-w-md"
          >
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên tệp trong Google Drive..."
                className="w-full bg-neutral-950 border border-neutral-700 focus:border-amber-400 rounded-xl pl-8 pr-3 py-2 text-xs text-neutral-100 outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border border-neutral-700 transition-colors"
            >
              Tìm
            </button>
            <button
              type="button"
              onClick={() => fetchFiles()}
              disabled={isLoading}
              title="Làm mới danh sách"
              className="p-2 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-neutral-300 border border-neutral-800 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-amber-400' : ''}`} />
            </button>
          </form>
        </div>

        {/* File Table */}
        {isLoading ? (
          <div className="py-16 text-center text-xs text-neutral-400 flex flex-col items-center gap-2">
            <RefreshCw className="w-5 h-5 animate-spin text-amber-400" />
            <span>Đang tải danh sách tệp từ Google Drive...</span>
          </div>
        ) : files.length === 0 ? (
          <div className="py-16 text-center text-xs text-neutral-500 flex flex-col items-center gap-2">
            <FolderOpen className="w-8 h-8 text-neutral-700" />
            <span>Không tìm thấy tệp phù hợp trong Google Drive của bạn.</span>
          </div>
        ) : (
          <div className="divide-y divide-neutral-800/80 border border-neutral-800 rounded-xl overflow-hidden bg-neutral-950/60">
            {files.map((file) => {
              const isImage = file.mimeType.startsWith('image/');
              const isJson =
                file.mimeType === 'application/json' || file.name.toLowerCase().endsWith('.json');
              const isFolder = file.mimeType === 'application/vnd.google-apps.folder';
              const isApplied = activeTexture?.driveFileId === file.id;
              const isBusy = busyFileId === file.id;

              return (
                <div
                  key={file.id}
                  className="p-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-neutral-900/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {isImage && file.thumbnailLink ? (
                      <img
                        src={file.thumbnailLink}
                        alt={file.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover border border-neutral-800 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-neutral-900 border border-neutral-800 flex items-center justify-center shrink-0">
                        {isImage ? (
                          <ImageIcon className="w-4 h-4 text-amber-400" />
                        ) : isJson ? (
                          <FileJson className="w-4 h-4 text-sky-400" />
                        ) : isFolder ? (
                          <FolderOpen className="w-4 h-4 text-amber-300" />
                        ) : (
                          <FileText className="w-4 h-4 text-neutral-400" />
                        )}
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-neutral-100 truncate flex items-center gap-2">
                        <span className="truncate">{file.name}</span>
                        {isApplied && (
                          <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-1.5 py-0.5 rounded-full shrink-0">
                            Đang phủ trên 3D
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-neutral-500 flex items-center gap-3 mt-0.5">
                        <span>{formatBytes(file.size)}</span>
                        {file.modifiedTime && (
                          <span>
                            Cập nhật: {new Date(file.modifiedTime).toLocaleDateString('vi-VN')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isImage && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleApplyImageTo3D(file)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-400 text-neutral-950 transition-colors disabled:opacity-50"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        {isBusy ? 'Đang nạp...' : 'Áp lên tường 3D'}
                      </button>
                    )}

                    {isJson && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleOpenProjectJson(file)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 transition-colors disabled:opacity-50"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        {isBusy ? 'Đang mở...' : 'Mở dự án'}
                      </button>
                    )}

                    {!isFolder && !file.mimeType.startsWith('application/vnd.google-apps.') && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDownloadLocal(file)}
                        title="Tải xuống máy"
                        className="p-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setRenamingFile(file);
                        setRenameDraft(file.name);
                      }}
                      title="Đổi tên tệp"
                      className="p-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800 transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => requestConfirmDelete(file)}
                      title="Xóa tệp khỏi Google Drive"
                      className="p-1.5 rounded-lg bg-neutral-900 hover:bg-red-950/80 text-neutral-400 hover:text-red-400 border border-neutral-800 hover:border-red-500/40 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Rename Draft Modal (leads to ConfirmActionModal) */}
      {renamingFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-neutral-900 border border-neutral-700 rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-neutral-100">Đổi tên tệp Google Drive</h4>
              <button
                type="button"
                onClick={() => setRenamingFile(null)}
                className="text-neutral-400 hover:text-neutral-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              className="w-full bg-neutral-950 border border-neutral-700 focus:border-amber-400 rounded-xl px-3 py-2 text-xs text-neutral-100 outline-none"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingFile(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={requestConfirmRename}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 text-neutral-950 hover:bg-amber-400"
              >
                Tiếp tục
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Confirmation Dialog for Mutating / Destructive Operations */}
      <ConfirmActionModal
        isOpen={pendingConfirm !== null}
        title={pendingConfirm?.title || ''}
        description={pendingConfirm?.description || ''}
        details={pendingConfirm?.details}
        confirmLabel={pendingConfirm?.confirmLabel || 'Xác nhận'}
        variant={pendingConfirm?.variant || 'warning'}
        isProcessing={isConfirmProcessing}
        onConfirm={executeConfirmedAction}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
};
