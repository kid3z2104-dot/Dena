import React, { useMemo, useState } from 'react';
import { BoQItem, WallDimensions } from '../types';
import { calculateWallPanels } from '../utils/textureGenerator';
import { Calculator, Check, FileText } from 'lucide-react';

interface Props {
  wallDims: WallDimensions;
}

const DEFAULT_PRICES: Record<string, number> = {
  decal_uv_3d: 280000,
  led_strip_aluminium: 120000,
  stainless_trim_gold: 85000,
  led_power_supply: 450000,
  installation_labor: 90000,
  transport_glue: 850000,
};

export const CostEstimatorModal: React.FC<Props> = ({ wallDims }) => {
  const [unitPrices, setUnitPrices] = useState<Record<string, number>>(DEFAULT_PRICES);

  const panels = useMemo(() => calculateWallPanels(wallDims), [wallDims]);
  const totalPanels = panels.length;
  const wallArea = parseFloat((wallDims.length * wallDims.height).toFixed(2));
  const printAreaWithWastage = parseFloat((wallArea * 1.05).toFixed(2));
  const ledMeters = parseFloat((totalPanels * wallDims.height + wallDims.length * 2).toFixed(1));
  const trimMeters = Math.round(totalPanels * wallDims.height * 1.2);
  const psuCount = Math.max(1, Math.ceil(ledMeters / 30));

  // Reactively compute BoQ whenever wallDims or custom unit prices change
  const items: BoQItem[] = useMemo(() => {
    const raw: Omit<BoQItem, 'unitPriceVnd' | 'totalVnd'>[] = [
      {
        id: 'decal_uv_3d',
        nameVi: `In Decal PVC 3D Vân Đá & Gỗ Nổi UV Khổ Lớn (${wallDims.panelWidth}m × ${wallDims.height}m)`,
        nameEn: 'Large Format UV 3D Decal Printing',
        unit: 'm²',
        quantity: printAreaWithWastage,
        category: 'decal',
      },
      {
        id: 'led_strip_aluminium',
        nameVi: 'Thanh Nhôm Định Hình LED & Dây Đèn LED 12V 2835 Warm White 2700K',
        nameEn: 'LED Profile Aluminium & 12V Strip',
        unit: 'mét',
        quantity: ledMeters,
        category: 'led',
      },
      {
        id: 'stainless_trim_gold',
        nameVi: 'Nẹp Đồng Champagne / Inox Mạ Vàng 12mm Giáp Mí Tấm',
        nameEn: 'Brushed Champagne Bronze / Gold Trim',
        unit: 'mét',
        quantity: trimMeters,
        category: 'trim',
      },
      {
        id: 'led_power_supply',
        nameVi: 'Bộ Nguồn Đèn LED 12V-33A 400W Công Suất Cao',
        nameEn: '12V 400W Power Supply Unit',
        unit: 'Bộ',
        quantity: psuCount,
        category: 'led',
      },
      {
        id: 'installation_labor',
        nameVi: 'Nhân Công Thi Công Dán Chồng Mí & Đi Dây Điện LED',
        nameEn: 'Installation & Wiring Labor',
        unit: 'm²',
        quantity: wallArea,
        category: 'labor',
      },
      {
        id: 'transport_glue',
        nameVi: 'Keo Bồi Tường Chuyên Dụng Decal & Vận Chuyển Tận Nơi',
        nameEn: 'Specialist Wall Adhesive & Delivery',
        unit: 'Gói',
        quantity: 1,
        category: 'transport',
      },
    ];

    return raw.map((item) => {
      const price = unitPrices[item.id] ?? DEFAULT_PRICES[item.id] ?? 0;
      return {
        ...item,
        unitPriceVnd: price,
        totalVnd: Math.round(item.quantity * price),
      };
    });
  }, [wallDims.panelWidth, wallDims.height, printAreaWithWastage, ledMeters, trimMeters, psuCount, wallArea, unitPrices]);

  const handleUnitPriceChange = (id: string, rawValue: string) => {
    const parsed = Number(rawValue);
    const safePrice = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    setUnitPrices((prev) => ({ ...prev, [id]: safePrice }));
  };

  const grandTotalVnd = items.reduce((sum, item) => sum + item.totalVnd, 0);

  const formatVnd = (num: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);
  };

  const handleExportQuote = () => {
    const text = `
BẢNG DỰ TOÁN CHI PHÍ THI CÔNG DECAL 3D & ĐÈN LED (${wallDims.length}m × ${wallDims.height}m)
============================================================
Kích thước mảng tường: ${wallDims.length}m × ${wallDims.height}m (${wallArea} m²)
Khổ tấm decal ghép: ${wallDims.panelWidth}m × ${wallDims.height}m (${totalPanels} tấm)

CHI TIẾT HẠNG MỤC:
${items.map((it, idx) => `${idx + 1}. ${it.nameVi}\n   SL: ${it.quantity} ${it.unit} | Đơn giá: ${formatVnd(it.unitPriceVnd)} | Thành tiền: ${formatVnd(it.totalVnd)}`).join('\n\n')}

------------------------------------------------------------
TỔNG CỘNG CHI PHÍ THI CÔNG: ${formatVnd(grandTotalVnd)}
(Đã bao gồm vật tư, in ấn UV 3D, nhân công & lắp đèn LED)
    `.trim();

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Bao_Gia_Thi_Cong_Decal_3D_Wall_${wallDims.length}m.txt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-6">
      {/* Title */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-neutral-100 flex items-center gap-2">
            <Calculator className="w-5 h-5 text-amber-400" />
            Bảng Báo Giá & Dự Toán Vật Tư Thi Công (BoQ Construction Quote)
          </h3>
          <p className="text-xs text-neutral-400 mt-1">
            Tính toán tự động cho mảng tường{' '}
            <strong className="text-amber-400">
              {wallDims.length}m × {wallDims.height}m
            </strong>{' '}
            ({wallArea}m²) dán {totalPanels} tấm decal 3D.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportQuote}
          className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 font-semibold px-4 py-2 rounded-xl text-xs shadow-lg transition-all"
        >
          <FileText className="w-4 h-4" /> Xuất Báo Giá File (.TXT)
        </button>
      </div>

      {/* Quote Table */}
      <div className="overflow-x-auto bg-neutral-950 rounded-xl border border-neutral-800">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-neutral-900 text-neutral-400 border-b border-neutral-800 uppercase text-[11px] font-semibold">
              <th className="p-3.5">STT</th>
              <th className="p-3.5">Nội dung vật tư / Hạng mục</th>
              <th className="p-3.5 text-center">ĐVT</th>
              <th className="p-3.5 text-center">Số lượng</th>
              <th className="p-3.5 text-right">Đơn giá (VNĐ)</th>
              <th className="p-3.5 text-right">Thành tiền (VNĐ)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800/80 text-neutral-200">
            {items.map((item, index) => (
              <tr key={item.id} className="hover:bg-neutral-900/50 transition-colors">
                <td className="p-3.5 text-neutral-500 font-mono">{index + 1}</td>
                <td className="p-3.5">
                  <div className="font-semibold text-neutral-100">{item.nameVi}</div>
                  <div className="text-[10px] text-neutral-400">{item.nameEn}</div>
                </td>
                <td className="p-3.5 text-center text-neutral-400 font-mono">{item.unit}</td>
                <td className="p-3.5 text-center font-bold text-amber-300 font-mono">{item.quantity}</td>
                <td className="p-3.5 text-right">
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    aria-label={`Đơn giá ${item.nameVi}`}
                    value={item.unitPriceVnd}
                    onChange={(e) => handleUnitPriceChange(item.id, e.target.value)}
                    className="w-28 bg-neutral-900 border border-neutral-700 focus:border-amber-400 rounded px-2 py-1 text-right font-mono text-xs text-amber-400 font-semibold outline-none"
                  />
                </td>
                <td className="p-3.5 text-right font-bold text-emerald-400 font-mono">
                  {formatVnd(item.totalVnd)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-neutral-900/90 text-neutral-100 font-bold border-t-2 border-amber-500/50">
              <td colSpan={5} className="p-4 text-right text-sm">
                TỔNG CHI PHÍ DỰ TOÁN TRỌN GÓI:
              </td>
              <td className="p-4 text-right text-base text-amber-400 font-mono">
                {formatVnd(grandTotalVnd)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Summary Note */}
      <div className="bg-neutral-950 p-4 rounded-xl border border-neutral-800 flex items-start gap-3 text-xs text-neutral-400">
        <Check className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
        <div>
          <strong className="text-neutral-200">Ghi chú thi công:</strong> Báo giá trên áp dụng cho công trình có sẵn mặt bằng tường phẳng mịn. Đơn giá có thể thay đổi tùy thuộc vào vị trí thi công thực tế và yêu cầu nẹp viền cao cấp.
        </div>
      </div>
    </div>
  );
};
