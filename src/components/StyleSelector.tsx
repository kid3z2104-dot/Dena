import React from 'react';
import { DecalStyle } from '../types';
import { PRESET_STYLES } from '../data/presetStyles';
import { Palette, Check, Sparkles, Layers } from 'lucide-react';

interface Props {
  selectedStyle: DecalStyle;
  onSelectStyle: (style: DecalStyle) => void;
}

export const StyleSelector: React.FC<Props> = ({ selectedStyle, onSelectStyle }) => {
  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
          <Palette className="w-4 h-4 text-amber-400" />
          Bộ Mẫu Bề Mặt 3D Decal (Style Preset Gallery)
        </h4>
        <span className="text-[11px] text-neutral-400">
          4 Mẫu Luxury Thiết Kế Sẵn
        </span>
      </div>

      {/* Preset Style Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {PRESET_STYLES.map((style) => {
          const isSelected = selectedStyle.id === style.id;

          return (
            <div
              key={style.id}
              onClick={() => onSelectStyle(style)}
              className={`group cursor-pointer rounded-xl border p-3.5 transition-all relative flex flex-col justify-between ${
                isSelected
                  ? 'border-amber-400 bg-amber-500/10 shadow-lg shadow-amber-500/10'
                  : 'border-neutral-800 bg-neutral-950 hover:border-neutral-700 hover:bg-neutral-900'
              }`}
            >
              {isSelected && (
                <div className="absolute top-2 right-2 bg-amber-500 text-neutral-950 rounded-full p-0.5 shadow">
                  <Check className="w-3 h-3 stroke-[3]" />
                </div>
              )}

              {/* Color Bar Preview */}
              <div className="h-10 rounded-lg overflow-hidden flex mb-3 border border-neutral-800">
                <div style={{ backgroundColor: style.primaryColor }} className="w-1/2 h-full" />
                <div style={{ backgroundColor: style.secondaryColor }} className="w-1/4 h-full" />
                <div style={{ backgroundColor: style.accentColor }} className="w-1/4 h-full" />
              </div>

              <div className="space-y-1">
                <div className="text-xs font-bold text-neutral-100 group-hover:text-amber-400 transition-colors">
                  {style.nameVi}
                </div>
                <p className="text-[11px] text-neutral-400 line-clamp-2 leading-relaxed">
                  {style.description}
                </p>
              </div>

              {/* Tag info */}
              <div className="mt-3 pt-2 border-t border-neutral-800/80 flex items-center justify-between text-[10px] text-amber-400/90 font-medium">
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Nẹp Gold LED
                </span>
                {style.referenceImageIndex !== undefined && (
                  <span className="bg-neutral-800 text-neutral-300 px-1.5 py-0.5 rounded text-[9px]">
                    Theo ảnh mẫu #{style.referenceImageIndex + 1}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
