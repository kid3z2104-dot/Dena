export interface WallDimensions {
  length: number; // in meters (default 16.8 for 4-bay DEKA or 20.6)
  height: number; // in meters (default 2.5)
  roomWidth: number; // in meters (default 10.0)
  panelWidth: number; // in meters (default 4.2 or 4.0)
  overlapMargin: number; // in mm (default 20)
}

export interface PanelInfo {
  id: number;
  name: string;
  startX: number; // meters from left
  endX: number; // meters from left
  width: number; // meters
  height: number; // meters
  area: number; // m^2
  isPartial: boolean;
  overlapLeftMm: number;
  overlapRightMm: number;
}

export interface DecalStyle {
  id: string;
  name: string;
  nameVi: string;
  description: string;
  category: 'stone_gold' | 'fluted_wave' | 'geometric_3d' | 'dark_marble_logo' | 'custom';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  metalColor: string;
  hasLedStrips: boolean;
  ledColor: string;
  ledIntensity: number;
  slatWidthCm: number;
  slatGapCm: number;
  textureBumpScale: number;
  patternType: 'deka_vbevel_v3' | 'slats_and_stone' | 'wavy_relief' | 'geometric_diagonals' | 'marble_panel' | 'abstract';
  textureUrl?: string;
  recommendedWallDims?: Partial<WallDimensions>;
  referenceImageIndex?: number;
}

export interface LightingSettings {
  ambientIntensity: number;
  ledEnabled: boolean;
  ledColor: string; // hex
  ledIntensity: number;
  spotlightColor: string;
  spotlightIntensity: number;
  floorReflection: boolean;
}

export interface BoQItem {
  id: string;
  nameVi: string;
  nameEn: string;
  unit: string;
  quantity: number;
  unitPriceVnd: number;
  totalVnd: number;
  category: 'decal' | 'led' | 'trim' | 'labor' | 'transport';
}

export interface CustomWallTexture {
  url: string;
  name: string;
  source: 'google_drive' | 'local';
  driveFileId?: string;
  mappingMode: 'full_wall' | 'per_panel';
}

export interface StudioProjectSnapshot {
  version: number;
  projectName: string;
  savedAt: string;
  wallDims: WallDimensions;
  selectedStyle: DecalStyle;
  lighting: LightingSettings;
  showSeamLines: boolean;
}

export interface DekaPrintSubPanel {
  id: number;
  code: string;
  startMm: number;
  endMm: number;
  widthMm: number;
  heightMm: number;
  masterPxW: number;
  masterPxH: number;
  dpi: number;
  zoneSummary: string;
  clearanceSummary: string;
}

export type ViewMode =
  | '3d_mockup'
  | '2d_blueprint'
  | 'print_panels'
  | 'handoff_portal'
  | 'cost_estimate'
  | 'google_drive';
export type CameraPreset = 'overview' | 'walkthrough' | 'close_panel' | 'top_down';
