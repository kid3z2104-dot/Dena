import React, { useEffect, useMemo, useState } from 'react';
import { CustomWallTexture, DecalStyle, WallDimensions } from '../types';
import {
  calculateWallPanels,
  DEKA_PRINT_SUBPANELS,
  renderDekaSubPanelCanvasAsync,
  renderPrintPanelCanvasAsync,
} from '../utils/textureGenerator';
import { DriveAuthExpiredError, uploadFileToDrive } from '../services/googleDrive';
import { ConfirmActionModal } from './ConfirmActionModal';
import { Download, Printer, CheckCircle2, Image as ImageIcon, Sparkles, Cloud, AlertCircle, Scissors } from 'lucide-react';

interface Props {
  wallDims: WallDimensions;
  style: DecalStyle;
  customTexture?: CustomWallTexture | null;
  isDriveConnected?: boolean;
  onRequireDriveAuth?: () => void;
}

export const PrintFileExporter: React.FC<Props> = ({
  wallDims,
  style,
  customTexture = null,
  isDriveConnected = false,
  onRequireDriveAuth,
}) => {
  const panels = useMemo(() => calculateWallPanels(wallDims), [wallDims]);
  const totalPanels = panels.length;

  const [exportMode, setExportMode] = useState<'deka_900_1200' | 'module_full'>('deka_900_1200');
  const [showSafetyGuides, setShowSafetyGuides] = useState<boolean>(true);
  const [activeSubPanelId, setActiveSubPanelId] = useState<number>(1);
  const [activePanelTab, setActivePanelTab] = useState<number>(1);
  const [panelCanvasUrl, setPanelCanvasUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(true);
  const [isConfirmUploadOpen, setIsConfirmUploadOpen] = useState<boolean>(false);
  const [isUploadingToDrive, setIsUploadingToDrive] = useState<boolean>(false);
  const [driveNotice, setDriveNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Clamp active tab whenever wallDims changes reduce totalPanels
  useEffect(() => {
    if (activePanelTab > totalPanels) {
      setActivePanelTab(totalPanels);
    }
  }, [activePanelTab, totalPanels]);

  const safePanelIdx = Math.min(Math.max(1, activePanelTab), totalPanels) - 1;
  const activePanel = panels[safePanelIdx];
  const activeSubPanel = DEKA_PRINT_SUBPANELS.find((p) => p.id === activeSubPanelId) || DEKA_PRINT_SUBPANELS[0];

  const renderCurrentCanvas = async () => {
    if (exportMode === 'deka_900_1200') {
      return renderDekaSubPanelCanvasAsync({
        subPanelId: activeSubPanel.id,
        style,
        customTexture,
        showSafetyGuides,
      });
    }
    return renderPrintPanelCanvasAsync({
      panelNumber: activePanel.id,
      totalPanels,
      panelStartX: activePanel.startX,
      panelWidthM: activePanel.width,
      standardPanelWidthM: wallDims.panelWidth,
      wallLengthM: wallDims.length,
      panelHeightM: wallDims.height,
      style,
      overlapMm: wallDims.overlapMargin,
      customTexture,
    });
  };

  useEffect(() => {
    if (!activePanel) return;
    let cancelled = false;
    let createdUrl: string | null = null;
    setIsGenerating(true);

    const timer = setTimeout(async () => {
      const canvas = await renderCurrentCanvas();
      if (cancelled) return;
      canvas.toBlob((blob) => {
        if (cancelled) return;
        if (blob) {
          createdUrl = URL.createObjectURL(blob);
          setPanelCanvasUrl((prev) => {
            if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
            return createdUrl;
          });
        } else {
          setPanelCanvasUrl(canvas.toDataURL('image/png'));
        }
        setIsGenerating(false);
      }, 'image/png');
    }, 30);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [exportMode, activeSubPanel, showSafetyGuides, activePanel, totalPanels, wallDims, style, customTexture]);

  const getCurrentFileName = () => {
    if (exportMode === 'deka_900_1200') {
      return `DEKA_${activeSubPanel.code}_${activeSubPanel.widthMm}x2500mm_76.2dpi_(${activeSubPanel.masterPxW}x${activeSubPanel.masterPxH}px).png`;
    }
    return `Decal_3D_${style.id}_Panel_${activePanel.id}_of_${totalPanels}_(${activePanel.width}mx${wallDims.height}m).png`;
  };

  const handleDownloadCurrent = async () => {
    const canvas = await renderCurrentCanvas();
    const link = document.createElement('a');
    link.download = getCurrentFileName();
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleConfirmUploadToDrive = async () => {
    if (!activePanel) return;
    setIsUploadingToDrive(true);
    setDriveNotice(null);
    try {
      const canvas = await renderCurrentCanvas();
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => {
          if (b) resolve(b);
          else reject(new Error('Không thể tạo dữ liệu ảnh PNG.'));
        }, 'image/png');
      });

      const fileName = getCurrentFileName();
      await uploadFileToDrive({
        fileName,
        mimeType: 'image/png',
        content: blob,
      });
      setDriveNotice({
        type: 'success',
        text: `Đã lưu "${fileName}" lên Google Drive thành công.`,
      });
    } catch (err) {
      if (err instanceof DriveAuthExpiredError && onRequireDriveAuth) {
        onRequireDriveAuth();
      }
      setDriveNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể lưu file in lên Google Drive.',
      });
    } finally {
      setIsUploadingToDrive(false);
      setIsConfirmUploadOpen(false);
    }
  };

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-6">
      {/* Title */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-neutral-100 flex items-center gap-2">
            <Printer className="w-5 h-5 text-amber-400" />
            Xuất File In Kỹ Thuật (DEKA 900|1200|1200|900 mm &amp; Module 4.2m)
          </h3>
          <p className="text-xs text-neutral-400 mt-1">
            {exportMode === 'deka_900_1200'
              ? 'Chuẩn 03_Print_Panels_3pxmm/ (76.2 DPI · 3 px/mm): chia 4 khổ 900 | 1200 | 1200 | 900 mm với dấu crop mark và vạch kiểm định lề gỗ 95 mm / Origami ≥ 55 mm.'
              : `Mỗi file in được định dạng chuẩn khổ ${wallDims.panelWidth}m × ${wallDims.height}m kèm dấu canh lề (crop marks) và mép giáp mí ${wallDims.overlapMargin}mm.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!isDriveConnected) {
                if (onRequireDriveAuth) onRequireDriveAuth();
                return;
              }
              setIsConfirmUploadOpen(true);
            }}
            className="flex items-center gap-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-100 border border-neutral-700 font-semibold px-4 py-2 rounded-xl text-xs shadow-md transition-all"
          >
            <Cloud className="w-4 h-4 text-amber-400" />
            {isDriveConnected
              ? `Lưu ${exportMode === 'deka_900_1200' ? activeSubPanel.code : `Tấm ${activePanel.id}`} Lên Drive`
              : 'Kết nối Drive để lưu'}
          </button>

          <button
            type="button"
            onClick={handleDownloadCurrent}
            className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 font-semibold px-4 py-2 rounded-xl text-xs shadow-lg transition-all"
          >
            <Download className="w-4 h-4" />
            Tải File In {exportMode === 'deka_900_1200' ? activeSubPanel.code : `Tấm Số ${activePanel.id}`} (.PNG)
          </button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-neutral-950 p-2.5 rounded-xl border border-neutral-800">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Chế độ chia khổ in">
          <button
            type="button"
            aria-pressed={exportMode === 'deka_900_1200'}
            onClick={() => setExportMode('deka_900_1200')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              exportMode === 'deka_900_1200'
                ? 'bg-amber-500 text-neutral-950 shadow'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" />
            Chia Khổ Xưởng DEKA (900 | 1200 | 1200 | 900 mm)
          </button>
          <button
            type="button"
            aria-pressed={exportMode === 'module_full'}
            onClick={() => setExportMode('module_full')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              exportMode === 'module_full'
                ? 'bg-amber-500 text-neutral-950 shadow'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            Nguyên Module ({wallDims.panelWidth}m × {wallDims.height}m)
          </button>
        </div>

        {exportMode === 'deka_900_1200' && (
          <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer px-2">
            <input
              type="checkbox"
              checked={showSafetyGuides}
              onChange={(e) => setShowSafetyGuides(e.target.checked)}
              className="accent-emerald-500"
            />
            <span>Hiển thị vạch lề an toàn (805 / 955 / MC 1,280mm)</span>
          </label>
        )}
      </div>

      {driveNotice && (
        <div
          className={`flex items-center gap-2 px-4 py-3 rounded-xl border text-xs ${
            driveNotice.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/10 border-red-500/30 text-red-300'
          }`}
        >
          {driveNotice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{driveNotice.text}</span>
        </div>
      )}

      {/* Panel Selection Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-neutral-800">
        {exportMode === 'deka_900_1200'
          ? DEKA_PRINT_SUBPANELS.map((sub) => {
              const isActive = activeSubPanel.id === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setActiveSubPanelId(sub.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all border ${
                    isActive
                      ? 'bg-amber-500 text-neutral-950 border-amber-400 font-bold shadow-md'
                      : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:bg-neutral-800'
                  }`}
                >
                  <Scissors className="w-3.5 h-3.5" />
                  {sub.code} ({sub.widthMm}mm · {sub.masterPxW}×{sub.masterPxH}px)
                </button>
              );
            })
          : panels.map((p) => {
              const isActive = activePanel.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActivePanelTab(p.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all border ${
                    isActive
                      ? 'bg-amber-500 text-neutral-950 border-amber-400 font-bold shadow-md'
                      : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:bg-neutral-800'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  Tấm {p.id} ({p.width}m × {p.height}m)
                </button>
              );
            })}
      </div>

      {/* High-Res Preview Display */}
      <div className="bg-neutral-950 p-6 rounded-2xl border border-neutral-800 flex flex-col items-center justify-center space-y-4">
        {isGenerating || !panelCanvasUrl ? (
          <div className="py-20 flex flex-col items-center gap-3 text-amber-400 text-xs">
            <Sparkles className="w-6 h-6 animate-spin" />
            <span>
              Đang tạo file in độ phân giải cao cho{' '}
              {exportMode === 'deka_900_1200' ? activeSubPanel.code : `Tấm ${activePanel.id}`}...
            </span>
          </div>
        ) : (
          <div className="relative group max-w-full">
            <img
              src={panelCanvasUrl}
              alt={exportMode === 'deka_900_1200' ? `Print ${activeSubPanel.code}` : `Print Panel ${activePanel.id}`}
              className="max-h-[460px] rounded-lg border border-neutral-700 shadow-2xl object-contain"
            />
            <div className="absolute inset-0 bg-neutral-950/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleDownloadCurrent}
                className="bg-amber-500 text-neutral-950 font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-xl hover:bg-amber-400 transition-all"
              >
                <Download className="w-4 h-4" /> Tải Xuống File In Chuẩn UV
              </button>
            </div>
          </div>
        )}

        {/* Technical Print Specs Box */}
        <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-neutral-800 text-xs text-neutral-300">
          <div className="bg-neutral-900 p-3 rounded-xl border border-neutral-800">
            <div className="font-semibold text-amber-400 flex items-center gap-1.5 mb-1">
              <CheckCircle2 className="w-4 h-4 text-amber-400" />
              Chất Liệu In Khuyên Dùng
            </div>
            <p className="text-[11px] text-neutral-400">
              Decal PVC/PP ngoài trời cao cấp phủ màng mờ chống chói giúp không bị lóa đèn studio khi ghi hình.
            </p>
          </div>

          <div className="bg-neutral-900 p-3 rounded-xl border border-neutral-800">
            <div className="font-semibold text-amber-400 flex items-center gap-1.5 mb-1">
              <CheckCircle2 className="w-4 h-4 text-amber-400" />
              Độ Phân Giải In (DPI)
            </div>
            <p className="text-[11px] text-neutral-400">
              In UV kỹ thuật số 150 DPI chuẩn khổ thực tế + dập nổi 3D vân đá Roman Travertine & lam gỗ óc chó.
            </p>
          </div>

          <div className="bg-neutral-900 p-3 rounded-xl border border-neutral-800">
            <div className="font-semibold text-amber-400 flex items-center gap-1.5 mb-1">
              <CheckCircle2 className="w-4 h-4 text-amber-400" />
              Hướng Dẫn Thi Công
            </div>
            <p className="text-[11px] text-neutral-400">
              Dán từ Tấm số 1 (bên trái) sang Tấm số {totalPanels}. Xả lưỡi trích chồng mí {wallDims.overlapMargin}mm không lộ khe.
            </p>
          </div>
        </div>
      </div>

      <ConfirmActionModal
        isOpen={isConfirmUploadOpen}
        title="Lưu file in lên Google Drive?"
        description="Ứng dụng sẽ tải tệp hình ảnh PNG độ phân giải cao của tấm in này lên Google Drive của bạn."
        details={[
          `Tên tệp: ${getCurrentFileName()}`,
          `Mẫu thiết kế: ${customTexture ? customTexture.name : style.nameVi}`,
        ]}
        confirmLabel="Xác nhận lưu lên Drive"
        variant="primary"
        isProcessing={isUploadingToDrive}
        onConfirm={handleConfirmUploadToDrive}
        onCancel={() => setIsConfirmUploadOpen(false)}
      />
    </div>
  );
};
