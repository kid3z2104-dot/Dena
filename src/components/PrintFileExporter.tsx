import React, { useState, useEffect } from 'react';
import { DecalStyle, WallDimensions } from '../types';
import { renderPrintPanelCanvas } from '../utils/textureGenerator';
import { DriveAuthExpiredError, uploadFileToDrive } from '../services/googleDrive';
import { ConfirmActionModal } from './ConfirmActionModal';
import { Download, Printer, CheckCircle2, Image as ImageIcon, Sparkles, Cloud, AlertCircle } from 'lucide-react';

interface Props {
  wallDims: WallDimensions;
  style: DecalStyle;
  isDriveConnected?: boolean;
  onRequireDriveAuth?: () => void;
}

export const PrintFileExporter: React.FC<Props> = ({
  wallDims,
  style,
  isDriveConnected = false,
  onRequireDriveAuth,
}) => {
  const fullPanelsCount = Math.floor(wallDims.length / wallDims.panelWidth);
  const remainderWidth = parseFloat((wallDims.length % wallDims.panelWidth).toFixed(2));
  const hasPartial = remainderWidth > 0.05;
  const totalPanels = hasPartial ? fullPanelsCount + 1 : fullPanelsCount;

  const [activePanelTab, setActivePanelTab] = useState<number>(1);
  const [panelCanvasUrl, setPanelCanvasUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(true);
  const [isConfirmUploadOpen, setIsConfirmUploadOpen] = useState<boolean>(false);
  const [isUploadingToDrive, setIsUploadingToDrive] = useState<boolean>(false);
  const [driveNotice, setDriveNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Render current panel canvas whenever tab or style changes
  useEffect(() => {
    setIsGenerating(true);
    const pWidth = (activePanelTab === totalPanels && hasPartial) ? remainderWidth : wallDims.panelWidth;

    const timer = setTimeout(() => {
      const canvas = renderPrintPanelCanvas(
        activePanelTab,
        totalPanels,
        pWidth,
        wallDims.height,
        style,
        wallDims.overlapMargin
      );
      setPanelCanvasUrl(canvas.toDataURL('image/png'));
      setIsGenerating(false);
    }, 100);

    return () => clearTimeout(timer);
  }, [activePanelTab, totalPanels, wallDims, style, hasPartial, remainderWidth]);

  const getPanelFileName = (panelNumber: number) => {
    const pWidth = (panelNumber === totalPanels && hasPartial) ? remainderWidth : wallDims.panelWidth;
    return `Decal_3D_Panel_${panelNumber}_of_${totalPanels}_(${pWidth}mx${wallDims.height}m).png`;
  };

  const handleDownloadPanel = (panelNumber: number) => {
    const pWidth = (panelNumber === totalPanels && hasPartial) ? remainderWidth : wallDims.panelWidth;
    const canvas = renderPrintPanelCanvas(
      panelNumber,
      totalPanels,
      pWidth,
      wallDims.height,
      style,
      wallDims.overlapMargin
    );
    const link = document.createElement('a');
    link.download = getPanelFileName(panelNumber);
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleConfirmUploadToDrive = async () => {
    setIsUploadingToDrive(true);
    setDriveNotice(null);
    try {
      const pWidth = (activePanelTab === totalPanels && hasPartial) ? remainderWidth : wallDims.panelWidth;
      const canvas = renderPrintPanelCanvas(
        activePanelTab,
        totalPanels,
        pWidth,
        wallDims.height,
        style,
        wallDims.overlapMargin
      );
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => {
          if (b) resolve(b);
          else reject(new Error('Không thể tạo dữ liệu ảnh PNG.'));
        }, 'image/png');
      });

      const fileName = getPanelFileName(activePanelTab);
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
            Xuất File In Kỹ Thuật (High-Res 3D Print File Generator)
          </h3>
          <p className="text-xs text-neutral-400 mt-1">
            Mỗi file in được định dạng chuẩn khổ {wallDims.panelWidth}m × {wallDims.height}m kèm dấu canh lề (crop marks) và mép giáp mí {wallDims.overlapMargin}mm.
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
            {isDriveConnected ? `Lưu Tấm ${activePanelTab} Lên Drive` : 'Kết nối Drive để lưu'}
          </button>

          <button
            type="button"
            onClick={() => handleDownloadPanel(activePanelTab)}
            className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 font-semibold px-4 py-2 rounded-xl text-xs shadow-lg transition-all"
          >
            <Download className="w-4 h-4" />
            Tải File In Tấm Số {activePanelTab} (.PNG)
          </button>
        </div>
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
        {Array.from({ length: totalPanels }).map((_, idx) => {
          const num = idx + 1;
          const isLast = num === totalPanels;
          const pWidth = isLast && hasPartial ? remainderWidth : wallDims.panelWidth;
          const isActive = activePanelTab === num;

          return (
            <button
              key={num}
              onClick={() => setActivePanelTab(num)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all border ${
                isActive
                  ? 'bg-amber-500 text-neutral-950 border-amber-400 font-bold shadow-md'
                  : 'bg-neutral-950 text-neutral-300 border-neutral-800 hover:bg-neutral-800'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Tấm {num} ({pWidth}m × {wallDims.height}m)
            </button>
          );
        })}
      </div>

      {/* High-Res Preview Display */}
      <div className="bg-neutral-950 p-6 rounded-2xl border border-neutral-800 flex flex-col items-center justify-center space-y-4">
        {isGenerating || !panelCanvasUrl ? (
          <div className="py-20 flex flex-col items-center gap-3 text-amber-400 text-xs">
            <Sparkles className="w-6 h-6 animate-spin" />
            <span>Đang tạo file in độ phân giải cao cho Tấm {activePanelTab}...</span>
          </div>
        ) : (
          <div className="relative group max-w-full">
            <img
              src={panelCanvasUrl}
              alt={`Print Panel ${activePanelTab}`}
              className="max-h-[460px] rounded-lg border border-neutral-700 shadow-2xl object-contain"
            />
            <div className="absolute inset-0 bg-neutral-950/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-3">
              <button
                onClick={() => handleDownloadPanel(activePanelTab)}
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
              Decal PVC/PP ngoài trời cao cấp phủ màng mờ chống chói hoặc màng bóng bảo vệ mực in UV.
            </p>
          </div>

          <div className="bg-neutral-900 p-3 rounded-xl border border-neutral-800">
            <div className="font-semibold text-amber-400 flex items-center gap-1.5 mb-1">
              <CheckCircle2 className="w-4 h-4 text-amber-400" />
              Độ Phân Giải In (DPI)
            </div>
            <p className="text-[11px] text-neutral-400">
              In UV kỹ thuật số độ phân giải cao 1440 DPI + hiệu ứng dập nổi 3D vân đá/gỗ tự nhiên.
            </p>
          </div>

          <div className="bg-neutral-900 p-3 rounded-xl border border-neutral-800">
            <div className="font-semibold text-amber-400 flex items-center gap-1.5 mb-1">
              <CheckCircle2 className="w-4 h-4 text-amber-400" />
              Hướng Dẫn Thi Công
            </div>
            <p className="text-[11px] text-neutral-400">
              Dán từ Tấm số 1 (bên trái) sang Tấm số {totalPanels}. Đèn LED dây nẹp chìm theo rãnh nẹp mạ vàng.
            </p>
          </div>
        </div>
      </div>

      <ConfirmActionModal
        isOpen={isConfirmUploadOpen}
        title="Lưu file in lên Google Drive?"
        description="Ứng dụng sẽ tải tệp hình ảnh PNG độ phân giải cao của tấm in này lên Google Drive của bạn."
        details={[
          `Tên tệp: ${getPanelFileName(activePanelTab)}`,
          `Mẫu thiết kế: ${style.nameVi}`,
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
