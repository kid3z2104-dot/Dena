import React, { useEffect, useId, useRef, useState } from 'react';
import { DecalStyle, WallDimensions } from '../types';
import { calculateWallPanels } from '../utils/textureGenerator';
import { Sparkles, Bot, RefreshCw, Copy, Check, Wand2, X } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  style: DecalStyle;
  wallDims: WallDimensions;
  onApplyAiStyle: (updatedStyle: DecalStyle) => void;
}

export const AiTextureModal: React.FC<Props> = ({
  isOpen,
  onClose,
  style,
  wallDims,
  onApplyAiStyle,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  const [prompt, setPrompt] = useState<string>(
    `Thiết kế vách trang trí 3D đá Roman Travertine vát V-Bevel kết hợp lam gỗ óc chó khói 28mm, nẹp đồng Champagne Brushed và khe đèn LED 2700K giấu cạnh cho mảng tường ${wallDims.length}m × ${wallDims.height}m.`
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [aiResponse, setAiResponse] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      if (isOpen) onClose();
    };

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    const supportsClosedBy = typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;
    const handlePointerDown = (e: PointerEvent) => {
      pressedOutsideRef.current = isOutside(e);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutsideRef.current && isOutside(e)) {
        dialog.close();
      }
      pressedOutsideRef.current = false;
    };

    dialog.addEventListener('close', handleClose);
    if (!supportsClosedBy) {
      dialog.addEventListener('pointerdown', handlePointerDown);
      dialog.addEventListener('pointerup', handlePointerUp);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (!supportsClosedBy) {
        dialog.removeEventListener('pointerdown', handlePointerDown);
        dialog.removeEventListener('pointerup', handlePointerUp);
      }
    };
  }, [isOpen, onClose]);

  const buildLocalFallback = () => {
    const panels = calculateWallPanels(wallDims);
    const fullCount = panels.filter((p) => !p.isPartial).length;
    const partial = panels.find((p) => p.isPartial);
    const splitText = partial
      ? `${fullCount} tấm ${wallDims.panelWidth}m × ${wallDims.height}m + 1 tấm ${partial.width}m × ${wallDims.height}m`
      : `${fullCount} tấm chuẩn ${wallDims.panelWidth}m × ${wallDims.height}m liền mạch`;

    return `Hệ thống gợi ý thiết kế decal 3D (${wallDims.length}m × ${wallDims.height}m):\n\n1. Phong cách áp dụng: ${style.nameVi}\n2. Vật liệu chủ đạo: Đá Roman Travertine dập nổi 3D & lam gỗ óc chó khói 28mm\n3. Nẹp trang trí: Đồng Champagne Brushed 3mm tại mép vát V-Bevel\n4. Đèn hắt: LED dây 2835 12V màu Warm Amber (2700K) giấu cạnh chống chói camera\n5. Phân khổ in: ${splitText} (giáp mí ${wallDims.overlapMargin}mm)`;
  };

  const handleGenerateAiPrompt = async () => {
    setIsLoading(true);
    setAiResponse('');

    try {
      const res = await fetch('/api/ai-decal-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, wallDims, currentStyle: style.nameVi }),
      });
      const data = await res.json();
      setAiResponse(data.result || buildLocalFallback());
    } catch {
      setAiResponse(buildLocalFallback());
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(aiResponse);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleApplyOptimizedLed = () => {
    onApplyAiStyle({
      ...style,
      hasLedStrips: true,
      ledColor: '#ffb74d',
      ledIntensity: 2.2,
    });
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="m-auto w-[calc(100%-2rem)] max-w-2xl bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-5 shadow-2xl text-neutral-100"
    >
      <div className="flex items-center justify-between border-b border-neutral-800 pb-4">
        <div className="flex items-center gap-2">
          <Bot className="w-6 h-6 text-amber-400" />
          <h1 id={titleId} className="text-base font-bold text-neutral-100">
            Trợ Lý AI Gợi Ý Mẫu Decal & Texture 3D Liền Mạch
          </h1>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng trợ lý AI"
          className="text-neutral-400 hover:text-neutral-100 p-1 rounded-lg transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-3">
        <label htmlFor="ai-texture-prompt" className="text-xs text-neutral-300 font-medium block">
          Mô tả ý tưởng hoặc phong cách không gian mong muốn:
        </label>
        <textarea
          id="ai-texture-prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={3}
          autoFocus
          className="w-full bg-neutral-950 border border-neutral-700 text-neutral-200 rounded-xl p-3 text-xs outline-none focus:border-amber-400"
        />

        <button
          type="button"
          onClick={handleGenerateAiPrompt}
          disabled={isLoading}
          className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-neutral-950 font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg transition-all disabled:opacity-60"
        >
          {isLoading ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" /> Đang phân tích không gian phòng {wallDims.length}m...
            </>
          ) : (
            <>
              <Wand2 className="w-4 h-4" /> Tạo Bối Cảnh Texture 3D Chuẩn In UV
            </>
          )}
        </button>
      </div>

      {aiResponse && (
        <div className="bg-neutral-950 p-4 rounded-xl border border-neutral-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> Kết Quả Đề Xuất Phối Cảnh & Thông Số Vật Tư:
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleApplyOptimizedLed}
                className="text-xs bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 px-2.5 py-1 rounded-lg font-semibold transition-colors"
              >
                Áp dụng LED 2700K
              </button>
              <button
                type="button"
                onClick={copyToClipboard}
                className="text-xs text-neutral-400 hover:text-amber-400 flex items-center gap-1"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Đã sao chép' : 'Sao chép'}
              </button>
            </div>
          </div>

          <pre className="text-xs text-neutral-300 whitespace-pre-wrap font-sans leading-relaxed">
            {aiResponse}
          </pre>
        </div>
      )}
    </dialog>
  );
};
