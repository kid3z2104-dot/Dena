import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CustomWallTexture,
  DecalStyle,
  LightingSettings,
  StudioProjectSnapshot,
  ViewMode,
  WallDimensions,
} from './types';
import { PRESET_STYLES } from './data/presetStyles';
import { calculateWallPanels } from './utils/textureGenerator';
import { ThreeRoomMockup } from './components/ThreeRoomMockup';
import { Panel2DBlueprint } from './components/Panel2DBlueprint';
import { PrintFileExporter } from './components/PrintFileExporter';
import { CostEstimatorModal } from './components/CostEstimatorModal';
import { StyleSelector } from './components/StyleSelector';
import { LightingControls } from './components/LightingControls';
import { AiTextureModal } from './components/AiTextureModal';
import { GoogleDriveWorkspace } from './components/GoogleDriveWorkspace';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { googleSignIn, initAuth, logout } from './services/googleAuth';

import {
  Layers,
  Box,
  Printer,
  Calculator,
  Bot,
  ShieldCheck,
  HardDrive,
} from 'lucide-react';

export default function App() {
  // Wall Dimensions State (Default: DEKA 4-Bay Signature 16.8m × 2.5m, 4.2m module)
  const [wallDims, setWallDims] = useState<WallDimensions>({
    length: 16.8,
    height: 2.5,
    roomWidth: 10.0,
    panelWidth: 4.2,
    overlapMargin: 20, // mm
  });

  // Selected Style (Default: DEKA UV V-Bevel Signature v3 Enhanced)
  const [selectedStyle, setSelectedStyle] = useState<DecalStyle>(PRESET_STYLES[0]);

  // Custom texture applied from Google Drive
  const [customTexture, setCustomTexture] = useState<CustomWallTexture | null>(null);
  const customTextureUrlRef = useRef<string | null>(null);

  // Lighting Settings
  const [lighting, setLighting] = useState<LightingSettings>({
    ambientIntensity: 0.9,
    ledEnabled: true,
    ledColor: '#ffb74d',
    ledIntensity: 2.0,
    spotlightColor: '#fff3e0',
    spotlightIntensity: 1.5,
    floorReflection: true,
  });

  // Navigation & View state
  const [viewMode, setViewMode] = useState<ViewMode>('3d_mockup');
  const [selectedPanelIndex, setSelectedPanelIndex] = useState<number | null>(null);
  const [showSeamLines, setShowSeamLines] = useState<boolean>(true);
  const [isAiModalOpen, setIsAiModalOpen] = useState<boolean>(false);

  // Google Workspace Auth State (token cached in-memory inside googleAuth.ts)
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user) => {
        setGoogleUser(user);
        setNeedsAuth(false);
      },
      () => {
        setGoogleUser(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  // Clamp selectedPanelIndex whenever wallDims changes reduce panel count
  useEffect(() => {
    const count = calculateWallPanels(wallDims).length;
    setSelectedPanelIndex((prev) => (prev !== null && prev >= count ? count - 1 : prev));
  }, [wallDims]);

  // Track and revoke blob object URL on unmount
  useEffect(() => {
    customTextureUrlRef.current = customTexture?.url ?? null;
  }, [customTexture]);

  useEffect(() => {
    return () => {
      if (customTextureUrlRef.current && customTextureUrlRef.current.startsWith('blob:')) {
        URL.revokeObjectURL(customTextureUrlRef.current);
      }
    };
  }, []);

  const handleApplyDriveTexture = (nextTexture: CustomWallTexture) => {
    if (customTexture?.url && customTexture.url.startsWith('blob:')) {
      URL.revokeObjectURL(customTexture.url);
    }
    setCustomTexture(nextTexture);
    setViewMode('3d_mockup');
  };

  const handleClearCustomTexture = () => {
    if (customTexture?.url && customTexture.url.startsWith('blob:')) {
      URL.revokeObjectURL(customTexture.url);
    }
    setCustomTexture(null);
  };

  const handleSelectPresetStyle = (s: DecalStyle) => {
    handleClearCustomTexture();
    setSelectedStyle(s);
    if (s.recommendedWallDims) {
      setWallDims((prev) => ({ ...prev, ...s.recommendedWallDims }));
    }
    if (s.hasLedStrips) {
      setLighting((prev) => ({
        ...prev,
        ledEnabled: true,
        ledColor: s.ledColor,
        ledIntensity: s.ledIntensity,
      }));
    }
  };

  const handleLoadDriveProject = (snapshot: StudioProjectSnapshot) => {
    setWallDims(snapshot.wallDims);
    setSelectedStyle(snapshot.selectedStyle);
    setLighting(snapshot.lighting);
    setShowSeamLines(snapshot.showSeamLines);
    handleClearCustomTexture();
    setViewMode('3d_mockup');
  };

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setGoogleUser(result.user);
        setNeedsAuth(false);
      }
    } catch (err) {
      console.error('Google login failed:', err);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleLogout = async () => {
    await logout();
    setGoogleUser(null);
    setNeedsAuth(true);
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col font-sans antialiased selection:bg-amber-500 selection:text-neutral-950">
      {/* Top Studio Bar */}
      <header className="bg-neutral-900/90 backdrop-blur-md border-b border-neutral-800 sticky top-0 z-40 px-4 lg:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          {/* Logo & Title */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-amber-300 p-0.5 shadow-lg shadow-amber-500/20">
              <div className="w-full h-full bg-neutral-950 rounded-[10px] flex items-center justify-center">
                <Box className="w-5 h-5 text-amber-400" />
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-neutral-100">
                  DECAL 3D MOCKUP STUDIO
                </h1>
                <span className="bg-amber-500/15 text-amber-400 border border-amber-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full">
                  Khổ {wallDims.panelWidth}m × {wallDims.height}m
                </span>
              </div>
              <p className="text-xs text-neutral-400">
                Mô phỏng phối cảnh 3D & Chia tấm in liền mạch cho mảng tường{' '}
                <strong className="text-amber-400">
                  {wallDims.length}m × {wallDims.height}m
                </strong>
              </p>
            </div>
          </div>

          {/* View Mode Navigation Tabs */}
          <nav aria-label="Chế độ xem" className="flex flex-wrap items-center bg-neutral-950 p-1 rounded-xl border border-neutral-800 shadow-inner">
            <button
              type="button"
              onClick={() => setViewMode('3d_mockup')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === '3d_mockup'
                  ? 'bg-amber-500 text-neutral-950 shadow-md'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Box className="w-4 h-4" /> Phối Cảnh 3D
            </button>

            <button
              type="button"
              onClick={() => setViewMode('2d_blueprint')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === '2d_blueprint'
                  ? 'bg-amber-500 text-neutral-950 shadow-md'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Layers className="w-4 h-4" /> Sơ Đồ Ghép Tấm
            </button>

            <button
              type="button"
              onClick={() => setViewMode('print_panels')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'print_panels'
                  ? 'bg-amber-500 text-neutral-950 shadow-md'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Printer className="w-4 h-4" /> File In Kỹ Thuật
            </button>

            <button
              type="button"
              onClick={() => setViewMode('cost_estimate')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'cost_estimate'
                  ? 'bg-amber-500 text-neutral-950 shadow-md'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Calculator className="w-4 h-4" /> Dự Toán Chi Phí
            </button>

            <button
              type="button"
              onClick={() => setViewMode('google_drive')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                viewMode === 'google_drive'
                  ? 'bg-amber-500 text-neutral-950 shadow-md'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <HardDrive className="w-4 h-4" />
              <span>Google Drive</span>
              {!needsAuth && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              )}
            </button>
          </nav>

          {/* Right Action Buttons: Google Sign-In & AI Helper */}
          <div className="flex items-center gap-2.5">
            {needsAuth ? (
              <GoogleSignInButton
                onClick={handleGoogleLogin}
                loading={isLoggingIn}
                compact
              />
            ) : (
              <button
                type="button"
                onClick={() => setViewMode('google_drive')}
                className="flex items-center gap-2 bg-neutral-950 hover:bg-neutral-800 border border-neutral-700 px-3 py-1.5 rounded-full text-xs font-medium text-neutral-200 transition-colors"
                title={googleUser?.email || 'Google Drive'}
              >
                {googleUser?.photoURL ? (
                  <img
                    src={googleUser.photoURL}
                    alt={googleUser.displayName || 'Google'}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full"
                  />
                ) : (
                  <HardDrive className="w-4 h-4 text-emerald-400" />
                )}
                <span className="max-w-[110px] truncate">
                  {googleUser?.displayName || googleUser?.email || 'Drive'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsAiModalOpen(true)}
              className="flex items-center gap-2 bg-gradient-to-r from-amber-500/20 to-amber-600/20 hover:from-amber-500/30 hover:to-amber-600/30 text-amber-300 border border-amber-500/40 px-3.5 py-2 rounded-xl text-xs font-bold shadow-md transition-all"
            >
              <Bot className="w-4 h-4 text-amber-400" />
              <span>Trợ Lý AI Texture</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 lg:p-8 space-y-8">
        {/* VIEW MODE 1: 3D Mockup Room View */}
        {viewMode === '3d_mockup' && (
          <div className="space-y-8">
            <ThreeRoomMockup
              wallDims={wallDims}
              style={selectedStyle}
              lighting={lighting}
              selectedPanelIndex={selectedPanelIndex}
              onSelectPanel={setSelectedPanelIndex}
              showSeamLines={showSeamLines}
              showDimensions={true}
              customTexture={customTexture}
              onClearCustomTexture={handleClearCustomTexture}
              onChangeTextureMappingMode={(mode) =>
                setCustomTexture((prev) => (prev ? { ...prev, mappingMode: mode } : null))
              }
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <StyleSelector
                  selectedStyle={selectedStyle}
                  onSelectStyle={handleSelectPresetStyle}
                />
              </div>

              <div>
                <LightingControls
                  lighting={lighting}
                  onChangeLighting={setLighting}
                  wallDims={wallDims}
                  onChangeWallDims={setWallDims}
                  showSeamLines={showSeamLines}
                  onToggleSeamLines={setShowSeamLines}
                />
              </div>
            </div>
          </div>
        )}

        {/* VIEW MODE 2: 2D Blueprint Wall Splitting */}
        {viewMode === '2d_blueprint' && (
          <Panel2DBlueprint
            wallDims={wallDims}
            style={selectedStyle}
            selectedPanelIndex={selectedPanelIndex}
            onSelectPanel={setSelectedPanelIndex}
          />
        )}

        {/* VIEW MODE 3: High-Res Print File Exporter */}
        {viewMode === 'print_panels' && (
          <PrintFileExporter
            wallDims={wallDims}
            style={selectedStyle}
            customTexture={customTexture}
            isDriveConnected={!needsAuth}
            onRequireDriveAuth={() => setViewMode('google_drive')}
          />
        )}

        {/* VIEW MODE 4: Vietnamese Construction Cost Estimator */}
        {viewMode === 'cost_estimate' && <CostEstimatorModal wallDims={wallDims} />}

        {/* VIEW MODE 5: Google Drive Integration Workspace */}
        {viewMode === 'google_drive' && (
          <GoogleDriveWorkspace
            user={googleUser}
            needsAuth={needsAuth}
            isLoggingIn={isLoggingIn}
            onLogin={handleGoogleLogin}
            onLogout={handleGoogleLogout}
            onAuthExpired={() => setNeedsAuth(true)}
            wallDims={wallDims}
            selectedStyle={selectedStyle}
            lighting={lighting}
            showSeamLines={showSeamLines}
            activeTexture={customTexture}
            onApplyDriveTexture={handleApplyDriveTexture}
            onLoadProject={handleLoadDriveProject}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="bg-neutral-900 border-t border-neutral-800 py-6 px-4 text-xs text-neutral-400 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            <span>
              Phân giải file in UV 3D 150 DPI • Khổ tiêu chuẩn {wallDims.panelWidth}m × {wallDims.height}m • Giáp mí đè {wallDims.overlapMargin}mm
            </span>
          </div>
          <div className="text-neutral-500">
            Dự án dán tường phòng {wallDims.length}m × {wallDims.height}m • Đèn LED hắt khe 12V 2700K
          </div>
        </div>
      </footer>

      {/* AI Texture Assistant Modal */}
      <AiTextureModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        style={selectedStyle}
        wallDims={wallDims}
        onApplyAiStyle={(s) => {
          handleClearCustomTexture();
          setSelectedStyle(s);
          setLighting((prev) => ({
            ...prev,
            ledEnabled: s.hasLedStrips,
            ledColor: s.ledColor,
            ledIntensity: s.ledIntensity,
          }));
        }}
      />
    </div>
  );
}
