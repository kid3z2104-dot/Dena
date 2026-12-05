import { CustomWallTexture, DecalStyle, PanelInfo, WallDimensions } from '../types';

/**
 * Computes exact wall panel divisions using integer-millimeter arithmetic
 * so IEEE-754 modulo errors (e.g. 16.8 % 4.2) never create phantom partial panels.
 */
export function calculateWallPanels(wallDims: WallDimensions): PanelInfo[] {
  const lengthMm = Math.max(100, Math.round(wallDims.length * 1000));
  const panelMm = Math.max(100, Math.round(wallDims.panelWidth * 1000));
  const fullCount = Math.floor(lengthMm / panelMm);
  const remMm = lengthMm - fullCount * panelMm;
  const hasPartial = remMm > 50;
  const totalPanels = Math.max(1, hasPartial ? fullCount + 1 : fullCount);

  return Array.from({ length: totalPanels }).map((_, idx) => {
    const isLast = idx === totalPanels - 1;
    const widthMm = isLast && hasPartial ? remMm : Math.min(panelMm, lengthMm - idx * panelMm);
    const startMm = idx * panelMm;
    const endMm = startMm + widthMm;
    const width = parseFloat((widthMm / 1000).toFixed(2));
    const startX = parseFloat((startMm / 1000).toFixed(2));
    const endX = parseFloat((endMm / 1000).toFixed(2));
    const area = parseFloat((width * wallDims.height).toFixed(2));

    return {
      id: idx + 1,
      name: `Tấm ${idx + 1}`,
      startX,
      endX,
      width,
      height: wallDims.height,
      area,
      isPartial: isLast && hasPartial,
      overlapLeftMm: idx > 0 ? wallDims.overlapMargin : 0,
      overlapRightMm: idx < totalPanels - 1 ? wallDims.overlapMargin : 0,
    };
  });
}

/**
 * Generates procedural canvas textures (diffuse, bump, roughness, emissive)
 * that tile seamlessly across standard module panels.
 */
export function generateProceduralDecalCanvas(
  style: DecalStyle,
  width: number = 2048,
  height: number = 1280,
  type: 'diffuse' | 'bump' | 'emissive' | 'roughness' = 'diffuse'
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  if (type === 'emissive') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);
  } else if (type === 'bump') {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, width, height);
  } else if (type === 'roughness') {
    ctx.fillStyle = '#888888';
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.fillStyle = style.primaryColor;
    ctx.fillRect(0, 0, width, height);
    addNoiseTexture(ctx, width, height, 0.04);
  }

  const sectionWidth = width;

  switch (style.patternType) {
    case 'deka_vbevel_v3':
      drawDekaVBevelPattern(ctx, width, height, style, type);
      break;
    case 'slats_and_stone':
    case 'wavy_relief':
      drawSlatsAndStonePattern(ctx, width, height, style, type, sectionWidth);
      break;
    case 'geometric_diagonals':
      drawGeometricDiagonalsPattern(ctx, width, height, style, type, sectionWidth);
      break;
    case 'marble_panel':
      drawMarbleLogoPattern(ctx, width, height, style, type, sectionWidth);
      break;
    default:
      drawSlatsAndStonePattern(ctx, width, height, style, type, sectionWidth);
  }

  return canvas;
}

function drawDekaVBevelPattern(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  style: DecalStyle,
  type: 'diffuse' | 'bump' | 'emissive' | 'roughness'
) {
  const xOuterTop = width * (420 / 4200);
  const xOuterBot = width * (1120 / 4200);
  const xInner = width * (1680 / 4200);

  if (type === 'emissive') {
    // Top linear 2700K cove + asymmetric diagonal V-bevel LED canyons
    const topGrad = ctx.createLinearGradient(0, 0, 0, height * 0.14);
    topGrad.addColorStop(0, style.ledColor);
    topGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, width, height * 0.14);

    ctx.strokeStyle = style.ledColor;
    ctx.lineWidth = Math.max(3, width * 0.0028);
    ctx.beginPath();
    ctx.moveTo(xOuterBot, 0);
    ctx.lineTo(xInner, height);
    ctx.moveTo(width - xOuterBot, 0);
    ctx.lineTo(width - xInner, height);
    ctx.stroke();
    return;
  }

  // Background 28 mm smoked walnut vertical micro-flutes
  const fluteCount = 150;
  const pitch = width / fluteCount;
  for (let i = 0; i < fluteCount; i++) {
    const fx = i * pitch;
    ctx.fillStyle = type === 'bump' ? '#d8d8d8' : '#2a1c14';
    ctx.fillRect(fx + pitch * 0.14, 0, pitch * 0.72, height);
    ctx.fillStyle = type === 'bump' ? '#202020' : '#0b0806';
    ctx.fillRect(fx, 0, pitch * 0.14, height);
    ctx.fillRect(fx + pitch * 0.86, 0, pitch * 0.14, height);
  }

  // Sculpted Travertine V-Bevel trapezoid monolith
  ctx.beginPath();
  ctx.moveTo(xOuterTop, 0);
  ctx.lineTo(width - xOuterTop, 0);
  ctx.lineTo(width - xOuterBot, height);
  ctx.lineTo(xOuterBot, height);
  ctx.closePath();

  if (type === 'bump') {
    ctx.fillStyle = '#c0c0c0';
    ctx.fill();
  } else {
    const stoneGrad = ctx.createLinearGradient(0, 0, 0, height);
    stoneGrad.addColorStop(0, '#9c8369');
    stoneGrad.addColorStop(0.28, '#6e5c4c');
    stoneGrad.addColorStop(1, '#4f4237');
    ctx.fillStyle = stoneGrad;
    ctx.fill();
  }

  // Vertical architectural shadow joints
  const joints = [xOuterBot, xInner, width - xInner, width - xOuterBot];
  ctx.fillStyle = type === 'bump' ? '#151515' : '#120f0d';
  joints.forEach((jx) => {
    ctx.fillRect(jx - 2, 0, 4, height);
  });

  // Glowing V-bevel canyon accents
  if (type === 'diffuse') {
    ctx.strokeStyle = style.ledColor;
    ctx.lineWidth = Math.max(2, width * 0.002);
    ctx.beginPath();
    ctx.moveTo(xOuterBot, 0);
    ctx.lineTo(xInner, height);
    ctx.moveTo(width - xOuterBot, 0);
    ctx.lineTo(width - xInner, height);
    ctx.stroke();
  }
}

function addNoiseTexture(ctx: CanvasRenderingContext2D, width: number, height: number, opacity: number) {
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    const noise = (Math.random() - 0.5) * 255 * opacity;
    data[i] = Math.min(255, Math.max(0, data[i] + noise));
    data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
    data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
  }
  ctx.putImageData(imgData, 0, 0);
}

function drawSlatsAndStonePattern(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  style: DecalStyle,
  type: string,
  sectionWidth: number
) {
  const numModules = 4;
  const moduleW = sectionWidth / numModules;

  for (let m = 0; m < numModules; m++) {
    const xStart = m * moduleW;

    const ledW = 12;
    if (m === 0 || m === 2 || m === 3) {
      if (type === 'emissive') {
        ctx.fillStyle = style.ledColor;
        ctx.fillRect(xStart, 0, ledW, height);
        const grad = ctx.createLinearGradient(xStart - 40, 0, xStart + 40, 0);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.5, style.ledColor);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(xStart - 40, 0, 80, height);
      } else if (type === 'diffuse') {
        ctx.fillStyle = style.accentColor;
        ctx.fillRect(xStart - 3, 0, ledW + 6, height);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(xStart, 0, ledW, height);
      } else if (type === 'bump') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(xStart - 3, 0, ledW + 6, height);
      }
    }

    if (m === 0) {
      drawWavyStoneRelief(ctx, xStart + ledW, 0, moduleW - ledW, height, style, type);
    } else if (m === 1) {
      drawVerticalSlats(ctx, xStart, 0, moduleW, height, style, type);
    } else if (m === 2) {
      drawDiagonalSlats(ctx, xStart, 0, moduleW, height, style, type);
    } else {
      drawMattePlaster(ctx, xStart, 0, moduleW, height, style, type);
    }
  }

  if (type === 'diffuse') {
    ctx.fillStyle = style.accentColor;
    ctx.fillRect(width - 6, 0, 6, height);
  } else if (type === 'bump') {
    ctx.fillStyle = '#d0d0d0';
    ctx.fillRect(width - 6, 0, 6, height);
  }
}

function drawWavyStoneRelief(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  style: DecalStyle,
  type: string
) {
  if (type === 'emissive') return;

  const numWaves = 18;
  const waveH = h / numWaves;

  for (let i = 0; i < numWaves; i++) {
    const currY = y + i * waveH;
    ctx.beginPath();
    ctx.moveTo(x, currY);
    ctx.bezierCurveTo(
      x + w * 0.4, currY + waveH * 0.8,
      x + w * 0.6, currY - waveH * 0.4,
      x + w, currY + waveH * 0.5
    );
    ctx.lineTo(x + w, currY + waveH * 1.5);
    ctx.bezierCurveTo(
      x + w * 0.6, currY + waveH * 0.6,
      x + w * 0.4, currY + waveH * 1.8,
      x, currY + waveH
    );
    ctx.closePath();

    if (type === 'bump') {
      const bumpGrad = ctx.createLinearGradient(x, currY, x + w, currY + waveH);
      bumpGrad.addColorStop(0, i % 2 === 0 ? '#ffffff' : '#303030');
      bumpGrad.addColorStop(1, i % 2 === 0 ? '#404040' : '#e0e0e0');
      ctx.fillStyle = bumpGrad;
    } else {
      const colorGrad = ctx.createLinearGradient(x, currY, x + w, currY + waveH);
      colorGrad.addColorStop(0, style.secondaryColor);
      colorGrad.addColorStop(0.5, '#121214');
      colorGrad.addColorStop(1, style.primaryColor);
      ctx.fillStyle = colorGrad;
    }
    ctx.fill();
  }
}

function drawVerticalSlats(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  style: DecalStyle,
  type: string
) {
  if (type === 'emissive') return;

  const slatCount = 12;
  const slatW = w / slatCount;

  for (let s = 0; s < slatCount; s++) {
    const sx = x + s * slatW;
    const gap = 3;

    if (type === 'bump') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, y, slatW - gap, h);
      ctx.fillStyle = '#101010';
      ctx.fillRect(sx + slatW - gap, y, gap, h);
    } else {
      ctx.fillStyle = '#26262a';
      ctx.fillRect(sx, y, slatW - gap, h);
      ctx.fillStyle = '#0a0a0c';
      ctx.fillRect(sx + slatW - gap, y, gap, h);
      ctx.fillStyle = style.accentColor;
      ctx.fillRect(sx + slatW - gap - 1, y, 1, h);
    }
  }
}

function drawDiagonalSlats(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  style: DecalStyle,
  type: string
) {
  if (type === 'emissive') return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const lineSpacing = 16;
  const totalLines = Math.ceil((w + h) / lineSpacing);

  for (let i = 0; i < totalLines; i++) {
    const offset = i * lineSpacing;

    ctx.beginPath();
    ctx.moveTo(x - h + offset, y + h);
    ctx.lineTo(x + offset, y);

    if (type === 'bump') {
      ctx.strokeStyle = i % 2 === 0 ? '#ffffff' : '#303030';
      ctx.lineWidth = 8;
    } else {
      ctx.strokeStyle = i % 2 === 0 ? style.secondaryColor : '#101012';
      ctx.lineWidth = 10;
    }
    ctx.stroke();

    if (i % 4 === 0 && type === 'diffuse') {
      ctx.beginPath();
      ctx.moveTo(x - h + offset, y + h);
      ctx.lineTo(x + offset, y);
      ctx.strokeStyle = style.accentColor;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawMattePlaster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  style: DecalStyle,
  type: string
) {
  if (type === 'emissive') return;

  if (type === 'bump') {
    ctx.fillStyle = '#808080';
    ctx.fillRect(x, y, w, h);
  } else {
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, style.primaryColor);
    grad.addColorStop(0.5, '#1e1e22');
    grad.addColorStop(1, style.primaryColor);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
  }
}

function drawGeometricDiagonalsPattern(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  style: DecalStyle,
  type: string,
  sectionWidth: number
) {
  const gridW = sectionWidth / 6;
  for (let i = 0; i < 6; i++) {
    const x = i * gridW;
    drawDiagonalSlats(ctx, x, 0, gridW, height, style, type);
    if (i % 2 === 0) {
      if (type === 'emissive') {
        ctx.fillStyle = style.ledColor;
        ctx.fillRect(x, 0, 10, height);
      } else if (type === 'diffuse') {
        ctx.fillStyle = style.accentColor;
        ctx.fillRect(x - 2, 0, 14, height);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, 0, 10, height);
      }
    }
  }
}

function drawMarbleLogoPattern(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  style: DecalStyle,
  type: string,
  sectionWidth: number
) {
  const centerX = width / 2;
  const centerY = height / 2;
  const boxW = sectionWidth * 0.45;
  const boxH = height * 0.7;

  drawVerticalSlats(ctx, 0, 0, width, height, style, type);

  if (type === 'emissive') {
    ctx.fillStyle = style.accentColor;
    ctx.fillRect(centerX - boxW * 0.4, centerY - 40, boxW * 0.8, 25);
    ctx.fillRect(centerX - boxW * 0.4, centerY + 15, boxW * 0.8, 25);
  } else if (type === 'diffuse') {
    ctx.fillStyle = '#1c1c20';
    ctx.fillRect(centerX - boxW / 2, centerY - boxH / 2, boxW, boxH);
    ctx.strokeStyle = style.accentColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(centerX - boxW / 2, centerY - boxH / 2, boxW, boxH);

    ctx.fillStyle = style.accentColor;
    ctx.fillRect(centerX - boxW * 0.4, centerY - 40, boxW * 0.8, 25);
    ctx.fillRect(centerX - boxW * 0.4, centerY + 15, boxW * 0.8, 25);
  }
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

function drawPrintOverlays(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  panelNumber: number,
  totalPanels: number,
  panelWidthM: number,
  panelHeightM: number,
  overlapMm: number
) {
  const overlapPx = Math.max(6, Math.round(canvasWidth * ((overlapMm / 1000) / Math.max(0.1, panelWidthM))));
  const fontSize = Math.max(12, Math.min(16, Math.round(canvasWidth * 0.015)));

  // Left Overlap Margin (if not first panel)
  if (panelNumber > 1 && overlapMm > 0) {
    ctx.fillStyle = 'rgba(255, 193, 7, 0.25)';
    ctx.fillRect(0, 0, overlapPx, canvasHeight);

    ctx.strokeStyle = '#ffc107';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(overlapPx, 0);
    ctx.lineTo(overlapPx, canvasHeight);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#ffc107';
    ctx.font = `bold ${fontSize}px sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(`MÍ TRÁI +${overlapMm}mm`, Math.min(overlapPx + 8, canvasWidth * 0.1), 30);
  }

  // Right Overlap Margin (if not last panel)
  if (panelNumber < totalPanels && overlapMm > 0) {
    ctx.fillStyle = 'rgba(255, 193, 7, 0.25)';
    ctx.fillRect(canvasWidth - overlapPx, 0, overlapPx, canvasHeight);

    ctx.strokeStyle = '#ffc107';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(canvasWidth - overlapPx, 0);
    ctx.lineTo(canvasWidth - overlapPx, canvasHeight);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#ffc107';
    ctx.font = `bold ${fontSize}px sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(`MÍ PHẢI +${overlapMm}mm`, canvasWidth - overlapPx - 8, 30);
  }

  // Responsive Panel Tag Info Box (never clips on narrow partial panels)
  const tagW = Math.min(440, canvasWidth - 24);
  const tagH = 88;
  const tagX = (canvasWidth - tagW) / 2;
  const tagY = canvasHeight - tagH - 18;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.fillRect(tagX, tagY, tagW, tagH);
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 2;
  ctx.strokeRect(tagX, tagY, tagW, tagH);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.min(20, Math.max(13, Math.round(tagW * 0.055)))}px sans-serif`;
  ctx.fillText(`TẤM PANEL SỐ ${panelNumber} / ${totalPanels}`, canvasWidth / 2, tagY + 34);
  ctx.font = `${Math.min(15, Math.max(11, Math.round(tagW * 0.04)))}px sans-serif`;
  ctx.fillStyle = '#e0e0e0';
  ctx.fillText(`Kích thước: ${panelWidthM.toFixed(2)}m × ${panelHeightM.toFixed(2)}m (Decal 3D UV)`, canvasWidth / 2, tagY + 64);
  ctx.textAlign = 'left';
}

/**
 * Renders an individual print panel canvas (supports baked style textures,
 * Google Drive custom textures with full_wall/per_panel cropping, and procedural styles)
 * with proportional partial-panel cropping and non-overlapping crop marks.
 */
export async function renderPrintPanelCanvasAsync(params: {
  panelNumber: number;
  totalPanels: number;
  panelStartX: number;
  panelWidthM: number;
  standardPanelWidthM: number;
  wallLengthM: number;
  panelHeightM: number;
  style: DecalStyle;
  overlapMm?: number;
  customTexture?: CustomWallTexture | null;
}): Promise<HTMLCanvasElement> {
  const {
    panelNumber,
    totalPanels,
    panelStartX,
    panelWidthM,
    standardPanelWidthM,
    wallLengthM,
    panelHeightM,
    style,
    overlapMm = 20,
    customTexture = null,
  } = params;

  const targetHeight = 1000;
  const canvasWidth = Math.max(240, Math.round(targetHeight * (panelWidthM / Math.max(0.1, panelHeightM))));
  const canvasHeight = targetHeight;

  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const imageUrl = customTexture?.url || style.textureUrl;
  let drewImage = false;

  if (imageUrl) {
    try {
      const img = await loadImageElement(imageUrl);
      if (customTexture && customTexture.mappingMode === 'full_wall') {
        const sx = (panelStartX / Math.max(0.1, wallLengthM)) * img.naturalWidth;
        const sw = (panelWidthM / Math.max(0.1, wallLengthM)) * img.naturalWidth;
        ctx.drawImage(img, sx, 0, sw, img.naturalHeight, 0, 0, canvasWidth, canvasHeight);
      } else {
        // Per-module mapping: crop proportionally from left for partial trailing panels (never stretch!)
        const cropRatio = Math.min(1, panelWidthM / Math.max(0.1, standardPanelWidthM));
        const sw = img.naturalWidth * cropRatio;
        ctx.drawImage(img, 0, 0, sw, img.naturalHeight, 0, 0, canvasWidth, canvasHeight);
      }
      drewImage = true;
    } catch {
      drewImage = false;
    }
  }

  if (!drewImage) {
    const fullModuleW = Math.round(targetHeight * (standardPanelWidthM / Math.max(0.1, panelHeightM)));
    const fullModuleCanvas = generateProceduralDecalCanvas(style, fullModuleW, targetHeight, 'diffuse');
    const cropW = Math.min(fullModuleW, Math.round(fullModuleW * (panelWidthM / Math.max(0.1, standardPanelWidthM))));
    ctx.drawImage(fullModuleCanvas, 0, 0, cropW, targetHeight, 0, 0, canvasWidth, canvasHeight);
  }

  drawPrintOverlays(ctx, canvasWidth, canvasHeight, panelNumber, totalPanels, panelWidthM, panelHeightM, overlapMm);
  return canvas;
}
