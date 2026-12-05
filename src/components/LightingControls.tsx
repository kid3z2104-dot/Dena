import React from 'react';
import { LightingSettings, WallDimensions } from '../types';
import { Sliders, Zap, Sparkles, LayoutGrid } from 'lucide-react';

interface Props {
  lighting: LightingSettings;
  onChangeLighting: (updated: LightingSettings) => void;
  wallDims: WallDimensions;
  onChangeWallDims: (updated: WallDimensions) => void;
  showSeamLines: boolean;
  onToggleSeamLines: (val: boolean) => void;
}

export const LightingControls: React.FC<Props> = ({
  lighting,
  onChangeLighting,
  wallDims,
  onChangeWallDims,
  showSeamLines,
  onToggleSeamLines,
}) => {
  const ledColors = [
    { name: 'Vàng Ấm (2700K)', hex: '#ffb74d' },
    { name: 'Vàng Nắng (3000K)', hex: '#ffe0b2' },
    { name: 'Trắng Tự Nhiên (4000K)', hex: '#ffffff' },
    { name: 'Xanh Neon Showroom', hex: '#20e070' },
    { name: 'Hổ Phách Thượng Hải', hex: '#ff8c00' },
  ];

  const isDeka4Bay = Math.abs(wallDims.length - 16.8) < 0.05 && Math.abs(wallDims.panelWidth - 4.2) < 0.05;
  const isHall206 = Math.abs(wallDims.length - 20.6) < 0.05 && Math.abs(wallDims.panelWidth - 4.0) < 0.05;

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
          <Sliders className="w-4 h-4 text-amber-400" /> Tùy Chỉnh Ánh Sáng &amp; Khổ Tấm
        </h2>
        <span className="text-[11px] text-amber-400 font-semibold bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20">
          Mô phỏng LED
        </span>
      </div>

      {/* Quick Wall Layout Presets */}
      <div className="space-y-2">
        <span className="text-xs text-neutral-300 font-medium flex items-center gap-1.5">
          <LayoutGrid className="w-3.5 h-3.5 text-amber-400" /> Quy Cách Tường Nhanh
        </span>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() =>
              onChangeWallDims({ ...wallDims, length: 16.8, height: 2.5, panelWidth: 4.2 })
            }
            className={`px-2.5 py-2 rounded-xl text-[11px] font-semibold border transition-all text-left ${
              isDeka4Bay
                ? 'bg-amber-500/15 text-amber-300 border-amber-400'
                : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:text-neutral-200'
            }`}
          >
            <div>DEKA 4-Bay Chuẩn</div>
            <div className="text-[10px] font-mono opacity-80">16.8m × 2.5m (4 × 4.2m)</div>
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeWallDims({ ...wallDims, length: 20.6, height: 2.5, panelWidth: 4.0 })
            }
            className={`px-2.5 py-2 rounded-xl text-[11px] font-semibold border transition-all text-left ${
              isHall206
                ? 'bg-amber-500/15 text-amber-300 border-amber-400'
                : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:text-neutral-200'
            }`}
          >
            <div>Phòng Sảnh Dài</div>
            <div className="text-[10px] font-mono opacity-80">20.6m × 2.5m (4.0m)</div>
          </button>
        </div>
      </div>

      {/* LED Power & Color selector */}
      <div className="space-y-3 pt-3 border-t border-neutral-800">
        <div className="flex items-center justify-between text-xs">
          <span className="text-neutral-300 font-medium flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-400" /> Đèn LED Khe Giáp Mí
          </span>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              aria-label="Bật tắt đèn LED khe giáp mí"
              checked={lighting.ledEnabled}
              onChange={(e) => onChangeLighting({ ...lighting, ledEnabled: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-9 h-5 bg-neutral-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-500" />
          </label>
        </div>

        {lighting.ledEnabled && (
          <div className="flex flex-wrap gap-2 pt-1">
            {ledColors.map((c) => (
              <button
                type="button"
                key={c.hex}
                onClick={() => onChangeLighting({ ...lighting, ledColor: c.hex })}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-all border ${
                  lighting.ledColor === c.hex
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300 font-bold'
                    : 'border-neutral-800 bg-neutral-950 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-full border border-neutral-700 shadow-sm"
                  style={{ backgroundColor: c.hex }}
                />
                <span>{c.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* LED Brightness slider */}
      {lighting.ledEnabled && (
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-neutral-400">Cường độ sáng LED:</span>
            <span className="text-amber-400 font-mono font-bold">{lighting.ledIntensity.toFixed(1)}x</span>
          </div>
          <input
            type="range"
            min="0.5"
            max="4.0"
            step="0.1"
            aria-label="Cường độ sáng LED"
            value={lighting.ledIntensity}
            onChange={(e) => onChangeLighting({ ...lighting, ledIntensity: parseFloat(e.target.value) })}
            className="w-full h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-amber-400"
          />
        </div>
      )}

      {/* Dimension & Overlap Settings */}
      <div className="pt-4 border-t border-neutral-800 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div className="space-y-1">
          <label htmlFor="panel-width-select" className="text-neutral-300 font-medium block">
            Khổ rộng tấm in (Panel Width):
          </label>
          <select
            id="panel-width-select"
            value={wallDims.panelWidth}
            onChange={(e) => onChangeWallDims({ ...wallDims, panelWidth: Number(e.target.value) })}
            className="w-full bg-neutral-950 border border-neutral-700 text-neutral-200 rounded-lg p-2 font-mono outline-none focus:border-amber-400"
          >
            <option value={4.2}>Khổ DEKA 4.2m × 2.5m (4 Bay)</option>
            <option value={4.0}>Khổ Lớn 4.0m × 2.5m</option>
            <option value={3.0}>Khổ 3.0m × 2.5m</option>
            <option value={2.0}>Khổ Trung 2.0m × 2.5m</option>
            <option value={1.2}>Khổ Nhỏ 1.2m × 2.5m</option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="overlap-margin-select" className="text-neutral-300 font-medium block">
            Mép dán chồng mí (Overlap):
          </label>
          <select
            id="overlap-margin-select"
            value={wallDims.overlapMargin}
            onChange={(e) => onChangeWallDims({ ...wallDims, overlapMargin: Number(e.target.value) })}
            className="w-full bg-neutral-950 border border-neutral-700 text-neutral-200 rounded-lg p-2 font-mono outline-none focus:border-amber-400"
          >
            <option value={15}>15 mm (Tiêu chuẩn)</option>
            <option value={20}>20 mm (Thi công dễ)</option>
            <option value={30}>30 mm (Xả trích sâu)</option>
          </select>
        </div>
      </div>

      {/* Seam & Floor Reflection Toggles */}
      <div className="pt-2 space-y-2.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-neutral-300 font-medium flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Vạch chỉ dẫn giáp mí trên 3D
          </span>
          <button
            type="button"
            onClick={() => onToggleSeamLines(!showSeamLines)}
            className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
              showSeamLines
                ? 'bg-amber-500 text-neutral-950 border-amber-400'
                : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:text-neutral-200'
            }`}
          >
            {showSeamLines ? 'Hiển Thị' : 'Ẩn Vạch'}
          </button>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-neutral-300 font-medium">Phản chiếu sàn bóng 3D</span>
          <button
            type="button"
            onClick={() => onChangeLighting({ ...lighting, floorReflection: !lighting.floorReflection })}
            className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
              lighting.floorReflection
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:text-neutral-200'
            }`}
          >
            {lighting.floorReflection ? 'Bật' : 'Tắt'}
          </button>
        </div>
      </div>
    </div>
  );
};
