import React, { useState } from 'react';
import { BoQItem, WallDimensions } from '../types';
import { Calculator, Download, DollarSign, Check, FileText } from 'lucide-react';

interface Props {
  wallDims: WallDimensions;
}

export const CostEstimatorModal: React.FC<Props> = ({ wallDims }) => {
  const wallArea = parseFloat((wallDims.length * wallDims.height).toFixed(2));
  const printAreaWithWastage = parseFloat((wallArea * 1.05).toFixed(2));
  const fullPanelsCount = Math.ceil(wallDims.length / wallDims.panelWidth);
  const ledMeters = parseFloat((fullPanelsCount * wallDims.height + wallDims.length * 2).toFixed(1));

  // Initial BoQ items
  const [items, setItems] = useState<BoQItem[]>([
    {
      id: 'decal_uv_3d',
      nameVi: 'In Decal PVC 3D Vân Đá & Gỗ Nổi UV Khổ Lớn (4m × 2.5m)',
      nameEn: 'Large Format UV 3D Decal Printing',
      unit: 'm²',
      quantity: printAreaWithWastage,
      unitPriceVnd: 280000,
      totalVnd: printAreaWithWastage * 280000,
      category: 'decal'
    },
    {
      id: 'led_strip_aluminium',
      nameVi: 'Thanh Nhôm Định Hình LED & Dây Đèn LED 12V 2835 Warm White',
      nameEn: 'LED Profile Aluminium & 12V Strip',
      unit: 'mét',
      quantity: ledMeters,
      unitPriceVnd: 120000,
      totalVnd: ledMeters * 120000,
      category: 'led'
    },
    {
      id: 'stainless_trim_gold',
      nameVi: 'Nẹp Inox Mạ Vàng Mirror Gold 12mm Giáp Mí Tấm',
      nameEn: 'Stainless Steel Gold Mirror Trim',
      unit: 'mét',
      quantity: Math.round(fullPanelsCount * wallDims.height * 1.2),
      unitPriceVnd: 85000,
      totalVnd: Math.round(fullPanelsCount * wallDims.height * 1.2) * 85000,
      category: 'trim'
    },
    {
      id: 'led_power_supply',
      nameVi: 'Bộ Nguồn Đèn LED 12V-33A 400W Công Suất Cao',
      nameEn: '12V 400W Power Supply Unit',
      unit: 'Bộ',
      quantity: 2,
      unitPriceVnd: 450000,
      totalVnd: 900000,
      category: 'led'
    },
    {
      id: 'installation_labor',
      nameVi: 'Nhân Công Thi Công Dán Chồng Mí & Đi Dây Điện LED',
      nameEn: 'Installation & Wiring Labor',
      unit: 'm²',
      quantity: wallArea,
      unitPriceVnd: 90000,
      totalVnd: wallArea * 90000,
      category: 'labor'
    },
    {
      id: 'transport_glue',
      nameVi: 'Keo Bồi Tường Chuyên Dụng Decal & Vận Chuyển Tận Nơi',
      nameEn: 'Specialist Wall Adhesive & Delivery',
      unit: 'Gói',
      quantity: 1,
      unitPriceVnd: 850000,
      totalVnd: 850000,
      category: 'transport'
    }
  ]);

  const handleUnitPriceChange = (id: string, newPrice: number) => {
    setItems(prev =>
      prev.map(item =>
        item.id === id
          ? { ...item, unitPriceVnd: newPrice, totalVnd: item.quantity * newPrice }
          : item
      )
    );
  };

  const grandTotalVnd = items.reduce((sum, item) => sum + item.totalVnd, 0);

  const formatVnd = (num: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);
  };

  const handleExportQuote = () => {
    const text = `
BẢNG DỰ TOÁN CHI PHÍ THI CÔNG DECAL 3D & ĐÈN LED (20.6m x 2.5m)
============================================================
Kích thước mảng tường: ${wallDims.length}m x ${wallDims.height}m (${wallArea} m²)
Khổ tấm decal ghép: ${wallDims.panelWidth}m x ${wallDims.height}m (${fullPanelsCount} tấm)

CHI TIẾT HẠNG MỤC:
${items.map((it, idx) => `${idx + 1}. ${it.nameVi}\n   SL: ${it.quantity} ${it.unit} | Đơn giá: ${formatVnd(it.unitPriceVnd)} | Thành tiền: ${formatVnd(it.totalVnd)}`).join('\n\n')}

------------------------------------------------------------
TỔNG CỘNG CHI PHÍ THI CÔNG: ${formatVnd(grandTotalVnd)}
(Đã bao gồm vật tư, in ấn UV 3D, nhân công & lắp đèn LED)
    `.trim();

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `Bao_Gia_Thi_Cong_Decal_3D_Wall_${wallDims.length}m.txt`;
    link.click();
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
            Tính toán tự động cho mảng tường <strong className="text-amber-400">{wallDims.length}m × {wallDims.height}m</strong> ({wallArea}m²) dán {fullPanelsCount} tấm decal 3D.
          </p>
        </div>

        <button
          onClick={handleExportQuote}
          className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 font-semibold px-4 py-2 rounded-xl text-xs shadow-lg transition-all"
        >
          <FileText className="w-4 h-4" /> Xuất Báo Giá File (.TXT/PDF)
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
                    value={item.unitPriceVnd}
                    onChange={(e) => handleUnitPriceChange(item.id, Number(e.target.value))}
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
