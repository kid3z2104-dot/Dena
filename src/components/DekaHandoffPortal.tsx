import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CustomWallTexture, DecalStyle, WallDimensions } from '../types';
import {
  DEKA_MASTER_PX_PER_MM,
  DEKA_MODULE_HEIGHT_MM,
  DEKA_MODULE_WIDTH_MM,
  DEKA_PRINT_SUBPANELS,
  renderDekaSubPanelCanvasAsync,
} from '../utils/textureGenerator';
import {
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FileCode2,
  FileText,
  FolderOpen,
  Printer,
  Search,
  ShieldCheck,
  Tv,
  ZoomIn,
} from 'lucide-react';

interface Props {
  wallDims: WallDimensions;
  style: DecalStyle;
  customTexture?: CustomWallTexture | null;
}

interface SeamDef {
  id: number;
  code: string;
  nominalMm: number;
  leftFeature: string;
  leftLimitMm: number;
  rightFeature: string;
  rightLimitMm: number;
  note: string;
}

const SEAMS: SeamDef[] = [
  {
    id: 1,
    code: 'P1|P2',
    nominalMm: 900,
    leftFeature: 'Cánh gỗ óc chó kết thúc',
    leftLimitMm: 805,
    rightFeature: 'Khung Origami bắt đầu',
    rightLimitMm: 955,
    note: 'Đi qua khoảng đệm đá tĩnh 150 mm (805–955 mm): gỗ óc chó lề 95 mm, khung Origami lề ≥ 55 mm.',
  },
  {
    id: 2,
    code: 'P2|P3',
    nominalMm: 2100,
    leftFeature: 'Biên trái vùng phẳng MC',
    leftLimitMm: 1460,
    rightFeature: 'Biên phải vùng phẳng MC',
    rightLimitMm: 2740,
    note: 'Đi xuyên tâm mảng Honed Roman Travertine phẳng rộng 1,280 mm sau lưng MC (±640 mm mỗi bên).',
  },
  {
    id: 3,
    code: 'P3|P4',
    nominalMm: 3300,
    leftFeature: 'Khung Origami kết thúc',
    leftLimitMm: 3245,
    rightFeature: 'Cánh gỗ óc chó bắt đầu',
    rightLimitMm: 3395,
    note: 'Đối xứng P1|P2 trong khoảng đệm tĩnh 150 mm (3,245–3,395 mm), không cắt vào lam gỗ hay cạnh Origami.',
  },
];

const OUTFITS = {
  white_vest: {
    label: 'Vest Trắng',
    en: 'White Tailored Vest',
    swatch: '#f4f1ea',
    stop1: '#faf8f4',
    stop2: '#e1dcd2',
    lapel: '#d4cec2',
    inner: '#ffffff',
    ratio: '5.8 : 1',
    verdict: 'Tách biên sắc nét — Không cháy sáng ống kính',
  },
  cream_blazer: {
    label: 'Blazer Kem',
    en: 'Cream Structured Blazer',
    swatch: '#e3d5be',
    stop1: '#eadec9',
    stop2: '#ccbda4',
    lapel: '#bfa98a',
    inner: '#f9f6f0',
    ratio: '3.9 : 1',
    verdict: 'Hài hòa sang trọng — Giữ đường viền vai rõ',
  },
  black_dress: {
    label: 'Đầm Đen',
    en: 'Black Evening Dress',
    swatch: '#171618',
    stop1: '#1d1c20',
    stop2: '#0f0e11',
    lapel: '#29272d',
    inner: '#18171b',
    ratio: '4.6 : 1',
    verdict: 'Tách khối mạnh — Không bết bóng hậu cảnh',
  },
  navy_suit: {
    label: 'Suit Navy',
    en: 'Navy Executive Suit',
    swatch: '#1d2b44',
    stop1: '#233657',
    stop2: '#152238',
    lapel: '#1b2c49',
    inner: '#f2f4f8',
    ratio: '4.1 : 1',
    verdict: 'Tương phản màu nóng–lạnh chuẩn broadcast',
  },
} as const;

type OutfitKey = keyof typeof OUTFITS;

const MANIFEST_ITEMS = [
  { file: 'DEKA_ModuleA_4200x2500mm_Illustrator.svg & _Vector_1to1.pdf', folder: '01_Vector_CAD', specs: '4,200 × 2,500 mm · 1:1 millimeter-exact CAD', format: 'SVG / PDF 1:1' },
  { file: 'DEKA_FullWall_16800x2500mm_LargeCanvas_1to1.svg', folder: '01_Vector_CAD', specs: '16,800 × 2,500 mm · 4 Module A (A|A|A|A)', format: 'SVG 1:1' },
  { file: 'DEKA_FullWall_16800x2500mm_Illustrator_1to10.svg & _Vector.pdf', folder: '01_Vector_CAD', specs: '1:10 Vector PDF 1.4 duyệt thiết kế', format: 'PDF 1.4' },
  { file: 'DEKA_ModuleA_4200x2500mm_Master.psd', folder: '02_Photoshop_PSD', specs: '12,600 × 7,500 px @ 76.2 DPI · 6 Layer + Guide', format: 'PSD Master' },
  { file: 'DEKA_FullWall_16800x2500mm_Master.psd', folder: '02_Photoshop_PSD', specs: '16,800 × 2,500 px @ 25.4 DPI · 7 Layer + Guide', format: 'PSD Full Wall' },
  { file: 'Panel_01..Panel_04 (900 | 1200 | 1200 | 900 mm)', folder: '03_Print_Panels_3pxmm', specs: '2,700×7,500 & 3,600×7,500 px @ 76.2 DPI (3 px/mm)', format: 'Print Panels' },
  { file: 'Studio_Signature_Mockup_CurvedGlass.png & _HeroClose.png', folder: '04_3D_Renders_And_Proofs', specs: '3D Studio Render + Concept 4-Bay & Perspective', format: 'PNG / JPG' },
  { file: 'Proof_01..Proof_07 (Single/Double/Full/Blueprint/4-Outfit/1:1/MC)', folder: '04_3D_Renders_And_Proofs', specs: 'Bộ Proofing Kit kiểm chứng kỹ thuật & ghi hình', format: 'Proof Kit' },
  { file: 'travertine_taupe, honey_onyx, smoked_walnut, split_slate, champagne_bronze, graphite_basalt, mineral_plaster', folder: '05_PBR_Materials', specs: 'Seamless 4K/2K PBR Suite (≤ 4 Material Families)', format: 'PBR 4K/2K' },
];

const QA_ITEMS = [
  { id: 'res', label: 'Khóa mật độ in 3 px/mm (76.2 DPI): Panel 01/04 = 2,700×7,500 px, Panel 02/03 = 3,600×7,500 px.' },
  { id: 'cuts', label: 'Xác nhận vết cắt P1|P2 (900 mm) & P3|P4 (3,300 mm) giữ lề gỗ 95 mm và lề Origami ≥ 55 mm.' },
  { id: 'mc', label: 'Mối ghép trung tâm P2|P3 (2,100 mm) đi qua vùng phẳng Honed Travertine 1,280 mm sau lưng MC.' },
  { id: 'matte', label: 'Cán màng mờ chống chói (Anti-Glare Matte) để không phản xạ đèn cove 2700K vào ống kính.' },
  { id: 'proof', label: 'Đã đối chiếu mẫu in thử 4 nhóm vật liệu (Travertine, Walnut, Basalt/Onyx, Champagne Bronze 4 mm).' },
  { id: 'seq', label: 'Đánh số thứ tự 16 tấm (4 Module A × 4 Panel) đảm bảo ghép liền mạch A | A | A | A.' },
];

const QA_STORAGE_KEY = 'deka_studio_prepress_qa_v1';

export const DekaHandoffPortal: React.FC<Props> = ({ wallDims, style, customTexture = null }) => {
  const artworkUrl = customTexture?.url || style.textureUrl || '/textures/deka_vbevel_v3_module_a.jpg';

  // Blueprint controls
  const [layers, setLayers] = useState({
    cuts: true,
    safety: true,
    mc: true,
    cove: false,
    rulers: true,
  });
  const [driftMm, setDriftMm] = useState<number>(0);
  const [selection, setSelection] = useState<{ type: 'seam' | 'panel'; id: number }>({ type: 'seam', id: 1 });
  const [probe, setProbe] = useState<{ active: boolean; x: number; y: number }>({ active: false, x: 900, y: 1250 });

  // Sub-tabs inside Proofing & Handoff section
  const [subTab, setSubTab] = useState<'mc' | 'loupe' | 'manifest' | 'qa'>('mc');

  // MC 4-Outfit Proofer
  const [outfitKey, setOutfitKey] = useState<OutfitKey>('white_vest');
  const [cameraAspect, setCameraAspect] = useState<'16:9' | '9:16'>('16:9');
  const [covePct, setCovePct] = useState<number>(90);

  // 1:1 Loupe
  const [loupeMm, setLoupeMm] = useState<{ x: number; y: number }>({ x: 900, y: 1250 });
  const [loupeImgReady, setLoupeImgReady] = useState<number>(0);
  const loupeImgRef = useRef<HTMLImageElement | null>(null);
  const loupeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const ticketDialogRef = useRef<HTMLDialogElement | null>(null);

  // Manifest filters
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Pre-Press QA Checklist
  const [qaChecked, setQaChecked] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(QA_STORAGE_KEY) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(QA_STORAGE_KEY, JSON.stringify(qaChecked));
    } catch {
      // Ignore storage errors
    }
  }, [qaChecked]);

  // Cache artwork image once per URL so loupe updates draw instantaneously
  useEffect(() => {
    let active = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!active) return;
      loupeImgRef.current = img;
      setLoupeImgReady((n) => n + 1);
    };
    img.src = artworkUrl;
    return () => {
      active = false;
    };
  }, [artworkUrl]);

  // Draw 1:1 3 px/mm Loupe synchronously from cached image
  useEffect(() => {
    if (subTab !== 'loupe') return;
    const canvas = loupeCanvasRef.current;
    const img = loupeImgRef.current;
    if (!canvas || !img || !img.naturalWidth) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0e0c0a';
    ctx.fillRect(0, 0, w, h);

    const windowMm = 140; // 140 mm * 3 px/mm = 420 px exact 1:1
    const srcW = (windowMm / DEKA_MODULE_WIDTH_MM) * img.naturalWidth;
    const srcH = (windowMm / DEKA_MODULE_HEIGHT_MM) * img.naturalHeight;
    const cx = (loupeMm.x / DEKA_MODULE_WIDTH_MM) * img.naturalWidth;
    const cy = (loupeMm.y / DEKA_MODULE_HEIGHT_MM) * img.naturalHeight;
    const sx = Math.max(0, Math.min(img.naturalWidth - srcW, cx - srcW / 2));
    const sy = Math.max(0, Math.min(img.naturalHeight - srcH, cy - srcH / 2));

    ctx.drawImage(img, sx, sy, srcW, srcH, 0, 0, w, h);

    ctx.strokeStyle = 'rgba(245, 196, 120, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(14, 12, 10, 0.88)';
    ctx.fillRect(14, h - 54, 192, 40);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, h - 24);
    ctx.lineTo(144, h - 24);
    ctx.moveTo(24, h - 30);
    ctx.lineTo(24, h - 18);
    ctx.moveTo(144, h - 30);
    ctx.lineTo(144, h - 18);
    ctx.stroke();
    ctx.fillStyle = '#f5f5f4';
    ctx.font = 'bold 11px ui-monospace, monospace';
    ctx.fillText('40 mm (120 px @ 3 px/mm)', 24, h - 36);
  }, [subTab, loupeMm, loupeImgReady]);

  const cut1 = 900 + driftMm;
  const cut2 = 2100 + driftMm;
  const cut3 = 3300 + driftMm;

  const leftWalnutMargin = cut1 - 805;
  const leftOrigamiMargin = 955 - cut1;
  const rightOrigamiMargin = cut3 - 3245;
  const rightWalnutMargin = 3395 - cut3;

  const showNotice = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice((prev) => (prev === text ? null : prev)), 3200);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const svgPt = pt.matrixTransform(ctm.inverse());
    const x = Math.round(Math.max(0, Math.min(DEKA_MODULE_WIDTH_MM, svgPt.x)));
    const y = Math.round(Math.max(0, Math.min(DEKA_MODULE_HEIGHT_MM, svgPt.y)));
    setProbe({ active: true, x, y });
  };

  const probeInfo = useMemo(() => {
    const x = probe.x;
    let panel = 'Panel_01 (900 mm)';
    if (x >= cut3) panel = 'Panel_04 (900 mm)';
    else if (x >= cut2) panel = 'Panel_03 (1,200 mm)';
    else if (x >= cut1) panel = 'Panel_02 (1,200 mm)';

    let zone = 'Khung Origami Travertine & Khe Onyx';
    if (x <= 805) zone = 'Cánh gỗ óc chó khói (0–805 mm)';
    else if (x < 955) zone = 'Khoảng đệm đá tĩnh P1|P2 (805–955 mm)';
    else if (x >= 1460 && x <= 2740) zone = 'Vùng phẳng MC Honed Travertine (1,280 mm)';
    else if (x > 3245 && x < 3395) zone = 'Khoảng đệm đá tĩnh P3|P4 (3,245–3,395 mm)';
    else if (x >= 3395) zone = 'Cánh gỗ óc chó khói (3,395–4,200 mm)';

    const nearest = [
      { code: 'P1|P2', d: Math.abs(x - cut1) },
      { code: 'P2|P3', d: Math.abs(x - cut2) },
      { code: 'P3|P4', d: Math.abs(x - cut3) },
    ].sort((a, b) => a.d - b.d)[0];

    return { panel, zone, nearest };
  }, [probe.x, cut1, cut2, cut3]);

  const filteredManifest = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MANIFEST_ITEMS.filter((item) => {
      const okFolder = folderFilter === 'all' || item.folder === folderFilter;
      const okQuery = !q || `${item.file} ${item.folder} ${item.specs} ${item.format}`.toLowerCase().includes(q);
      return okFolder && okQuery;
    });
  }, [folderFilter, searchQuery]);

  const handleDownloadSubPanelProof = async (subId: number) => {
    const canvas = await renderDekaSubPanelCanvasAsync({
      subPanelId: subId,
      style,
      customTexture,
      driftMm,
      showSafetyGuides: true,
    });
    const link = document.createElement('a');
    link.download = `DEKA_QuietMonolith_Panel_0${subId}_900-1200_Proof.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showNotice(`Đã xuất ảnh kiểm định Panel_0${subId} (.PNG).`);
  };

  const handleExportSvgBlueprint = () => {
    const svgText = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="4200mm" height="2500mm" viewBox="0 0 4200 2500">
  <title>DEKA Signature Quiet Monolith — Module A Cut Blueprint (900|1200|1200|900 mm)</title>
  <rect x="0" y="0" width="4200" height="2500" fill="#181512" stroke="#c8a878" stroke-width="4" />
  <rect x="0" y="0" width="805" height="2500" fill="#2c1d13" />
  <rect x="3395" y="0" width="805" height="2500" fill="#2c1d13" />
  <rect x="805" y="0" width="150" height="2500" fill="#153226" />
  <rect x="3245" y="0" width="150" height="2500" fill="#153226" />
  <rect x="1460" y="0" width="1280" height="2500" fill="#5c4e40" stroke="#38bdf8" stroke-width="4" stroke-dasharray="24 14" />
  <line x1="${cut1}" y1="0" x2="${cut1}" y2="2500" stroke="#f59e0b" stroke-width="6" stroke-dasharray="30 16" />
  <line x1="${cut2}" y1="0" x2="${cut2}" y2="2500" stroke="#f59e0b" stroke-width="6" stroke-dasharray="30 16" />
  <line x1="${cut3}" y1="0" x2="${cut3}" y2="2500" stroke="#f59e0b" stroke-width="6" stroke-dasharray="30 16" />
  <g fill="#f5f5f4" font-family="monospace" font-size="48">
    <text x="450" y="1250" text-anchor="middle">PANEL 01 (900mm)</text>
    <text x="1500" y="1250" text-anchor="middle">PANEL 02 (1200mm)</text>
    <text x="2700" y="1250" text-anchor="middle">PANEL 03 (1200mm)</text>
    <text x="3750" y="1250" text-anchor="middle">PANEL 04 (900mm)</text>
  </g>
</svg>`;
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'DEKA_ModuleA_4200x2500mm_CutBlueprint_1to1.svg';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showNotice('Đã xuất bản vẽ cắt Vector SVG tỷ lệ 1:1.');
  };

  const buildProductionTicket = () => {
    const qaLines = QA_ITEMS.map((item) => `- [${qaChecked.includes(item.id) ? 'x' : ' '}] ${item.label}`).join('\n');
    return `# PHIẾU LỆNH IN & BÀN GIAO XƯỞNG — DEKA SIGNATURE WALL
Phiên bản: DEKA Signature Quiet Monolith ("Origami Travertine Sanctuary, Micro-Fluted Smoked Walnut & Canyon Light Slits")
Hệ tường hiện tại: ${wallDims.length}m × ${wallDims.height}m (Chuẩn 4 Module A × 4,200 mm = 16,800 × 2,500 mm)
Độ phân giải Print Master: 3 px/mm (76.2 DPI) → 12,600 × 7,500 px / Module A

## 1. CHIA KHỔ IN CHUẨN XƯỞNG (03_Print_Panels_3pxmm/)
- Panel_01:   900 × 2,500 mm | 2,700 × 7,500 px @ 76.2 DPI (X: 0 – 900 mm)
- Panel_02: 1,200 × 2,500 mm | 3,600 × 7,500 px @ 76.2 DPI (X: 900 – 2,100 mm)
- Panel_03: 1,200 × 2,500 mm | 3,600 × 7,500 px @ 76.2 DPI (X: 2,100 – 3,300 mm)
- Panel_04:   900 × 2,500 mm | 2,700 × 7,500 px @ 76.2 DPI (X: 3,300 – 4,200 mm)

## 2. LỀ AN TOÀN VẾT CẮT BẮT BUỘC
- P1|P2 (900 mm) & P3|P4 (3,300 mm): Cánh gỗ kết thúc ở 805 / 3,395 mm (lề 95 mm); Khung Origami bắt đầu 955 / 3,245 mm (lề ≥ 55 mm).
- P2|P3 (2,100 mm): Đi xuyên giữa vùng phẳng Honed Roman Travertine rộng 1,280 mm sau lưng MC.

## 3. CHECKLIST PRE-PRESS (${qaChecked.length}/${QA_ITEMS.length})
${qaLines}`;
  };

  const activeOutfit = OUTFITS[outfitKey];
  const selectedSubPanel = DEKA_PRINT_SUBPANELS.find((p) => p.id === selection.id) || DEKA_PRINT_SUBPANELS[0];
  const selectedSeam = SEAMS.find((s) => s.id === selection.id) || SEAMS[0];

  return (
    <div className="space-y-6">
      {/* Executive Dossier Header */}
      <section className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-amber-400">
              01_DEKA_Signature_Wall/ · Hồ Sơ Kiến Trúc &amp; Bàn Giao In Ấn Chính Thức
            </div>
            <h2 className="text-2xl font-bold text-neutral-100 tracking-tight">
              DEKA Signature Quiet Monolith — Cổng Trình Duyệt &amp; Xưởng In
            </h2>
            <p className="text-xs text-neutral-400 max-w-3xl leading-relaxed">
              “Origami Travertine Sanctuary, Micro-Fluted Smoked Walnut &amp; Canyon Light Slits” — 4 Module A × 4,200 mm ={' '}
              <strong className="text-neutral-200">16,800 × 2,500 mm</strong> liền mạch (<span className="font-mono">A | A | A | A</span>), chuẩn Master{' '}
              <strong className="text-amber-300">3 px/mm (76.2 DPI · 12,600 × 7,500 px)</strong>, chia khổ in{' '}
              <strong className="text-emerald-300">900 | 1200 | 1200 | 900 mm</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportSvgBlueprint}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-neutral-950 hover:bg-neutral-800 text-neutral-200 border border-neutral-700 transition-colors"
            >
              <FileCode2 className="w-4 h-4 text-amber-400" />
              Xuất Blueprint SVG 1:1
            </button>
            <button
              type="button"
              onClick={() => ticketDialogRef.current?.showModal()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-neutral-950 shadow-lg transition-colors"
            >
              <FileText className="w-4 h-4" />
              Phiếu Lệnh In Xưởng
            </button>
          </div>
        </div>

        {notice && (
          <div role="status" aria-live="polite" className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* Key Specs Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">Hệ Tường Toàn Phòng</div>
            <div className="text-sm font-mono font-bold text-neutral-100 mt-1">16,800 × 2,500 mm</div>
            <div className="text-[11px] text-neutral-400 mt-0.5">4 × Module A (42.0 m²)</div>
          </div>
          <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">Print Master 3 px/mm</div>
            <div className="text-sm font-mono font-bold text-amber-300 mt-1">12,600 × 7,500 px</div>
            <div className="text-[11px] text-neutral-400 mt-0.5">76.2 DPI · 4 tấm / Module A</div>
          </div>
          <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">Lề An Toàn Vết Cắt</div>
            <div className="text-sm font-mono font-bold text-emerald-400 mt-1">95 mm / ≥ 55 mm</div>
            <div className="text-[11px] text-neutral-400 mt-0.5">Gỗ 805/3395 · Origami 955/3245</div>
          </div>
          <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">Vùng An Toàn MC</div>
            <div className="text-sm font-mono font-bold text-cyan-300 mt-1">1,280 mm Flat</div>
            <div className="text-[11px] text-neutral-400 mt-0.5">Honed Travertine · 2700K Cove</div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          HERO INTERACTIVE TOOL: 900 | 1200 | 1200 | 900 mm CUT BLUEPRINT
         ==================================================================== */}
      <section className="bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden">
        {/* Toolbar */}
        <div className="px-5 py-3.5 bg-neutral-950/90 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Bật tắt lớp kỹ thuật">
            {(
              [
                ['cuts', 'Vết cắt 900|2100|3300', 'bg-amber-400'],
                ['safety', 'Lề an toàn 95/55mm', 'bg-emerald-400'],
                ['mc', 'Vùng MC 1,280mm', 'bg-cyan-400'],
                ['cove', 'Cove 2700K & Nẹp 4mm', 'bg-orange-300'],
                ['rulers', 'Thước đo mm', 'bg-amber-200'],
              ] as const
            ).map(([key, label, dotClass]) => {
              const active = layers[key];
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                    active
                      ? 'bg-neutral-800 text-neutral-100 border-amber-500/60'
                      : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:text-neutral-200'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${dotClass}`} />
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <label htmlFor="deka-drift-slider" className="text-neutral-400 whitespace-nowrap">
              Mô phỏng sai số dao cắt:
            </label>
            <input
              id="deka-drift-slider"
              type="range"
              min={-25}
              max={25}
              step={1}
              value={driftMm}
              onChange={(e) => setDriftMm(Number(e.target.value))}
              className="w-28 accent-amber-500 cursor-pointer"
            />
            <span className="font-mono font-bold text-amber-300 w-12 text-right">
              {driftMm > 0 ? `+${driftMm}` : driftMm} mm
            </span>
            {driftMm !== 0 && (
              <button
                type="button"
                onClick={() => setDriftMm(0)}
                className="px-2 py-1 rounded-md bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[11px]"
              >
                0 mm
              </button>
            )}
          </div>
        </div>

        {/* Millimeter-Exact SVG Blueprint Stage */}
        <div className="p-4 sm:p-5 bg-[#0c0a09]">
          <svg
            ref={svgRef}
            viewBox="0 -160 4200 2820"
            className="w-full h-auto block select-none"
            role="img"
            aria-label="Sơ đồ cắt khổ 900 | 1200 | 1200 | 900 mm DEKA Module A"
            onPointerMove={handleSvgPointerMove}
            onPointerLeave={() => setProbe((p) => ({ ...p, active: false }))}
          >
            <defs>
              <pattern id="dekaSafeHatch" width="32" height="32" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="32" stroke="#34d399" strokeWidth="5" strokeOpacity="0.4" />
              </pattern>
              <pattern id="dekaMcHatch" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
                <line x1="0" y1="0" x2="0" y2="44" stroke="#38bdf8" strokeWidth="4" strokeOpacity="0.24" />
              </pattern>
              <linearGradient id="dekaCoveGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffbe6b" stopOpacity="0.52" />
                <stop offset="30%" stopColor="#ffbe6b" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#ffbe6b" stopOpacity="0" />
              </linearGradient>
            </defs>

            <image href={artworkUrl} x="0" y="0" width="4200" height="2500" preserveAspectRatio="none" />
            <rect x="0" y="0" width="4200" height="2500" fill="none" stroke="#c8a878" strokeWidth="6" strokeOpacity="0.6" />

            {/* 2700K Cove & 4mm Hairlines */}
            {layers.cove && (
              <g pointerEvents="none">
                <rect x="0" y="0" width="4200" height="480" fill="url(#dekaCoveGrad)" />
                <line x1="805" y1="16" x2="3395" y2="16" stroke="#ffbe6b" strokeWidth="14" strokeLinecap="round" />
                <line x1="1120" y1="20" x2="1675" y2="2480" stroke="#ffbe6b" strokeWidth="10" strokeDasharray="28 16" />
                <line x1="3080" y1="20" x2="2525" y2="2480" stroke="#ffbe6b" strokeWidth="10" strokeDasharray="28 16" />
                <g transform="translate(2100, 125)">
                  <rect x="-360" y="-40" width="720" height="66" rx="8" fill="#14110e" fillOpacity="0.92" stroke="#ffbe6b" strokeWidth="4" />
                  <text x="0" y="6" textAnchor="middle" fill="#ffbe6b" fontFamily="monospace" fontSize="36" fontWeight="700">
                    2700K COVE WASH · 4 mm BRONZE HAIRLINES
                  </text>
                </g>
              </g>
            )}

            {/* MC Safe Zone */}
            {layers.mc && (
              <g pointerEvents="none">
                <rect x="1460" y="0" width="1280" height="2500" fill="url(#dekaMcHatch)" stroke="#38bdf8" strokeWidth="6" strokeDasharray="24 16" />
                <g transform="translate(2100, 2320)">
                  <rect x="-430" y="-44" width="860" height="74" rx="8" fill="#0d171c" fillOpacity="0.94" stroke="#38bdf8" strokeWidth="4" />
                  <text x="0" y="6" textAnchor="middle" fill="#bae6fd" fontFamily="monospace" fontSize="36" fontWeight="700">
                    MC SAFE ZONE · 1,280 mm HONED TRAVERTINE
                  </text>
                </g>
              </g>
            )}

            {/* Safety Buffers */}
            {layers.safety && (
              <g pointerEvents="none">
                <rect x="805" y="0" width={Math.max(0, leftWalnutMargin)} height="2500" fill="url(#dekaSafeHatch)" stroke="#34d399" strokeWidth="4" />
                <rect x={cut1} y="0" width={Math.max(0, leftOrigamiMargin)} height="2500" fill="rgba(52,211,153,0.22)" stroke="#34d399" strokeWidth="4" />
                <line x1="805" y1="0" x2="805" y2="2500" stroke="#34d399" strokeWidth="5" strokeDasharray="14 10" />
                <line x1="955" y1="0" x2="955" y2="2500" stroke="#34d399" strokeWidth="5" strokeDasharray="14 10" />

                <rect x="3245" y="0" width={Math.max(0, rightOrigamiMargin)} height="2500" fill="rgba(52,211,153,0.22)" stroke="#34d399" strokeWidth="4" />
                <rect x={cut3} y="0" width={Math.max(0, rightWalnutMargin)} height="2500" fill="url(#dekaSafeHatch)" stroke="#34d399" strokeWidth="4" />
                <line x1="3245" y1="0" x2="3245" y2="2500" stroke="#34d399" strokeWidth="5" strokeDasharray="14 10" />
                <line x1="3395" y1="0" x2="3395" y2="2500" stroke="#34d399" strokeWidth="5" strokeDasharray="14 10" />
              </g>
            )}

            {/* Interactive Panel Click Zones */}
            {DEKA_PRINT_SUBPANELS.map((p) => {
              const isSelected = selection.type === 'panel' && selection.id === p.id;
              return (
                <rect
                  key={p.id}
                  x={p.startMm}
                  y={0}
                  width={p.widthMm}
                  height={2500}
                  fill={isSelected ? 'rgba(245, 158, 11, 0.14)' : 'transparent'}
                  stroke={isSelected ? '#fbbf24' : 'none'}
                  strokeWidth={isSelected ? 10 : 0}
                  className="cursor-pointer"
                  onClick={() => setSelection({ type: 'panel', id: p.id })}
                />
              );
            })}

            {/* Cut Seam Lines */}
            {layers.cuts && (
              <g>
                {[
                  { id: 1, x: cut1, label: `P1|P2 · ${cut1}` },
                  { id: 2, x: cut2, label: `P2|P3 · ${cut2}` },
                  { id: 3, x: cut3, label: `P3|P4 · ${cut3}` },
                ].map((c) => (
                  <g key={c.id}>
                    <line x1={c.x} y1="-55" x2={c.x} y2="2555" stroke="#f59e0b" strokeWidth="10" strokeDasharray="36 18" />
                    <g transform={`translate(${c.x}, -96)`}>
                      <rect x="-165" y="-36" width="330" height="62" rx="8" fill="#26190a" stroke="#f59e0b" strokeWidth="4" />
                      <text x="0" y="8" textAnchor="middle" fill="#fde68a" fontFamily="monospace" fontSize="36" fontWeight="700">
                        {c.label}
                      </text>
                    </g>
                    <line
                      x1={c.x}
                      y1="0"
                      x2={c.x}
                      y2="2500"
                      stroke="transparent"
                      strokeWidth="90"
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelection({ type: 'seam', id: c.id });
                      }}
                    />
                  </g>
                ))}
              </g>
            )}

            {/* Non-overlapping Safety Callouts (rendered above cut lines with leader lines) */}
            {layers.safety && (
              <g pointerEvents="none">
                <line x1="695" y1="420" x2="880" y2="420" stroke="#34d399" strokeWidth="5" />
                <circle cx="880" cy="420" r="12" fill="#34d399" />
                <g transform="translate(425, 420)">
                  <rect x="-270" y="-62" width="540" height="122" rx="10" fill="#0d1b15" fillOpacity="0.96" stroke="#34d399" strokeWidth="4" />
                  <text x="0" y="-12" textAnchor="middle" fill="#6ee7b7" fontFamily="monospace" fontSize="34" fontWeight="700">
                    GỖ 805mm ({leftWalnutMargin >= 0 ? `+${leftWalnutMargin}` : leftWalnutMargin}mm)
                  </text>
                  <text x="0" y="38" textAnchor="middle" fill="#d1fae5" fontFamily="monospace" fontSize="33">
                    ORIGAMI 955mm ({leftOrigamiMargin >= 0 ? `+${leftOrigamiMargin}` : leftOrigamiMargin}mm)
                  </text>
                </g>

                <line x1="3320" y1="420" x2="3505" y2="420" stroke="#34d399" strokeWidth="5" />
                <circle cx="3320" cy="420" r="12" fill="#34d399" />
                <g transform="translate(3775, 420)">
                  <rect x="-270" y="-62" width="540" height="122" rx="10" fill="#0d1b15" fillOpacity="0.96" stroke="#34d399" strokeWidth="4" />
                  <text x="0" y="-12" textAnchor="middle" fill="#6ee7b7" fontFamily="monospace" fontSize="34" fontWeight="700">
                    ORIGAMI 3245mm ({rightOrigamiMargin >= 0 ? `+${rightOrigamiMargin}` : rightOrigamiMargin}mm)
                  </text>
                  <text x="0" y="38" textAnchor="middle" fill="#d1fae5" fontFamily="monospace" fontSize="33">
                    GỖ 3395mm ({rightWalnutMargin >= 0 ? `+${rightWalnutMargin}` : rightWalnutMargin}mm)
                  </text>
                </g>
              </g>
            )}

            {/* Millimeter Rulers */}
            {layers.rulers && (
              <g pointerEvents="none">
                <line x1="0" y1="2595" x2="4200" y2="2595" stroke="#c8a878" strokeWidth="5" />
                {[0, 900, 2100, 3300, 4200].map((tick) => (
                  <line key={tick} x1={tick} y1="2555" x2={tick} y2="2635" stroke="#c8a878" strokeWidth="5" />
                ))}
                <text x="450" y="2575" textAnchor="middle" fill="#fde68a" fontFamily="monospace" fontSize="40" fontWeight="700">PANEL 01 · 900 mm</text>
                <text x="1500" y="2575" textAnchor="middle" fill="#fde68a" fontFamily="monospace" fontSize="40" fontWeight="700">PANEL 02 · 1,200 mm</text>
                <text x="2700" y="2575" textAnchor="middle" fill="#fde68a" fontFamily="monospace" fontSize="40" fontWeight="700">PANEL 03 · 1,200 mm</text>
                <text x="3750" y="2575" textAnchor="middle" fill="#fde68a" fontFamily="monospace" fontSize="40" fontWeight="700">PANEL 04 · 900 mm</text>
                <text x="20" y="2645" textAnchor="start" fill="#a3a3a3" fontFamily="monospace" fontSize="32">0 mm</text>
                <text x="2100" y="2645" textAnchor="middle" fill="#fde68a" fontFamily="monospace" fontSize="32">2,100 mm (CENTER)</text>
                <text x="4180" y="2645" textAnchor="end" fill="#a3a3a3" fontFamily="monospace" fontSize="32">4,200 mm</text>
              </g>
            )}

            {/* Live Pointer Crosshair */}
            {probe.active && (
              <g pointerEvents="none">
                <line x1={probe.x} y1="0" x2={probe.x} y2="2500" stroke="#ffffff" strokeWidth="4" strokeOpacity="0.65" />
                <line x1="0" y1={probe.y} x2="4200" y2={probe.y} stroke="#ffffff" strokeWidth="4" strokeOpacity="0.35" />
                <circle cx={probe.x} cy={probe.y} r="18" fill="#fbbf24" stroke="#110f0d" strokeWidth="6" />
              </g>
            )}
          </svg>
        </div>

        {/* Live Telemetry Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-5 border-t border-neutral-800 bg-neutral-950 text-xs">
          <div className="p-3 border-r border-b lg:border-b-0 border-neutral-800">
            <div className="text-[10px] uppercase tracking-wider text-neutral-400">Tọa Độ Thực (mm)</div>
            <div className="font-mono font-bold text-neutral-100 mt-0.5">
              X: {probe.x.toLocaleString('en-US')} · Y: {probe.y.toLocaleString('en-US')}
            </div>
          </div>
          <div className="p-3 border-r border-b lg:border-b-0 border-neutral-800">
            <div className="text-[10px] uppercase tracking-wider text-neutral-400">Print Master (3 px/mm)</div>
            <div className="font-mono font-bold text-amber-300 mt-0.5">
              {(probe.x * DEKA_MASTER_PX_PER_MM).toLocaleString('en-US')} × {(probe.y * DEKA_MASTER_PX_PER_MM).toLocaleString('en-US')} px
            </div>
          </div>
          <div className="p-3 border-r border-neutral-800">
            <div className="text-[10px] uppercase tracking-wider text-neutral-400">Khổ In</div>
            <div className="font-mono font-semibold text-neutral-100 mt-0.5">{probeInfo.panel}</div>
          </div>
          <div className="p-3 border-r border-neutral-800">
            <div className="text-[10px] uppercase tracking-wider text-neutral-400">Vùng Kiến Trúc</div>
            <div className="font-medium text-neutral-200 mt-0.5 truncate">{probeInfo.zone}</div>
          </div>
          <div className="p-3 col-span-2 lg:col-span-1">
            <div className="text-[10px] uppercase tracking-wider text-neutral-400">Khoảng Cách Vết Cắt</div>
            <div className={`font-mono font-bold mt-0.5 ${probeInfo.nearest.d <= 25 ? 'text-amber-400' : 'text-emerald-400'}`}>
              Cách {probeInfo.nearest.code}: {probeInfo.nearest.d} mm
            </div>
          </div>
        </div>

        {/* Panel & Seam Cards + Active Detail Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 border-t border-neutral-800">
          <div className="lg:col-span-7 p-5 space-y-4 border-b lg:border-b-0 lg:border-r border-neutral-800">
            <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400">
              Chọn 4 Khổ In (03_Print_Panels_3pxmm/) hoặc 3 Vết Cắt Để Kiểm Định
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {DEKA_PRINT_SUBPANELS.map((p) => {
                const active = selection.type === 'panel' && selection.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelection({ type: 'panel', id: p.id })}
                    className={`text-left p-3 rounded-xl border transition-all ${
                      active
                        ? 'bg-amber-500/15 border-amber-400 text-neutral-100'
                        : 'bg-neutral-950 border-neutral-800 hover:border-neutral-600 text-neutral-200'
                    }`}
                  >
                    <div className="font-mono text-xs font-bold text-amber-400">{p.code}</div>
                    <div className="font-mono text-xs font-semibold mt-0.5">{p.widthMm} × 2,500</div>
                    <div className="font-mono text-[10px] text-neutral-400 mt-0.5">{p.masterPxW}×{p.masterPxH} px</div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {SEAMS.map((s) => {
                const actual = s.nominalMm + driftMm;
                const leftC = actual - s.leftLimitMm;
                const rightC = s.rightLimitMm - actual;
                const pass = s.id === 2 ? leftC >= 100 && rightC >= 100 : leftC >= 15 && rightC >= 15;
                const active = selection.type === 'seam' && selection.id === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelection({ type: 'seam', id: s.id })}
                    className={`text-left p-3 rounded-xl border transition-all ${
                      active
                        ? 'bg-neutral-800 border-amber-400'
                        : 'bg-neutral-950 border-neutral-800 hover:border-neutral-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-neutral-100">{s.code} · {actual}mm</span>
                      <span className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded ${pass ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
                        {pass ? 'PASS' : 'CHECK'}
                      </span>
                    </div>
                    <div className="text-[11px] text-neutral-400 mt-1.5">
                      Trái +{leftC}mm · Phải +{rightC}mm
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 p-5 flex flex-col justify-between gap-4 bg-neutral-950/40">
            {selection.type === 'panel' ? (
              <div className="space-y-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400">
                  KHỔ IN ĐANG CHỌN · {selectedSubPanel.code}
                </div>
                <h3 className="text-lg font-bold text-neutral-100">
                  {selectedSubPanel.code} ({selectedSubPanel.widthMm.toLocaleString('en-US')} × 2,500 mm)
                </h3>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between border-b border-neutral-800 pb-1">
                    <span className="text-neutral-400">Dải tọa độ X:</span>
                    <span className="font-mono text-neutral-100">{selectedSubPanel.startMm} → {selectedSubPanel.endMm} mm</span>
                  </div>
                  <div className="flex justify-between border-b border-neutral-800 pb-1">
                    <span className="text-neutral-400">Print Master 3 px/mm:</span>
                    <span className="font-mono text-amber-300">{selectedSubPanel.masterPxW} × {selectedSubPanel.masterPxH} px @ 76.2 DPI</span>
                  </div>
                </div>
                <p className="text-xs text-neutral-300 bg-neutral-900 border-l-2 border-emerald-400 px-3 py-2 rounded-r-lg">
                  {selectedSubPanel.zoneSummary}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400">
                  KIỂM ĐỊNH ĐƯỜNG CẮT · {selectedSeam.code}
                </div>
                <h3 className="text-lg font-bold text-neutral-100">
                  Vết cắt {selectedSeam.code} tại X = {(selectedSeam.nominalMm + driftMm).toLocaleString('en-US')} mm
                </h3>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between border-b border-neutral-800 pb-1">
                    <span className="text-neutral-400">{selectedSeam.leftFeature} ({selectedSeam.leftLimitMm} mm):</span>
                    <span className="font-mono text-emerald-400 font-bold">
                      Lề còn {selectedSeam.nominalMm + driftMm - selectedSeam.leftLimitMm} mm
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-neutral-800 pb-1">
                    <span className="text-neutral-400">{selectedSeam.rightFeature} ({selectedSeam.rightLimitMm} mm):</span>
                    <span className="font-mono text-emerald-400 font-bold">
                      Lề còn {selectedSeam.rightLimitMm - (selectedSeam.nominalMm + driftMm)} mm
                    </span>
                  </div>
                </div>
                <p className="text-xs text-neutral-300 bg-neutral-900 border-l-2 border-emerald-400 px-3 py-2 rounded-r-lg">
                  {selectedSeam.note}
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-2 border-t border-neutral-800">
              <button
                type="button"
                onClick={() => handleDownloadSubPanelProof(selection.type === 'panel' ? selection.id : Math.min(4, selection.id))}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-neutral-950 transition-colors"
              >
                <Download className="w-4 h-4" />
                Xuất Ảnh Proof Tấm (.PNG)
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetX = selection.type === 'seam' ? selectedSeam.nominalMm : Math.round((selectedSubPanel.startMm + selectedSubPanel.endMm) / 2);
                  setLoupeMm({ x: targetX, y: 1250 });
                  setSubTab('loupe');
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-neutral-800 hover:bg-neutral-700 text-neutral-100 border border-neutral-700 transition-colors"
              >
                <ZoomIn className="w-4 h-4 text-amber-400" />
                Soi 1:1 (3 px/mm)
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          PROOFING KIT, DELIVERABLE MANIFEST & PRE-PRESS QA TABS
         ==================================================================== */}
      <section className="bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden">
        <div
          role="tablist"
          aria-label="Bộ Proofing Kit và Hồ sơ Bàn Giao"
          className="flex items-center gap-1 overflow-x-auto px-4 bg-neutral-950 border-b border-neutral-800"
        >
          {(
            [
              ['mc', 'Proof_05 & 07 · Tách Phông 4 Trang Phục MC', Tv],
              ['loupe', 'Proof_06 · Kính Lúp 1:1 (3 px/mm)', ZoomIn],
              ['manifest', 'Danh Mục 5 Thư Mục Hồ Sơ', FolderOpen],
              ['qa', `Checklist Pre-Press (${qaChecked.length}/${QA_ITEMS.length})`, ClipboardCheck],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = subTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(id)}
                className={`relative flex items-center gap-2 px-4 py-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  active ? 'text-amber-300' : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
                {active && <span className="absolute inset-x-3 bottom-0 h-0.5 bg-amber-400" />}
              </button>
            );
          })}
        </div>

        <div className="p-6">
          {/* TAB 1: MC 4-OUTFIT CONTRAST PROOFER */}
          {subTab === 'mc' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-neutral-950 border border-neutral-800 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex bg-neutral-900 p-1 rounded-lg border border-neutral-800">
                    {(['16:9', '9:16'] as const).map((aspect) => (
                      <button
                        key={aspect}
                        type="button"
                        aria-pressed={cameraAspect === aspect}
                        onClick={() => setCameraAspect(aspect)}
                        className={`px-3 py-1 rounded-md text-xs font-mono font-semibold ${
                          cameraAspect === aspect ? 'bg-amber-500 text-neutral-950' : 'text-neutral-400 hover:text-neutral-200'
                        }`}
                      >
                        {aspect === '16:9' ? '16:9 Broadcast' : '9:16 Livestream Dọc'}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-neutral-400">
                    <label htmlFor="deka-cove-slider">Đèn Cove 2700K:</label>
                    <input
                      id="deka-cove-slider"
                      type="range"
                      min={40}
                      max={120}
                      value={covePct}
                      onChange={(e) => setCovePct(Number(e.target.value))}
                      className="w-24 accent-amber-400"
                    />
                    <span className="font-mono text-amber-300 w-9">{covePct}%</span>
                  </div>
                </div>

                <div
                  className={`relative mx-auto overflow-hidden rounded-lg border border-neutral-700 bg-neutral-900 transition-all ${
                    cameraAspect === '9:16' ? 'max-w-[300px] aspect-[9/16]' : 'w-full aspect-video'
                  }`}
                >
                  <div
                    className="absolute inset-0 bg-center"
                    style={{
                      backgroundImage: `url(${artworkUrl})`,
                      backgroundSize: cameraAspect === '9:16' ? 'auto 118%' : '165% auto',
                      filter: `brightness(${(0.72 + (covePct / 100) * 0.34).toFixed(2)})`,
                    }}
                  />
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background: `linear-gradient(to bottom, rgba(255,190,107,${((covePct / 100) * 0.34).toFixed(2)}), transparent 40%)`,
                    }}
                  />
                  <div className="absolute inset-y-[6%] inset-x-[24%] border border-dashed border-cyan-400/70 pointer-events-none">
                    <span className="inline-block m-1.5 px-1.5 py-0.5 text-[10px] font-mono bg-neutral-950/80 text-cyan-300 rounded">
                      1,280 mm HONED TRAVERTINE
                    </span>
                  </div>
                  <svg
                    viewBox="0 0 280 340"
                    className="absolute bottom-0 left-1/2 -translate-x-1/2 h-[82%] w-auto drop-shadow-2xl"
                    role="img"
                    aria-label={`Mô phỏng MC mặc ${activeOutfit.label}`}
                  >
                    <defs>
                      <linearGradient id="studioMcGrad" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor={activeOutfit.stop1} />
                        <stop offset="100%" stopColor={activeOutfit.stop2} />
                      </linearGradient>
                    </defs>
                    <ellipse cx="140" cy="64" rx="34" ry="42" fill="#cfa284" />
                    <path d="M106 58 C106 24 174 24 174 58 C170 40 156 34 140 34 C124 34 110 40 106 58 Z" fill="#231c18" />
                    <rect x="125" y="100" width="30" height="28" rx="8" fill="#c29375" />
                    <path d="M52 340 L62 174 C66 142 92 126 125 122 L140 162 L155 122 C188 126 214 142 218 174 L228 340 Z" fill="url(#studioMcGrad)" stroke="rgba(0,0,0,0.22)" strokeWidth="2" />
                    <path d="M125 122 L140 198 L155 122 L166 130 L140 218 L114 130 Z" fill={activeOutfit.lapel} opacity="0.82" />
                    <polygon points="128,124 140,185 152,124" fill={activeOutfit.inner} opacity="0.92" />
                  </svg>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-4">
                <div className="text-xs font-mono uppercase tracking-wider text-amber-400">
                  Kiểm Chứng 4 Trang Phục MC Livestream
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {(Object.keys(OUTFITS) as OutfitKey[]).map((key) => {
                    const item = OUTFITS[key];
                    const active = outfitKey === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setOutfitKey(key)}
                        className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                          active
                            ? 'bg-amber-500/15 border-amber-400 text-neutral-100'
                            : 'bg-neutral-950 border-neutral-800 hover:border-neutral-600 text-neutral-200'
                        }`}
                      >
                        <span className="w-7 h-7 rounded-full border border-white/20 shrink-0" style={{ background: item.swatch }} />
                        <span>
                          <span className="block text-xs font-bold">{item.label}</span>
                          <span className="block text-[10px] text-neutral-400">{item.en}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-4 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11px] font-mono uppercase text-neutral-400">Tỷ lệ tách phông</span>
                    <span className="text-2xl font-mono font-bold text-emerald-400">{activeOutfit.ratio}</span>
                  </div>
                  <div className="text-xs font-semibold text-neutral-100">{activeOutfit.verdict}</div>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    Khoảng phẳng Honed Roman Travertine rộng 1,280 mm kết hợp ánh sáng cove 2700K gián tiếp giữ độ tương phản rõ cho cả trang phục sáng và tối mà không gây chói ống kính.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: 1:1 PRINT RESOLUTION LOUPE */}
          {subTab === 'loupe' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-3">
                <div
                  className="relative rounded-xl overflow-hidden border border-neutral-700 cursor-crosshair aspect-[4200/2500] bg-neutral-950"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const rx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                    const ry = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                    setLoupeMm({
                      x: Math.round(rx * DEKA_MODULE_WIDTH_MM),
                      y: Math.round(ry * DEKA_MODULE_HEIGHT_MM),
                    });
                  }}
                >
                  <img src={artworkUrl} alt="Module A để soi 1:1" className="w-full h-full object-cover block" />
                  <div
                    className="absolute w-[14%] aspect-square border-2 border-amber-400 bg-amber-400/10 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                    style={{
                      left: `${(loupeMm.x / DEKA_MODULE_WIDTH_MM) * 100}%`,
                      top: `${(loupeMm.y / DEKA_MODULE_HEIGHT_MM) * 100}%`,
                    }}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    ['Vết cắt P1|P2 (900mm)', 900, 1250],
                    ['Khe sáng Onyx', 1400, 1100],
                    ['Tâm MC (2100mm)', 2100, 1250],
                    ['Lam óc chó khói', 400, 1250],
                  ].map(([label, x, y]) => (
                    <button
                      key={String(label)}
                      type="button"
                      onClick={() => setLoupeMm({ x: Number(x), y: Number(y) })}
                      className="px-3 py-1.5 rounded-lg text-xs bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-300"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 space-y-3">
                <canvas
                  ref={loupeCanvasRef}
                  width={420}
                  height={420}
                  className="w-full max-w-[360px] aspect-square rounded-xl border border-amber-500/50 bg-neutral-950 block"
                />
                <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3.5 space-y-1.5 text-xs font-mono">
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Tâm soi (mm):</span>
                    <span className="text-neutral-100">{loupeMm.x} × {loupeMm.y} mm</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Master PSD (3 px/mm):</span>
                    <span className="text-amber-300">{loupeMm.x * 3} × {loupeMm.y * 3} px</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Nẹp đồng 4 mm:</span>
                    <span className="text-emerald-400">12 px @ 76.2 DPI</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: DELIVERABLE MANIFEST */}
          {subTab === 'manifest' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {['all', '01_Vector_CAD', '02_Photoshop_PSD', '03_Print_Panels_3pxmm', '04_3D_Renders_And_Proofs', '05_PBR_Materials'].map(
                    (folder) => (
                      <button
                        key={folder}
                        type="button"
                        aria-pressed={folderFilter === folder}
                        onClick={() => setFolderFilter(folder)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-mono border ${
                          folderFilter === folder
                            ? 'bg-amber-500 text-neutral-950 border-amber-400 font-bold'
                            : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:text-neutral-200'
                        }`}
                      >
                        {folder === 'all' ? 'Tất cả (5 thư mục)' : folder}
                      </button>
                    )
                  )}
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm tập tin, DPI..."
                    aria-label="Tìm kiếm trong danh mục hồ sơ"
                    className="bg-neutral-950 border border-neutral-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-neutral-200 w-56"
                  />
                </div>
              </div>

              <div className="overflow-x-auto border border-neutral-800 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-neutral-950 text-neutral-400 font-mono uppercase text-[10px]">
                    <tr>
                      <th scope="col" className="p-3 border-b border-neutral-800">Tập Tin / Nhóm</th>
                      <th scope="col" className="p-3 border-b border-neutral-800">Thư Mục</th>
                      <th scope="col" className="p-3 border-b border-neutral-800">Thông Số Kỹ Thuật</th>
                      <th scope="col" className="p-3 border-b border-neutral-800">Định Dạng</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800/80">
                    {filteredManifest.map((item) => (
                      <tr key={item.file} className="hover:bg-neutral-800/40">
                        <th scope="row" className="p-3 font-mono font-semibold text-neutral-100">{item.file}</th>
                        <td className="p-3 font-mono text-amber-400 whitespace-nowrap">{item.folder}/</td>
                        <td className="p-3 text-neutral-300">{item.specs}</td>
                        <td className="p-3">
                          <span className="inline-block whitespace-nowrap px-2 py-0.5 rounded bg-neutral-950 border border-neutral-700 font-mono text-[10px] text-neutral-200">
                            {item.format}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: PRE-PRESS QA CHECKLIST */}
          {subTab === 'qa' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 space-y-2.5">
                {QA_ITEMS.map((item) => {
                  const checked = qaChecked.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                        checked
                          ? 'bg-emerald-500/10 border-emerald-500/40 text-neutral-100'
                          : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setQaChecked((prev) =>
                            prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id]
                          )
                        }
                        className="mt-0.5 accent-emerald-500 w-4 h-4 shrink-0"
                      />
                      <span className="text-xs leading-relaxed">{item.label}</span>
                    </label>
                  );
                })}
              </div>

              <div className="lg:col-span-4 bg-neutral-950 border border-neutral-800 rounded-xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400">
                    Tiến Độ Nghiệm Thu Xưởng In
                  </div>
                  <div className="text-2xl font-mono font-bold text-neutral-100">
                    {qaChecked.length} / {QA_ITEMS.length} Đã Duyệt
                  </div>
                  <div className="w-full h-2 bg-neutral-900 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 transition-all"
                      style={{ width: `${Math.round((qaChecked.length / QA_ITEMS.length) * 100)}%` }}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => ticketDialogRef.current?.showModal()}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-neutral-950"
                  >
                    <Printer className="w-4 h-4" />
                    Mở Phiếu Lệnh In Xưởng
                  </button>
                  <button
                    type="button"
                    onClick={() => setQaChecked([])}
                    className="w-full px-3 py-2 rounded-xl text-xs text-neutral-400 hover:text-neutral-200 bg-neutral-900 border border-neutral-800"
                  >
                    Đặt lại checklist
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Native Modal Dialog: Print-Shop Production Handoff Ticket */}
      <dialog
        ref={ticketDialogRef}
        aria-labelledby="deka-ticket-title"
        className="bg-neutral-900 text-neutral-100 border border-amber-500/50 rounded-2xl p-0 max-w-2xl w-[94vw] backdrop:bg-black/75 m-auto"
      >
        <div className="flex items-center justify-between px-5 py-4 bg-neutral-950 border-b border-neutral-800">
          <h3 id="deka-ticket-title" className="text-base font-bold text-amber-300 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5" />
            Phiếu Lệnh In &amp; Bàn Giao Xưởng — DEKA Quiet Monolith
          </h3>
          <button
            type="button"
            onClick={() => ticketDialogRef.current?.close()}
            className="px-2.5 py-1 rounded-lg text-xs bg-neutral-800 hover:bg-neutral-700 text-neutral-200"
          >
            Đóng
          </button>
        </div>
        <div className="p-5 max-h-[60vh] overflow-y-auto">
          <pre className="text-xs font-mono leading-relaxed whitespace-pre-wrap bg-neutral-950 border border-neutral-800 rounded-xl p-4 text-neutral-200">
            {buildProductionTicket()}
          </pre>
        </div>
        <div className="flex flex-wrap justify-end gap-2 px-5 py-3.5 bg-neutral-950 border-t border-neutral-800">
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(buildProductionTicket());
                showNotice('Đã sao chép Phiếu Lệnh In vào clipboard.');
              } catch {
                showNotice('Không thể sao chép — hãy tải file .MD.');
              }
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-neutral-800 hover:bg-neutral-700 text-neutral-100"
          >
            <Copy className="w-3.5 h-3.5" />
            Sao chép
          </button>
          <button
            type="button"
            onClick={() => {
              const blob = new Blob([buildProductionTicket()], { type: 'text/markdown;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'DEKA_QuietMonolith_Print_Ticket.md';
              a.click();
              window.setTimeout(() => URL.revokeObjectURL(url), 1000);
              showNotice('Đã tải Phiếu Lệnh In (.md).');
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-neutral-950"
          >
            <Download className="w-3.5 h-3.5" />
            Tải Xuống (.MD)
          </button>
        </div>
      </dialog>
    </div>
  );
};
