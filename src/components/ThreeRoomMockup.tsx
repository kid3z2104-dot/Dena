import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CameraPreset, CustomWallTexture, DecalStyle, LightingSettings, WallDimensions } from '../types';
import { generateProceduralDecalCanvas } from '../utils/textureGenerator';
import { Maximize2, Move, Eye, Layers, Sparkles, HardDrive, X } from 'lucide-react';

interface Props {
  wallDims: WallDimensions;
  style: DecalStyle;
  lighting: LightingSettings;
  selectedPanelIndex: number | null;
  onSelectPanel: (index: number | null) => void;
  showSeamLines: boolean;
  showDimensions: boolean;
  customTexture?: CustomWallTexture | null;
  onClearCustomTexture?: () => void;
  onChangeTextureMappingMode?: (mode: 'full_wall' | 'per_panel') => void;
}

export const ThreeRoomMockup: React.FC<Props> = ({
  wallDims,
  style,
  lighting,
  selectedPanelIndex,
  onSelectPanel,
  showSeamLines,
  showDimensions,
  customTexture = null,
  onClearCustomTexture,
  onChangeTextureMappingMode
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const panelsGroupRef = useRef<THREE.Group | null>(null);
  const ledLightsGroupRef = useRef<THREE.Group | null>(null);
  const seamLinesGroupRef = useRef<THREE.Group | null>(null);
  
  const [activePreset, setActivePreset] = useState<CameraPreset>('overview');
  const [isRotating, setIsRotating] = useState(false);
  const isDragging = useRef(false);
  const previousMousePosition = useRef({ x: 0, y: 0 });
  const cameraTarget = useRef(new THREE.Vector3(0, 0, 0));

  // Initialize Three.js Scene
  useEffect(() => {
    if (!mountRef.current) return;

    const width = mountRef.current.clientWidth;
    const height = mountRef.current.clientHeight;

    // 1. Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0d0e12');
    scene.fog = new THREE.FogExp2('#0d0e12', 0.025);
    sceneRef.current = scene;

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 100);
    // Position camera to see full 20.6m wall
    camera.position.set(0, 1.25, 12.0);
    camera.lookAt(0, 1.25, 0);
    cameraRef.current = camera;

    // 3. Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    mountRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // 4. Lighting Environment
    const ambientLight = new THREE.AmbientLight('#ffffff', lighting.ambientIntensity);
    scene.add(ambientLight);

    // Ceiling Recessed Spotlights along the 20.6m wall
    const spotCount = 6;
    const startX = -wallDims.length / 2 + 1.5;
    const stepX = (wallDims.length - 3) / (spotCount - 1);

    for (let i = 0; i < spotCount; i++) {
      const spot = new THREE.SpotLight('#fff3e0', lighting.spotlightIntensity, 15, Math.PI / 4, 0.5, 1);
      spot.position.set(startX + i * stepX, wallDims.height + 1.2, 1.5);
      spot.target.position.set(startX + i * stepX, 1.25, 0);
      spot.castShadow = true;
      scene.add(spot);
      scene.add(spot.target);
    }

    // 5. Floor (Dark Polished Epoxy / Marble with Reflections)
    const floorGeo = new THREE.PlaneGeometry(wallDims.length + 8, wallDims.roomWidth + 4);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x111215,
      roughness: 0.25,
      metalness: 0.6,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, 0, wallDims.roomWidth / 2);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // 6. Ceiling & Side Walls
    const ceilingGeo = new THREE.PlaneGeometry(wallDims.length + 8, wallDims.roomWidth + 4);
    const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x18191e, roughness: 0.9 });
    const ceilingMesh = new THREE.Mesh(ceilingGeo, ceilingMat);
    ceilingMesh.rotation.x = Math.PI / 2;
    ceilingMesh.position.set(0, wallDims.height, wallDims.roomWidth / 2);
    scene.add(ceilingMesh);

    // Left wall with Door Recess (Matching Blueprint)
    const leftWallGeo = new THREE.PlaneGeometry(wallDims.roomWidth, wallDims.height);
    const leftWallMat = new THREE.MeshStandardMaterial({ color: 0x141519, roughness: 0.8 });
    const leftWall = new THREE.Mesh(leftWallGeo, leftWallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-wallDims.length / 2, wallDims.height / 2, wallDims.roomWidth / 2);
    scene.add(leftWall);

    // Right wall
    const rightWall = leftWall.clone();
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(wallDims.length / 2, wallDims.height / 2, wallDims.roomWidth / 2);
    scene.add(rightWall);

    // Render loop
    let animationFrameId: number;
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      if (isRotating && cameraRef.current) {
        const time = Date.now() * 0.0003;
        cameraRef.current.position.x = Math.sin(time) * 3;
        cameraRef.current.lookAt(0, 1.25, 0);
      }

      renderer.render(scene, camera);
    };
    animate();

    // Resize handler
    const handleResize = () => {
      if (!mountRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = mountRef.current.clientWidth;
      const h = mountRef.current.clientHeight;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
      if (mountRef.current && rendererRef.current) {
        mountRef.current.removeChild(rendererRef.current.domElement);
      }
    };
  }, [wallDims]);

  // Re-build 3D Decal Wall Panels whenever style, customTexture, or dimensions change
  useEffect(() => {
    if (!sceneRef.current) return;

    let isCancelled = false;
    const activeScene = sceneRef.current;

    const buildPanels = (loadedCustomTex: THREE.Texture | null) => {
      if (isCancelled) return;

      // Remove existing panels group
      if (panelsGroupRef.current) activeScene.remove(panelsGroupRef.current);
      if (ledLightsGroupRef.current) activeScene.remove(ledLightsGroupRef.current);
      if (seamLinesGroupRef.current) activeScene.remove(seamLinesGroupRef.current);

      const panelsGroup = new THREE.Group();
      const ledLightsGroup = new THREE.Group();
      const seamLinesGroup = new THREE.Group();

      // Generate Procedural Textures when no custom Drive texture is loaded
      let diffuseTex: THREE.Texture;
      let bumpTex: THREE.Texture | null = null;
      let emissiveTex: THREE.Texture | null = null;

      if (loadedCustomTex) {
        diffuseTex = loadedCustomTex;
        diffuseTex.colorSpace = THREE.SRGBColorSpace;
        diffuseTex.wrapS = THREE.ClampToEdgeWrapping;
        diffuseTex.wrapT = THREE.ClampToEdgeWrapping;
      } else {
        const diffuseCanvas = generateProceduralDecalCanvas(style, 2048, 1280, 'diffuse');
        const bumpCanvas = generateProceduralDecalCanvas(style, 2048, 1280, 'bump');
        const emissiveCanvas = generateProceduralDecalCanvas(style, 2048, 1280, 'emissive');

        diffuseTex = new THREE.CanvasTexture(diffuseCanvas);
        bumpTex = new THREE.CanvasTexture(bumpCanvas);
        emissiveTex = new THREE.CanvasTexture(emissiveCanvas);

        diffuseTex.wrapS = THREE.RepeatWrapping;
        diffuseTex.wrapT = THREE.ClampToEdgeWrapping;
        bumpTex.wrapS = THREE.RepeatWrapping;
        emissiveTex.wrapS = THREE.RepeatWrapping;
      }

      // Calculate Panel Counts
      const fullPanelsCount = Math.floor(wallDims.length / wallDims.panelWidth);
      const remainderWidth = wallDims.length % wallDims.panelWidth;
      const totalPanels = remainderWidth > 0.05 ? fullPanelsCount + 1 : fullPanelsCount;

      const startX = -wallDims.length / 2;

      for (let i = 0; i < totalPanels; i++) {
        const pWidth = (i === totalPanels - 1 && remainderWidth > 0.05) ? remainderWidth : wallDims.panelWidth;
        const pHeight = wallDims.height;
        const panelStartMeters = i * wallDims.panelWidth;
        const posX = startX + panelStartMeters + pWidth / 2;

        // Clone texture & adjust UV repeat/offset
        const pTex = diffuseTex.clone();
        if (loadedCustomTex && customTexture?.mappingMode === 'full_wall') {
          pTex.repeat.set(pWidth / wallDims.length, 1);
          pTex.offset.set(panelStartMeters / wallDims.length, 0);
        } else {
          pTex.repeat.set(pWidth / wallDims.panelWidth, 1);
          pTex.offset.set(0, 0);
        }
        pTex.needsUpdate = true;

        let pBump: THREE.Texture | null = null;
        if (bumpTex) {
          pBump = bumpTex.clone();
          pBump.repeat.set(pWidth / wallDims.panelWidth, 1);
          pBump.needsUpdate = true;
        }

        let pEmissive: THREE.Texture | null = null;
        if (emissiveTex) {
          pEmissive = emissiveTex.clone();
          pEmissive.repeat.set(pWidth / wallDims.panelWidth, 1);
          pEmissive.needsUpdate = true;
        }

        const isSelected = selectedPanelIndex === i;

        const panelMat = new THREE.MeshStandardMaterial({
          map: pTex,
          bumpMap: pBump || undefined,
          bumpScale: pBump ? style.textureBumpScale * 0.02 : 0,
          emissiveMap: pEmissive || undefined,
          emissive: new THREE.Color(pEmissive && lighting.ledEnabled ? style.ledColor : '#000000'),
          emissiveIntensity: pEmissive && lighting.ledEnabled ? lighting.ledIntensity * 0.8 : 0,
          roughness: loadedCustomTex ? 0.55 : 0.45,
          metalness: loadedCustomTex ? 0.1 : 0.3,
        });

        // Panel 3D mesh box with small depth (0.02m)
        const panelGeo = new THREE.BoxGeometry(pWidth - 0.005, pHeight, 0.02);
        const panelMesh = new THREE.Mesh(panelGeo, panelMat);
        panelMesh.position.set(posX, pHeight / 2, 0);
        panelMesh.castShadow = true;
        panelMesh.receiveShadow = true;
        panelMesh.userData = { panelIndex: i, isSelected };

        // Highlight frame if selected
        if (isSelected) {
          const outlineGeo = new THREE.BoxGeometry(pWidth + 0.04, pHeight + 0.04, 0.025);
          const outlineMat = new THREE.MeshBasicMaterial({ color: 0xffd700, wireframe: true });
          const outlineMesh = new THREE.Mesh(outlineGeo, outlineMat);
          outlineMesh.position.copy(panelMesh.position);
          panelsGroup.add(outlineMesh);
        }

        panelsGroup.add(panelMesh);

        // Add Vertical LED Light strip between panels
        if (lighting.ledEnabled && i > 0) {
          const ledX = startX + i * wallDims.panelWidth;
          const ledLight = new THREE.PointLight(lighting.ledColor || style.ledColor, lighting.ledIntensity * 1.5, 3.5);
          ledLight.position.set(ledX, wallDims.height / 2, 0.1);
          ledLightsGroup.add(ledLight);

          // Physical glowing LED strip mesh
          const stripGeo = new THREE.BoxGeometry(0.02, wallDims.height, 0.025);
          const stripMat = new THREE.MeshBasicMaterial({ color: lighting.ledColor || style.ledColor });
          const stripMesh = new THREE.Mesh(stripGeo, stripMat);
          stripMesh.position.set(ledX, wallDims.height / 2, 0.015);
          ledLightsGroup.add(stripMesh);
        }

        // Add Seam Joint Lines (Đường giáp mí 4m)
        if (showSeamLines) {
          const seamX = startX + i * wallDims.panelWidth;
          const seamGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(seamX, 0, 0.025),
            new THREE.Vector3(seamX, wallDims.height, 0.025)
          ]);
          const seamMat = new THREE.LineDashedMaterial({
            color: 0xffcc00,
            dashSize: 0.1,
            gapSize: 0.05,
            linewidth: 2
          });
          const seamLine = new THREE.Line(seamGeo, seamMat);
          seamLine.computeLineDistances();
          seamLinesGroup.add(seamLine);
        }
      }

      // Dimension guide lines overlay
      if (showDimensions) {
        const dimGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(startX, wallDims.height + 0.2, 0.03),
          new THREE.Vector3(-startX, wallDims.height + 0.2, 0.03)
        ]);
        const dimMat = new THREE.LineBasicMaterial({ color: 0x00e5ff });
        const dimLine = new THREE.Line(dimGeo, dimMat);
        seamLinesGroup.add(dimLine);
      }

      activeScene.add(panelsGroup);
      activeScene.add(ledLightsGroup);
      activeScene.add(seamLinesGroup);

      panelsGroupRef.current = panelsGroup;
      ledLightsGroupRef.current = ledLightsGroup;
      seamLinesGroupRef.current = seamLinesGroup;
    };

    if (customTexture?.url) {
      const loader = new THREE.TextureLoader();
      loader.load(
        customTexture.url,
        (tex) => buildPanels(tex),
        undefined,
        () => buildPanels(null)
      );
    } else {
      buildPanels(null);
    }

    return () => {
      isCancelled = true;
    };
  }, [style, customTexture, wallDims, lighting, selectedPanelIndex, showSeamLines, showDimensions]);

  // Handle Mouse Click on 3D Panels
  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!mountRef.current || !cameraRef.current || !panelsGroupRef.current) return;

    const rect = mountRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(x, y), cameraRef.current);

    const intersects = raycaster.intersectObjects(panelsGroupRef.current.children);
    if (intersects.length > 0) {
      const hit = intersects[0].object;
      if (hit.userData && typeof hit.userData.panelIndex === 'number') {
        onSelectPanel(hit.userData.panelIndex);
      }
    } else {
      onSelectPanel(null);
    }
  };

  // Mouse Orbit Dragging handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    isDragging.current = true;
    previousMousePosition.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging.current || !cameraRef.current) return;

    const deltaX = e.clientX - previousMousePosition.current.x;
    const deltaY = e.clientY - previousMousePosition.current.y;

    // Pan / rotate camera
    cameraRef.current.position.x -= deltaX * 0.015;
    cameraRef.current.position.y += deltaY * 0.01;
    cameraRef.current.position.y = Math.max(0.5, Math.min(wallDims.height + 2, cameraRef.current.position.y));

    cameraRef.current.lookAt(cameraTarget.current);

    previousMousePosition.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseUp = () => {
    isDragging.current = false;
  };

  // Change Camera Preset
  const setCameraPreset = (preset: CameraPreset) => {
    setActivePreset(preset);
    setIsRotating(false);
    if (!cameraRef.current) return;

    const cam = cameraRef.current;
    if (preset === 'overview') {
      cam.position.set(0, wallDims.height / 2, 12.0);
      cameraTarget.current.set(0, wallDims.height / 2, 0);
      cam.lookAt(cameraTarget.current);
    } else if (preset === 'walkthrough') {
      cam.position.set(-wallDims.length / 2 + 2, 1.6, 3.5);
      cameraTarget.current.set(wallDims.length / 2, 1.6, 0);
      cam.lookAt(cameraTarget.current);
    } else if (preset === 'close_panel') {
      const targetPanel = selectedPanelIndex ?? 0;
      const startX = -wallDims.length / 2;
      const posX = startX + targetPanel * wallDims.panelWidth + wallDims.panelWidth / 2;
      cam.position.set(posX, wallDims.height / 2, 3.2);
      cameraTarget.current.set(posX, wallDims.height / 2, 0);
      cam.lookAt(cameraTarget.current);
    } else if (preset === 'top_down') {
      cam.position.set(0, 16.0, 5.0);
      cameraTarget.current.set(0, 0, 0);
      cam.lookAt(cameraTarget.current);
    }
  };

  return (
    <div className="relative w-full h-[580px] bg-neutral-950 rounded-2xl overflow-hidden border border-neutral-800 shadow-2xl select-none group">
      {/* 3D WebGL Canvas */}
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        onClick={handleCanvasClick}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      />

      {/* Floating Camera Preset Controls */}
      <div className="absolute top-4 left-4 flex flex-wrap gap-2 bg-neutral-900/85 backdrop-blur-md p-2 rounded-xl border border-neutral-700/60 shadow-lg">
        <button
          onClick={() => setCameraPreset('overview')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
            activePreset === 'overview'
              ? 'bg-amber-500 text-neutral-950 font-semibold shadow-md'
              : 'text-neutral-300 hover:bg-neutral-800'
          }`}
        >
          <Maximize2 className="w-3.5 h-3.5" /> Wide 20.6m
        </button>
        <button
          onClick={() => setCameraPreset('walkthrough')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
            activePreset === 'walkthrough'
              ? 'bg-amber-500 text-neutral-950 font-semibold shadow-md'
              : 'text-neutral-300 hover:bg-neutral-800'
          }`}
        >
          <Move className="w-3.5 h-3.5" /> Góc Đi Bộ (Walk)
        </button>
        <button
          onClick={() => setCameraPreset('close_panel')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
            activePreset === 'close_panel'
              ? 'bg-amber-500 text-neutral-950 font-semibold shadow-md'
              : 'text-neutral-300 hover:bg-neutral-800'
          }`}
        >
          <Eye className="w-3.5 h-3.5" /> Cận Cảnh Panel
        </button>
        <button
          onClick={() => setCameraPreset('top_down')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
            activePreset === 'top_down'
              ? 'bg-amber-500 text-neutral-950 font-semibold shadow-md'
              : 'text-neutral-300 hover:bg-neutral-800'
          }`}
        >
          <Layers className="w-3.5 h-3.5" /> Mặt Bằng (2D)
        </button>
      </div>

      {/* Active Google Drive Texture Controls */}
      {customTexture && (
        <div className="absolute top-16 left-4 flex flex-wrap items-center gap-2 bg-neutral-900/90 backdrop-blur-md px-3 py-2 rounded-xl border border-amber-500/40 shadow-lg text-xs">
          <HardDrive className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="text-neutral-200 font-medium max-w-[200px] truncate" title={customTexture.name}>
            Drive Texture: {customTexture.name}
          </span>
          {onChangeTextureMappingMode && (
            <div className="flex items-center bg-neutral-950 rounded-lg p-0.5 border border-neutral-800">
              <button
                type="button"
                onClick={() => onChangeTextureMappingMode('full_wall')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-all ${
                  customTexture.mappingMode === 'full_wall'
                    ? 'bg-amber-500 text-neutral-950'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Toàn tường {wallDims.length}m
              </button>
              <button
                type="button"
                onClick={() => onChangeTextureMappingMode('per_panel')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-all ${
                  customTexture.mappingMode === 'per_panel'
                    ? 'bg-amber-500 text-neutral-950'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Lặp khổ {wallDims.panelWidth}m
              </button>
            </div>
          )}
          {onClearCustomTexture && (
            <button
              type="button"
              onClick={onClearCustomTexture}
              title="Gỡ ảnh Drive, quay về mẫu thiết kế"
              className="text-neutral-400 hover:text-red-400 p-0.5 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Auto Orbit Toggle & Quick Info */}
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <button
          onClick={() => setIsRotating(!isRotating)}
          className={`px-3 py-1.5 rounded-xl text-xs font-medium backdrop-blur-md border transition-all ${
            isRotating
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
              : 'bg-neutral-900/80 text-neutral-300 border-neutral-700 hover:bg-neutral-800'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 inline mr-1 text-amber-400" />
          {isRotating ? 'Đang xoay 3D' : 'Bật xoay 360°'}
        </button>
      </div>

      {/* Bottom Info Banner Overlay */}
      <div className="absolute bottom-4 left-4 right-4 bg-neutral-900/90 backdrop-blur-md px-4 py-3 rounded-xl border border-neutral-800 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-300 shadow-xl">
        <div className="flex items-center gap-4">
          <span className="text-neutral-400">
            Tường chính: <strong className="text-amber-400">{wallDims.length}m</strong> × <strong className="text-amber-400">{wallDims.height}m</strong>
          </span>
          <span className="text-neutral-400 border-l border-neutral-700 pl-4">
            Khổ Module Decal: <strong className="text-amber-400">{wallDims.panelWidth}m × {wallDims.height}m</strong>
          </span>
          <span className="text-neutral-400 border-l border-neutral-700 pl-4">
            Số tấm ghép: <strong className="text-amber-400">{Math.ceil(wallDims.length / wallDims.panelWidth)} tấm</strong>
          </span>
        </div>

        {selectedPanelIndex !== null && (
          <div className="bg-amber-500/10 text-amber-300 px-3 py-1 rounded-md border border-amber-500/30 font-semibold">
            Đang chọn Tấm số {selectedPanelIndex + 1} ({selectedPanelIndex === Math.floor(wallDims.length / wallDims.panelWidth) ? `${(wallDims.length % wallDims.panelWidth).toFixed(2)}m` : `${wallDims.panelWidth}m`} × {wallDims.height}m)
          </div>
        )}
      </div>
    </div>
  );
};
