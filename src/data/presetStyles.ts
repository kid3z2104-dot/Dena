import { DecalStyle } from '../types';

export const PRESET_STYLES: DecalStyle[] = [
  {
    id: 'luxury_black_gold',
    name: 'Luxury Black Stone & Gold LED Slats',
    nameVi: 'Đá Đen Vân 3D & Nẹp Kim Loại Vàng Gold LED',
    description: 'Phong cách sang trọng kết hợp vách đá khối 3D uốn lượn, lam gỗ sọc đứng viền inox mạ vàng và khe đèn LED 2700K âm tường.',
    category: 'stone_gold',
    primaryColor: '#1a1a1c',
    secondaryColor: '#2b2b2e',
    accentColor: '#d4af37', // Gold
    metalColor: '#e5c158',
    hasLedStrips: true,
    ledColor: '#ffb74d', // Warm amber LED
    ledIntensity: 2.2,
    slatWidthCm: 8,
    slatGapCm: 2,
    textureBumpScale: 1.5,
    patternType: 'slats_and_stone',
    referenceImageIndex: 0
  },
  {
    id: 'geometric_gold_relief',
    name: '3D Geometric Acoustic Panels & Brass',
    nameVi: 'Tấm Hình Học 3D Xéo & Nẹp Đồng Đèn Led Vàng',
    description: 'Thiết kế mảng khối 3D chéo kết hợp bề mặt tiêu âm nhám tối màu, rãnh hắt sáng LED định hình không gian chiều sâu.',
    category: 'geometric_3d',
    primaryColor: '#121214',
    secondaryColor: '#222226',
    accentColor: '#c59b27',
    metalColor: '#d1a836',
    hasLedStrips: true,
    ledColor: '#ffe0b2', // Soft warm white LED
    ledIntensity: 2.5,
    slatWidthCm: 12,
    slatGapCm: 3,
    textureBumpScale: 2.0,
    patternType: 'geometric_diagonals',
    referenceImageIndex: 2
  },
  {
    id: 'neon_green_logo',
    name: 'Modern Dark Slat & Neon Logo Wall',
    nameVi: 'Vách Lam Tối Cùng Logo Neon Xanh Lá & Đèn Led Khe',
    description: 'Thiết kế vách trang trí hiện đại cho showroom / sảnh công ty với logo neon xanh nổi bật trên nền lam gỗ đệm LED vách.',
    category: 'dark_marble_logo',
    primaryColor: '#17171a',
    secondaryColor: '#232328',
    accentColor: '#20e070', // Neon Green
    metalColor: '#3a3a42',
    hasLedStrips: true,
    ledColor: '#20e070', // Green neon accent
    ledIntensity: 3.0,
    slatWidthCm: 6,
    slatGapCm: 1.5,
    textureBumpScale: 1.0,
    patternType: 'marble_panel',
    referenceImageIndex: 1
  },
  {
    id: 'fluted_wave_wood',
    name: 'Wavy Relief Stone & Fluted Acoustic Slat',
    nameVi: 'Lam Sóng Âm & Mảng Khối Đá Sóng Biển 3D',
    description: 'Sự hòa quyện giữa họa tiết dập nổi vân đá 3D tự nhiên và hệ lam sóng đứng tiêu âm hiện đại cho mảng tường dài 20.6m.',
    category: 'fluted_wave',
    primaryColor: '#1c1d21',
    secondaryColor: '#34363d',
    accentColor: '#e0b84c',
    metalColor: '#f2cf68',
    hasLedStrips: true,
    ledColor: '#ffcc80',
    ledIntensity: 2.0,
    slatWidthCm: 10,
    slatGapCm: 2,
    textureBumpScale: 1.8,
    patternType: 'wavy_relief',
    referenceImageIndex: 0
  }
];
