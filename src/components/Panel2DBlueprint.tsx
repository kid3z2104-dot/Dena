import React from 'react';
import { DecalStyle, WallDimensions } from '../types';
import { Layers, Scissors, Check, ZoomIn, Info } from 'lucide-react';

interface Props {
  wallDims: WallDimensions;
  style: DecalStyle;
  selectedPanelIndex: number | null;
  onSelectPanel: (index: number | null) => void;
}

export const Panel2DBlueprint: React.FC<Props> = ({
  wallDims,
  style,
  selectedPanelIndex,
  onSelectPanel
}) => {
  const fullPanelsCount = Math.floor(wallDims.length / wallDims.panelWidth);
  const remainderWidth = parseFloat((wallDims.length % wallDims.panelWidth).toFixed(2));
  const hasPartial = remainderWidth > 0.05;
  const totalPanels = hasPartial ? fullPanelsCount + 1 : fullPanelsCount;

  // Build panel array
  const panels = Array.from({ length: totalPanels }).map((_, idx) => {
    const isLast = idx === totalPanels - 1;
    const width = isLast && hasPartial ? remainderWidth : wallDims.panelWidth;
    const startX = idx * wallDims.panelWidth;
    const area = parseFloat((width * wallDims.height).toFixed(2));
    return {
      id: idx + 1,
      startX,
      endX: parseFloat((startX + width).toFixed(2)),
      width,
      height: wallDims.height,
      area,
      isPartial: isLast && hasPartial
    };
  });

  const totalArea = parseFloat((wallDims.length * wallDims.height).toFixed(2));

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-neutral-100 flex items-center gap-2">
            <Layers className="w-5 h-5 text-amber-400" />
            Sơ Đồ Phân Tách & Ghép Tấm Decal 3D (Wall Splitting Map)
          </h3>
          <p className="text-xs text-neutral-400 mt-1">
            Mảng tường {wallDims.length}m được chia thành <span className="text-amber-400 font-semibold">{totalPanels} tấm decal</span> khổ lớn {wallDims.panelWidth}m × {wallDims.height}m ghép liền mạch.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs bg-neutral-950 px-4 py-2 rounded-xl border border-neutral-800">
          <div>
            <span className="text-neutral-400">Mép giáp mí (Overlap):</span>
            <strong className="text-amber-400 ml-1.5">{wallDims.overlapMargin} mm</strong>
          </div>
          <span className="text-neutral-700">|</span>
          <div>
            <span className="text-neutral-400">Tổng diện tích in:</span>
            <strong className="text-amber-400 ml-1.5">{totalArea} m²</strong>
          </div>
        </div>
      </div>

      {/* 2D Wall Splitting Diagram Canvas */}
      <div className="bg-neutral-950 p-6 rounded-xl border border-neutral-800 overflow-x-auto space-y-4">
        {/* Dimension Line Top */}
        <div className="flex items-center justify-between text-xs font-mono text-cyan-400 border-b border-cyan-500/30 pb-2 mb-2">
          <span>0.00m</span>
          <div className="flex-1 mx-4 border-t border-dashed border-cyan-500/40 relative text-center">
            <span className="bg-neutral-950 px-3 text-cyan-300 font-bold">
              KÍCH THƯỚC TƯỜNG TỔNG THỂ: {wallDims.length}m (Cao {wallDims.height}m)
            </span>
          </div>
          <span>{wallDims.length}m</span>
        </div>

        {/* Modular Panels Grid */}
        <div className="flex gap-2 min-w-[720px] h-52 relative">
          {panels.map((p, idx) => {
            const widthPct = (p.width / wallDims.length) * 100;
            const isSelected = selectedPanelIndex === idx;

            return (
              <div
                key={p.id}
                onClick={() => onSelectPanel(idx)}
                style={{ width: `${widthPct}%` }}
                className={`relative group cursor-pointer rounded-lg border-2 transition-all p-3 flex flex-col justify-between select-none ${
                  isSelected
                    ? 'border-amber-400 bg-amber-500/15 shadow-lg shadow-amber-500/10'
                    : 'border-neutral-700 bg-neutral-900/90 hover:border-amber-500/60 hover:bg-neutral-800/80'
                }`}
              >
                {/* Joint Seam Indicator Badge */}
                {idx > 0 && (
                  <div className="absolute -left-3 top-1/2 -translate-y-1/2 z-20 bg-amber-500 text-neutral-950 text-[10px] font-bold px-1.5 py-0.5 rounded shadow flex items-center gap-0.5">
                    <Scissors className="w-3 h-3" />
                    <span>Mí {wallDims.overlapMargin}mm</span>
                  </div>
                )}

                {/* Top Info */}
                <div className="flex items-center justify-between text-xs">
                  <span className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                    p.isPartial ? 'bg-amber-500/20 text-amber-300' : 'bg-neutral-800 text-neutral-200'
                  }`}>
                    Tấm {p.id} {p.isPartial ? '(Lẻ)' : ''}
                  </span>
                  <span className="text-[10px] font-mono text-neutral-400">
                    {p.startX}m - {p.endX}m
                  </span>
                </div>

                {/* Center Thumbnail Visualizer */}
                <div className="my-auto text-center space-y-1">
                  <div className="text-sm font-bold text-neutral-100 group-hover:text-amber-400 transition-colors">
                    {p.width}m × {p.height}m
                  </div>
                  <div className="text-[11px] text-amber-300/80 font-mono">
                    {p.area} m²
                  </div>
                </div>

                {/* Bottom Status */}
                <div className="flex items-center justify-between text-[10px] text-neutral-400 pt-2 border-t border-neutral-800">
                  <span className="flex items-center gap-1">
                    <Check className="w-3 h-3 text-emerald-400" /> In UV liền mạch
                  </span>
                  {isSelected && (
                    <span className="text-amber-400 font-semibold flex items-center gap-1">
                      <ZoomIn className="w-3 h-3" /> Đang xem
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Blueprint Room Floor Plan Reference (Matching input_file_3.png) */}
        <div className="mt-6 pt-6 border-t border-neutral-800">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-2">
              <Info className="w-4 h-4 text-cyan-400" />
              Sơ đồ Mặt Bằng Phòng 20.6m × 10.0m (Tương thích Bản vẽ Khảo sát)
            </h4>
            <span className="text-[11px] text-neutral-400">
              Khu vực tường dán decal: <strong className="text-amber-400">Cạnh Tường Tím 20.6m</strong>
            </span>
          </div>

          <div className="bg-neutral-900/60 p-4 rounded-xl border border-neutral-800 text-xs text-neutral-300 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-neutral-950 p-3 rounded-lg border border-neutral-800/80">
              <div className="font-semibold text-amber-400 mb-1">1. Tường Dán Decal Chính (Tím)</div>
              <p className="text-[11px] text-neutral-400 leading-relaxed">
                Chiều dài 20.6m (hoặc 17.45m chính + 2.75m khu vực cầu thang), cao 2.5m. Chia làm 5 tấm 4m + 1 tấm 0.6m cuối.
              </p>
            </div>

            <div className="bg-neutral-950 p-3 rounded-lg border border-neutral-800/80">
              <div className="font-semibold text-emerald-400 mb-1">2. Kỹ thuật Dán Chồng Mí (Splice)</div>
              <p className="text-[11px] text-neutral-400 leading-relaxed">
                Mỗi mép dán đè {wallDims.overlapMargin}mm để thợ dán chồng mí xả lưỡi trích (overlap & cut) đảm bảo mối ghép 100% không lộ khe hở.
              </p>
            </div>

            <div className="bg-neutral-950 p-3 rounded-lg border border-neutral-800/80">
              <div className="font-semibold text-cyan-400 mb-1">3. Hệ Đèn LED & Nẹp Âm Wall</div>
              <p className="text-[11px] text-neutral-400 leading-relaxed">
                Bố trí thanh nhôm LED âm tại các đường giáp mí tấm 4m. Sử dụng LED dây 12V 2835 warm white hắt sáng đều.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Selected Panel Detail Bar */}
      {selectedPanelIndex !== null && (
        <div className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-xl flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-bold text-amber-300">
              Chi Tiết Tấm Panel Số {panels[selectedPanelIndex].id} / {totalPanels}
            </div>
            <p className="text-xs text-neutral-300">
              Vị trí từ {panels[selectedPanelIndex].startX}m đến {panels[selectedPanelIndex].endX}m • Kích thước in: {panels[selectedPanelIndex].width}m × {panels[selectedPanelIndex].height}m ({panels[selectedPanelIndex].area}m²)
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs bg-neutral-950 px-3 py-1.5 rounded-lg border border-neutral-800 text-neutral-300 font-mono">
              Overlap Trái: {selectedPanelIndex > 0 ? `${wallDims.overlapMargin}mm` : '0mm'}
            </span>
            <span className="text-xs bg-neutral-950 px-3 py-1.5 rounded-lg border border-neutral-800 text-neutral-300 font-mono">
              Overlap Phải: {selectedPanelIndex < totalPanels - 1 ? `${wallDims.overlapMargin}mm` : '0mm'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
