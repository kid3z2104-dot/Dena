import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { CameraPreset, CustomWallTexture, DecalStyle, LightingSettings, WallDimensions } from '../types';
import { calculateWallPanels, generateProceduralDecalCanvas } from '../utils/textureGenerator';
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

function disposeObjectTree(root: THREE.Object3D | null, sharedTextures?: Set<THREE.Texture>) {
  if (!root) return;
  root.traverse((obj) => {
    const disposable = obj as THREE.Mesh | THREE.Line;
    if ('geometry' in disposable && disposable.geometry) {
      disposable.geometry.dispose();
    }
    if ('material' in disposable && disposable.material) {
      const materials = Array.isArray(disposable.material) ? disposable.material : [disposable.material];
      materials.forEach((m) => {
        const std = m as THREE.MeshStandardMaterial;
        if (std.map && !sharedTextures?.has(std.map)) std.map.dispose();
        if (std.bumpMap && !sharedTextures?.has(std.bumpMap)) std.bumpMap.dispose();
        if (std.emissiveMap && !sharedTextures?.has(std.emissiveMap)) std.emissiveMap.dispose();
        if (std.roughnessMap && !sharedTextures?.has(std.roughnessMap)) std.roughnessMap.dispose();
        m.dispose();
      });
    }
  });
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
  onChangeTextureMappingMode,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);

  const panelsGroupRef = useRef<THREE.Group | null>(null);
  const panelMaterialsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const panelMeshesRef = useRef<THREE.Mesh[]>([]);
  const selectionOutlineGroupRef = useRef<THREE.Group | null>(null);
  const ledLightsGroupRef = useRef<THREE.Group | null>(null);
  const seamLinesGroupRef = useRef<THREE.Group | null>(null);

  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const spotLightsRef = useRef<THREE.SpotLight[]>([]);
  const floorMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  // Cache loaded external textures so toggling controls never re-fetches over the network
  const imageTexCacheRef = useRef<Map<string, THREE.Texture>>(new Map());
  const sharedTexturesRef = useRef<Set<THREE.Texture>>(new Set());
  const hasBakedImageRef = useRef<boolean>(false);

  // On-demand render scheduler (eliminates continuous 60fps idle CPU/GPU burn)
  const renderFrameIdRef = useRef<number>(0);
  const rotateFrameIdRef = useRef<number>(0);
  const isRotatingRef = useRef<boolean>(false);

  const [activePreset, setActivePreset] = useState<CameraPreset>('overview');
  const [isRotating, setIsRotating] = useState(false);

  const isDragging = useRef(false);
  const dragDistanceRef = useRef(0);
  const previousMousePosition = useRef({ x: 0, y: 0 });
  const cameraTarget = useRef(new THREE.Vector3(0, wallDims.height / 2, 0));

  const panels = useMemo(() => calculateWallPanels(wallDims), [wallDims]);

  const requestRender = useCallback(() => {
    if (renderFrameIdRef.current) return;
    renderFrameIdRef.current = requestAnimationFrame(() => {
      renderFrameIdRef.current = 0;
      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }
    });
  }, []);

  // Manage optional 360° auto-orbit loop (paused when off or tab hidden)
  useEffect(() => {
    isRotatingRef.current = isRotating;
    if (!isRotating) {
      if (rotateFrameIdRef.current) {
        cancelAnimationFrame(rotateFrameIdRef.current);
        rotateFrameIdRef.current = 0;
      }
      return;
    }

    const step = () => {
      if (!isRotatingRef.current) return;
      if (!document.hidden && cameraRef.current && rendererRef.current && sceneRef.current) {
        const time = performance.now() * 0.00045;
        cameraRef.current.position.x = Math.sin(time) * Math.min(4.5, wallDims.length * 0.22);
        cameraRef.current.lookAt(0, wallDims.height / 2, 0);
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }
      rotateFrameIdRef.current = requestAnimationFrame(step);
    };
    rotateFrameIdRef.current = requestAnimationFrame(step);

    return () => {
      if (rotateFrameIdRef.current) {
        cancelAnimationFrame(rotateFrameIdRef.current);
        rotateFrameIdRef.current = 0;
      }
    };
  }, [isRotating, wallDims.length, wallDims.height]);

  // 1. Initialize Three.js Scene when room physical envelope changes
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0d0e12');
    scene.fog = new THREE.FogExp2('#0d0e12', 0.022);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 100);
    const overviewZ = Math.max(9.5, wallDims.length * 0.58);
    camera.position.set(0, wallDims.height / 2, overviewZ);
    cameraTarget.current.set(0, wallDims.height / 2, 0);
    camera.lookAt(cameraTarget.current);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Ambient + 6 gallery spotlights (only 2 key lights cast shadow maps -> 3x lower GPU cost)
    const ambientLight = new THREE.AmbientLight('#ffffff', lighting.ambientIntensity);
    scene.add(ambientLight);
    ambientLightRef.current = ambientLight;

    const spotCount = 6;
    const startX = -wallDims.length / 2 + 1.5;
    const stepX = Math.max(0.5, (wallDims.length - 3) / Math.max(1, spotCount - 1));
    const spots: THREE.SpotLight[] = [];

    for (let i = 0; i < spotCount; i++) {
      const spot = new THREE.SpotLight(
        lighting.spotlightColor,
        lighting.spotlightIntensity,
        16,
        Math.PI / 4,
        0.5,
        1
      );
      spot.position.set(startX + i * stepX, wallDims.height + 1.2, 1.5);
      spot.target.position.set(startX + i * stepX, wallDims.height / 2, 0);
      if (i === 1 || i === 4) {
        spot.castShadow = true;
        spot.shadow.mapSize.set(512, 512);
      }
      scene.add(spot);
      scene.add(spot.target);
      spots.push(spot);
    }
    spotLightsRef.current = spots;

    // Floor
    const floorGeo = new THREE.PlaneGeometry(wallDims.length + 8, wallDims.roomWidth + 4);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x111215,
      roughness: lighting.floorReflection ? 0.25 : 0.85,
      metalness: lighting.floorReflection ? 0.6 : 0.08,
    });
    floorMatRef.current = floorMat;
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, 0, wallDims.roomWidth / 2);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Ceiling & Side Walls
    const ceilingGeo = new THREE.PlaneGeometry(wallDims.length + 8, wallDims.roomWidth + 4);
    const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x18191e, roughness: 0.9 });
    const ceilingMesh = new THREE.Mesh(ceilingGeo, ceilingMat);
    ceilingMesh.rotation.x = Math.PI / 2;
    ceilingMesh.position.set(0, wallDims.height, wallDims.roomWidth / 2);
    scene.add(ceilingMesh);

    const sideWallGeo = new THREE.PlaneGeometry(wallDims.roomWidth, wallDims.height);
    const sideWallMat = new THREE.MeshStandardMaterial({ color: 0x141519, roughness: 0.8 });
    const leftWall = new THREE.Mesh(sideWallGeo, sideWallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-wallDims.length / 2, wallDims.height / 2, wallDims.roomWidth / 2);
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(sideWallGeo, sideWallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(wallDims.length / 2, wallDims.height / 2, wallDims.roomWidth / 2);
    scene.add(rightWall);

    requestRender();

    // Observe container resize smoothly without layout thrashing
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || !rendererRef.current || !cameraRef.current) return;
      const w = Math.max(1, Math.round(entry.contentRect.width));
      const h = Math.max(1, Math.round(entry.contentRect.height));
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      if (renderFrameIdRef.current) {
        cancelAnimationFrame(renderFrameIdRef.current);
        renderFrameIdRef.current = 0;
      }
      if (rotateFrameIdRef.current) {
        cancelAnimationFrame(rotateFrameIdRef.current);
        rotateFrameIdRef.current = 0;
      }
      disposeObjectTree(panelsGroupRef.current, sharedTexturesRef.current);
      disposeObjectTree(selectionOutlineGroupRef.current);
      disposeObjectTree(ledLightsGroupRef.current);
      disposeObjectTree(seamLinesGroupRef.current);
      sharedTexturesRef.current.forEach((t) => t.dispose());
      sharedTexturesRef.current.clear();
      imageTexCacheRef.current.forEach((t) => t.dispose());
      imageTexCacheRef.current.clear();

      panelsGroupRef.current = null;
      panelMaterialsRef.current = [];
      panelMeshesRef.current = [];
      selectionOutlineGroupRef.current = null;
      ledLightsGroupRef.current = null;
      seamLinesGroupRef.current = null;

      floorGeo.dispose();
      floorMat.dispose();
      ceilingGeo.dispose();
      ceilingMat.dispose();
      sideWallGeo.dispose();
      sideWallMat.dispose();
      ambientLightRef.current = null;
      spotLightsRef.current = [];
      floorMatRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      rendererRef.current = null;
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wallDims.length, wallDims.height, wallDims.roomWidth, requestRender]);

  // 2. Reactively update ambient, spotlight, and floor reflection without rebuilding scene
  useEffect(() => {
    if (ambientLightRef.current) {
      ambientLightRef.current.intensity = lighting.ambientIntensity;
    }
    spotLightsRef.current.forEach((spot) => {
      spot.intensity = lighting.spotlightIntensity;
      spot.color.set(lighting.spotlightColor);
    });
    if (floorMatRef.current) {
      floorMatRef.current.roughness = lighting.floorReflection ? 0.25 : 0.85;
      floorMatRef.current.metalness = lighting.floorReflection ? 0.6 : 0.08;
      floorMatRef.current.needsUpdate = true;
    }
    requestRender();
  }, [
    lighting.ambientIntensity,
    lighting.spotlightIntensity,
    lighting.spotlightColor,
    lighting.floorReflection,
    requestRender,
  ]);

  // 3. Build 3D Wall Panel Meshes ONLY when style, customTexture, or wall panel geometry changes
  useEffect(() => {
    const activeScene = sceneRef.current;
    if (!activeScene) return;

    let isCancelled = false;

    const buildPanels = (loadedImgTex: THREE.Texture | null, isDriveFullWall: boolean) => {
      if (isCancelled || sceneRef.current !== activeScene) return;

      if (panelsGroupRef.current) {
        activeScene.remove(panelsGroupRef.current);
        disposeObjectTree(panelsGroupRef.current, sharedTexturesRef.current);
      }

      // Clear previous non-cached procedural shared textures
      sharedTexturesRef.current.forEach((tex) => {
        if (!Array.from(imageTexCacheRef.current.values()).includes(tex)) {
          tex.dispose();
        }
      });
      sharedTexturesRef.current.clear();

      const panelsGroup = new THREE.Group();
      const nextMaterials: THREE.MeshStandardMaterial[] = [];
      const nextMeshes: THREE.Mesh[] = [];

      let diffuseTex: THREE.Texture;
      let bumpTex: THREE.Texture | null = null;
      let emissiveTex: THREE.Texture | null = null;
      hasBakedImageRef.current = Boolean(loadedImgTex);

      if (loadedImgTex) {
        diffuseTex = loadedImgTex;
        diffuseTex.colorSpace = THREE.SRGBColorSpace;
        diffuseTex.wrapS = THREE.ClampToEdgeWrapping;
        diffuseTex.wrapT = THREE.ClampToEdgeWrapping;
        diffuseTex.anisotropy = Math.min(8, rendererRef.current?.capabilities.getMaxAnisotropy() || 4);
        sharedTexturesRef.current.add(diffuseTex);
      } else {
        const diffuseCanvas = generateProceduralDecalCanvas(style, 1024, 640, 'diffuse');
        const bumpCanvas = generateProceduralDecalCanvas(style, 1024, 640, 'bump');
        const emissiveCanvas = generateProceduralDecalCanvas(style, 1024, 640, 'emissive');

        diffuseTex = new THREE.CanvasTexture(diffuseCanvas);
        diffuseTex.colorSpace = THREE.SRGBColorSpace;
        bumpTex = new THREE.CanvasTexture(bumpCanvas);
        emissiveTex = new THREE.CanvasTexture(emissiveCanvas);

        diffuseTex.wrapS = THREE.RepeatWrapping;
        diffuseTex.wrapT = THREE.ClampToEdgeWrapping;
        bumpTex.wrapS = THREE.RepeatWrapping;
        emissiveTex.wrapS = THREE.RepeatWrapping;

        sharedTexturesRef.current.add(diffuseTex);
        sharedTexturesRef.current.add(bumpTex);
        sharedTexturesRef.current.add(emissiveTex);
      }

      const startX = -wallDims.length / 2;
      const activeLedColor = lighting.ledColor || style.ledColor;

      panels.forEach((panel, i) => {
        const pWidth = panel.width;
        const pHeight = wallDims.height;
        const posX = startX + panel.startX + pWidth / 2;

        // Share GPU texture directly for full-size repeated modules; clone only when UV crop differs
        const needsCustomUv = (loadedImgTex && isDriveFullWall) || Math.abs(pWidth - wallDims.panelWidth) > 0.01;
        let pTex = diffuseTex;
        if (needsCustomUv) {
          pTex = diffuseTex.clone();
          if (loadedImgTex && isDriveFullWall) {
            pTex.repeat.set(pWidth / wallDims.length, 1);
            pTex.offset.set(panel.startX / wallDims.length, 0);
          } else {
            pTex.repeat.set(pWidth / wallDims.panelWidth, 1);
            pTex.offset.set(0, 0);
          }
          pTex.needsUpdate = true;
        }

        let pBump: THREE.Texture | null = bumpTex;
        if (bumpTex && needsCustomUv) {
          pBump = bumpTex.clone();
          pBump.repeat.set(pWidth / wallDims.panelWidth, 1);
          pBump.needsUpdate = true;
        }

        let pEmissive: THREE.Texture | null = emissiveTex;
        if (emissiveTex && needsCustomUv) {
          pEmissive = emissiveTex.clone();
          pEmissive.repeat.set(pWidth / wallDims.panelWidth, 1);
          pEmissive.needsUpdate = true;
        }

        const matParams: THREE.MeshStandardMaterialParameters = {
          map: pTex,
          roughness: loadedImgTex ? 0.58 : 0.45,
          metalness: loadedImgTex ? 0.08 : 0.3,
        };
        if (pBump) {
          matParams.bumpMap = pBump;
          matParams.bumpScale = style.textureBumpScale * 0.02;
        }
        if (pEmissive) {
          matParams.emissiveMap = pEmissive;
          matParams.emissive = new THREE.Color(lighting.ledEnabled ? activeLedColor : '#000000');
          matParams.emissiveIntensity = lighting.ledEnabled ? lighting.ledIntensity * 0.8 : 0;
        }

        const panelMat = new THREE.MeshStandardMaterial(matParams);
        const panelGeo = new THREE.BoxGeometry(Math.max(0.05, pWidth - 0.004), pHeight, 0.02);
        const panelMesh = new THREE.Mesh(panelGeo, panelMat);
        panelMesh.position.set(posX, pHeight / 2, 0);
        panelMesh.castShadow = true;
        panelMesh.receiveShadow = true;
        panelMesh.userData = { panelIndex: i };

        panelsGroup.add(panelMesh);
        nextMaterials.push(panelMat);
        nextMeshes.push(panelMesh);
      });

      activeScene.add(panelsGroup);
      panelsGroupRef.current = panelsGroup;
      panelMaterialsRef.current = nextMaterials;
      panelMeshesRef.current = nextMeshes;
      requestRender();
    };

    const imageUrl = customTexture?.url || style.textureUrl;
    const isDriveFullWall = Boolean(customTexture && customTexture.mappingMode === 'full_wall');

    if (imageUrl) {
      const cached = imageTexCacheRef.current.get(imageUrl);
      if (cached) {
        buildPanels(cached, isDriveFullWall);
      } else {
        const loader = new THREE.TextureLoader();
        loader.load(
          imageUrl,
          (tex) => {
            if (isCancelled) {
              tex.dispose();
              return;
            }
            imageTexCacheRef.current.set(imageUrl, tex);
            buildPanels(tex, isDriveFullWall);
          },
          undefined,
          () => buildPanels(null, false)
        );
      }
    } else {
      buildPanels(null, false);
    }

    return () => {
      isCancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [style, customTexture, wallDims, panels, requestRender]);

  // 4. Lightweight LED Joint Lights & Emissive Sync (ZERO mesh/texture rebuild!)
  useEffect(() => {
    const activeScene = sceneRef.current;
    if (!activeScene) return;

    if (ledLightsGroupRef.current) {
      activeScene.remove(ledLightsGroupRef.current);
      disposeObjectTree(ledLightsGroupRef.current);
    }

    const activeLedColor = lighting.ledColor || style.ledColor;
    panelMaterialsRef.current.forEach((mat) => {
      if (mat.emissiveMap) {
        mat.emissive.set(lighting.ledEnabled ? activeLedColor : '#000000');
        mat.emissiveIntensity = lighting.ledEnabled ? lighting.ledIntensity * 0.8 : 0;
      }
    });

    const ledLightsGroup = new THREE.Group();
    if (lighting.ledEnabled) {
      const startX = -wallDims.length / 2;
      panels.forEach((panel, i) => {
        if (i === 0) return;
        const ledX = startX + panel.startX;
        const ledLight = new THREE.PointLight(
          activeLedColor,
          lighting.ledIntensity * (hasBakedImageRef.current ? 0.8 : 1.5),
          3.5
        );
        ledLight.position.set(ledX, wallDims.height / 2, 0.18);
        ledLightsGroup.add(ledLight);

        if (!hasBakedImageRef.current) {
          const stripGeo = new THREE.BoxGeometry(0.02, wallDims.height, 0.025);
          const stripMat = new THREE.MeshBasicMaterial({ color: activeLedColor });
          const stripMesh = new THREE.Mesh(stripGeo, stripMat);
          stripMesh.position.set(ledX, wallDims.height / 2, 0.015);
          ledLightsGroup.add(stripMesh);
        }
      });
    }

    activeScene.add(ledLightsGroup);
    ledLightsGroupRef.current = ledLightsGroup;
    requestRender();
  }, [
    lighting.ledEnabled,
    lighting.ledColor,
    lighting.ledIntensity,
    style.ledColor,
    wallDims.length,
    wallDims.height,
    panels,
    requestRender,
  ]);

  // 5. Lightweight Seam Lines, Dimensions & Selection Outline Sync (ZERO texture reload!)
  useEffect(() => {
    const activeScene = sceneRef.current;
    if (!activeScene) return;

    if (seamLinesGroupRef.current) {
      activeScene.remove(seamLinesGroupRef.current);
      disposeObjectTree(seamLinesGroupRef.current);
    }
    if (selectionOutlineGroupRef.current) {
      activeScene.remove(selectionOutlineGroupRef.current);
      disposeObjectTree(selectionOutlineGroupRef.current);
    }

    const startX = -wallDims.length / 2;
    const seamLinesGroup = new THREE.Group();

    if (showSeamLines) {
      panels.forEach((panel, i) => {
        if (i === 0) return;
        const seamX = startX + panel.startX;
        const seamGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(seamX, 0, 0.025),
          new THREE.Vector3(seamX, wallDims.height, 0.025),
        ]);
        const seamMat = new THREE.LineDashedMaterial({
          color: 0xffcc00,
          dashSize: 0.1,
          gapSize: 0.05,
        });
        const seamLine = new THREE.Line(seamGeo, seamMat);
        seamLine.computeLineDistances();
        seamLinesGroup.add(seamLine);
      });
    }

    if (showDimensions) {
      const dimGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(startX, wallDims.height + 0.2, 0.03),
        new THREE.Vector3(-startX, wallDims.height + 0.2, 0.03),
      ]);
      const dimMat = new THREE.LineBasicMaterial({ color: 0x00e5ff });
      const dimLine = new THREE.Line(dimGeo, dimMat);
      seamLinesGroup.add(dimLine);
    }

    const outlineGroup = new THREE.Group();
    if (selectedPanelIndex !== null && panels[selectedPanelIndex]) {
      const panel = panels[selectedPanelIndex];
      const posX = startX + panel.startX + panel.width / 2;
      const outlineGeo = new THREE.BoxGeometry(panel.width + 0.04, wallDims.height + 0.04, 0.025);
      const outlineMat = new THREE.MeshBasicMaterial({ color: 0xffd700, wireframe: true });
      const outlineMesh = new THREE.Mesh(outlineGeo, outlineMat);
      outlineMesh.position.set(posX, wallDims.height / 2, 0);
      outlineGroup.add(outlineMesh);
    }

    activeScene.add(seamLinesGroup);
    activeScene.add(outlineGroup);
    seamLinesGroupRef.current = seamLinesGroup;
    selectionOutlineGroupRef.current = outlineGroup;
    requestRender();
  }, [selectedPanelIndex, showSeamLines, showDimensions, wallDims.length, wallDims.height, panels, requestRender]);

  // Handle Pointer Click on 3D Panels (ignore orbit drags)
  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragDistanceRef.current > 5) return;
    if (!mountRef.current || !cameraRef.current || panelMeshesRef.current.length === 0) return;

    const rect = mountRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(x, y), cameraRef.current);

    const intersects = raycaster.intersectObjects(panelMeshesRef.current);
    const panelHit = intersects.find((hit) => typeof hit.object.userData?.panelIndex === 'number');
    if (panelHit) {
      onSelectPanel(panelHit.object.userData.panelIndex);
    } else {
      onSelectPanel(null);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDragging.current = true;
    dragDistanceRef.current = 0;
    previousMousePosition.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging.current || !cameraRef.current) return;

    const deltaX = e.clientX - previousMousePosition.current.x;
    const deltaY = e.clientY - previousMousePosition.current.y;
    dragDistanceRef.current += Math.hypot(deltaX, deltaY);

    cameraRef.current.position.x -= deltaX * 0.015;
    cameraRef.current.position.y = Math.max(
      0.5,
      Math.min(wallDims.height + 2, cameraRef.current.position.y + deltaY * 0.01)
    );
    cameraRef.current.lookAt(cameraTarget.current);
    previousMousePosition.current = { x: e.clientX, y: e.clientY };
    requestRender();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    isDragging.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!cameraRef.current) return;
    const nextZ = Math.max(2.4, Math.min(22, cameraRef.current.position.z + e.deltaY * 0.008));
    cameraRef.current.position.z = nextZ;
    cameraRef.current.lookAt(cameraTarget.current);
    requestRender();
  };

  const setCameraPreset = (preset: CameraPreset) => {
    setActivePreset(preset);
    setIsRotating(false);
    if (!cameraRef.current) return;

    const cam = cameraRef.current;
    if (preset === 'overview') {
      cam.position.set(0, wallDims.height / 2, Math.max(9.5, wallDims.length * 0.58));
      cameraTarget.current.set(0, wallDims.height / 2, 0);
      cam.lookAt(cameraTarget.current);
    } else if (preset === 'walkthrough') {
      cam.position.set(-wallDims.length / 2 + 2, 1.6, 3.5);
      cameraTarget.current.set(wallDims.length / 2, 1.6, 0);
      cam.lookAt(cameraTarget.current);
    } else if (preset === 'close_panel') {
      const safeIdx = selectedPanelIndex !== null && panels[selectedPanelIndex] ? selectedPanelIndex : 0;
      const targetPanel = panels[safeIdx];
      const startX = -wallDims.length / 2;
      const posX = startX + targetPanel.startX + targetPanel.width / 2;
      cam.position.set(posX, wallDims.height / 2, 3.2);
      cameraTarget.current.set(posX, wallDims.height / 2, 0);
      cam.lookAt(cameraTarget.current);
    } else if (preset === 'top_down') {
      cam.position.set(0, 16.0, 5.0);
      cameraTarget.current.set(0, 0, 0);
      cam.lookAt(cameraTarget.current);
    }
    requestRender();
  };

  const selectedPanel = selectedPanelIndex !== null ? panels[selectedPanelIndex] ?? null : null;

  return (
    <div className="relative w-full h-[580px] bg-neutral-950 rounded-2xl overflow-hidden border border-neutral-800 shadow-2xl select-none group">
      {/* 3D WebGL Canvas */}
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
        onClick={handleCanvasClick}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
      />

      {/* Floating Camera Preset Controls */}
      <div className="absolute top-4 left-4 flex flex-wrap gap-2 bg-neutral-900/85 backdrop-blur-md p-2 rounded-xl border border-neutral-700/60 shadow-lg">
        <button
          type="button"
          onClick={() => setCameraPreset('overview')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
            activePreset === 'overview'
              ? 'bg-amber-500 text-neutral-950 font-semibold shadow-md'
              : 'text-neutral-300 hover:bg-neutral-800'
          }`}
        >
          <Maximize2 className="w-3.5 h-3.5" /> Wide {wallDims.length}m
        </button>
        <button
          type="button"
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
          type="button"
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
          type="button"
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

      {/* Auto Orbit Toggle */}
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setIsRotating((prev) => !prev)}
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
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-neutral-400">
            Tường chính: <strong className="text-amber-400">{wallDims.length}m</strong> ×{' '}
            <strong className="text-amber-400">{wallDims.height}m</strong>
          </span>
          <span className="text-neutral-400 border-l border-neutral-700 pl-4">
            Khổ Module Decal:{' '}
            <strong className="text-amber-400">
              {wallDims.panelWidth}m × {wallDims.height}m
            </strong>
          </span>
          <span className="text-neutral-400 border-l border-neutral-700 pl-4">
            Số tấm ghép: <strong className="text-amber-400">{panels.length} tấm</strong>
          </span>
        </div>

        {selectedPanel && (
          <div className="bg-amber-500/10 text-amber-300 px-3 py-1 rounded-md border border-amber-500/30 font-semibold">
            Đang chọn Tấm số {selectedPanel.id} ({selectedPanel.width}m × {selectedPanel.height}m)
          </div>
        )}
      </div>
    </div>
  );
};
