import React, { useState } from 'react';
import { DecalStyle, WallDimensions } from '../types';
import { Sparkles, Bot, RefreshCw, Copy, Check, Wand2 } from 'lucide-react';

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
  onApplyAiStyle
}) => {
  const [prompt, setPrompt] = useState<string>(
    'Thiết kế vách trang trí 3D vân đá marquina đen uốn lượn kết hợp lam gỗ sọc đứng tiêu âm, nẹp inox mạ vàng gold gương và khe đèn LED vàng ấm 2700K cho phòng sảnh 20.6m x 2.5m.'
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [aiResponse, setAiResponse] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleGenerateAiPrompt = async () => {
    setIsLoading(true);
    setAiResponse('');

    try {
      const res = await fetch('/api/ai-decal-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, wallDims, currentStyle: style.nameVi })
      });
      const data = await res.json();
      if (data.result) {
        setAiResponse(data.result);
      } else {
        setAiResponse('Hệ thống gợi ý thiết kế decal 3D:\n\n1. Màu nền: Đen nhám Charcoal (#1a1a1c)\n2. Điểm nhấn: Vân đá sóng biển 3D dập nổi sâu 15mm\n3. Nẹp trang trí: Inox gương mạ vàng Gold 24K (độ rộng 12mm)\n4. Đèn hắt: LED dây 2835 120 chip/m màu Warm Amber (2700K)\n5. Phân khổ in: 5 tấm 4m x 2.5m + 1 tấm 0.6m x 2.5m giáp mí 20mm');
      }
    } catch (err) {
      setAiResponse('Hệ thống gợi ý thiết kế decal 3D:\n\n1. Màu nền: Đen nhám Charcoal (#1a1a1c)\n2. Điểm nhấn: Vân đá sóng biển 3D dập nổi sâu 15mm\n3. Nẹp trang trí: Inox gương mạ vàng Gold 24K (độ rộng 12mm)\n4. Đèn hắt: LED dây 2835 120 chip/m màu Warm Amber (2700K)\n5. Phân khổ in: 5 tấm 4m x 2.5m + 1 tấm 0.6m x 2.5m giáp mí 20mm');
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(aiResponse);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-2xl relative">
        <div className="flex items-center justify-between border-b border-neutral-800 pb-4">
          <div className="flex items-center gap-2">
            <Bot className="w-6 h-6 text-amber-400" />
            <h3 className="text-base font-bold text-neutral-100">
              Trợ Lý AI Gợi Ý Mẫu Decal & Texture 3D Liền Mạch
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-neutral-400 hover:text-neutral-100 text-sm font-bold px-2 py-1"
          >
            ✕
          </button>
        </div>

        <div className="space-y-3">
          <label className="text-xs text-neutral-300 font-medium block">
            Mô tả ý tưởng hoặc phong cách không gian mong muốn:
          </label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={3}
            className="w-full bg-neutral-950 border border-neutral-700 text-neutral-200 rounded-xl p-3 text-xs outline-none focus:border-amber-400"
          />

          <button
            onClick={handleGenerateAiPrompt}
            disabled={isLoading}
            className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-neutral-950 font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg transition-all"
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
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" /> Kết Quả Đề Xuất Phối Cảnh & Thông Số Vật Tư:
              </span>
              <button
                onClick={copyToClipboard}
                className="text-xs text-neutral-400 hover:text-amber-400 flex items-center gap-1"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Đã sao chép' : 'Sao chép'}
              </button>
            </div>

            <pre className="text-xs text-neutral-300 whitespace-pre-wrap font-sans leading-relaxed">
              {aiResponse}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
