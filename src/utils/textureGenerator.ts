import { DecalStyle } from '../types';

/**
 * Generates procedural canvas textures (diffuse, bump, roughness, emissive)
 * that tile seamlessly across 4m x 2.5m panels.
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

  // Background base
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
    // Diffuse background
    ctx.fillStyle = style.primaryColor;
    ctx.fillRect(0, 0, width, height);
    
    // Add realistic subtle stone/concrete grain texture
    addNoiseTexture(ctx, width, height, 0.04);
  }

  // Draw pattern based on style
  const panelCountInTexture = 1; // Represents 1 standard 4m x 2.5m panel
  const sectionWidth = width / panelCountInTexture;

  switch (style.patternType) {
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
  // Divided into vertical sections matching 4m panel proportions
  // A 4m panel contains: 1) Stone wave section, 2) Fluted slat section, 3) Smooth dark panel, 4) LED border channels
  const numModules = 4;
  const moduleW = sectionWidth / numModules;

  for (let m = 0; m < numModules; m++) {
    const xStart = m * moduleW;

    // LED Channel between modules (Seamless at edges: at x=0 and x=sectionWidth)
    const ledW = 12;
    if (m === 0 || m === 2 || m === 3) {
      if (type === 'emissive') {
        ctx.fillStyle = style.ledColor;
        ctx.fillRect(xStart, 0, ledW, height);
        // Soft bloom
        const grad = ctx.createLinearGradient(xStart - 40, 0, xStart + 40, 0);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.5, style.ledColor);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(xStart - 40, 0, 80, height);
      } else if (type === 'diffuse') {
        // Gold metal trim housing
        ctx.fillStyle = style.accentColor;
        ctx.fillRect(xStart - 3, 0, ledW + 6, height);
        ctx.fillStyle = '#ffffff'; // Led core strip
        ctx.fillRect(xStart, 0, ledW, height);
      } else if (type === 'bump') {
        ctx.fillStyle = '#ffffff'; // High relief trim
        ctx.fillRect(xStart - 3, 0, ledW + 6, height);
      }
    }

    if (m === 0) {
      // 3D Wavy Organic Stone Relief
      drawWavyStoneRelief(ctx, xStart + ledW, 0, moduleW - ledW, height, style, type);
    } else if (m === 1) {
      // Acoustic Fluted Vertical Slats
      drawVerticalSlats(ctx, xStart, 0, moduleW, height, style, type);
    } else if (m === 2) {
      // Diagonal Textured Slat
      drawDiagonalSlats(ctx, xStart, 0, moduleW, height, style, type);
    } else {
      // Matte Dark Plaster / Micro-cement
      drawMattePlaster(ctx, xStart, 0, moduleW, height, style, type);
    }
  }

  // Right edge gold border trim for seamless panel connection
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
      // Slat diffuse
      ctx.fillStyle = '#26262a';
      ctx.fillRect(sx, y, slatW - gap, h);
      // Slat shadow gap
      ctx.fillStyle = '#0a0a0c';
      ctx.fillRect(sx + slatW - gap, y, gap, h);

      // Gold highlight on right edge of slat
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

    // Accent line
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
  // Similar logic for geometric style
  const gridW = sectionWidth / 6;
  for (let i = 0; i < 6; i++) {
    const x = i * gridW;
    drawDiagonalSlats(ctx, x, 0, gridW, height, style, type);
    // Vertical LED trim every 2 grid units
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
  // Center emblem panel with neon glowing strips (matching Image 1)
  const centerX = width / 2;
  const centerY = height / 2;
  const boxW = sectionWidth * 0.45;
  const boxH = height * 0.7;

  // Background fluted slats
  drawVerticalSlats(ctx, 0, 0, width, height, style, type);

  // Center raised acoustic mesh box
  if (type === 'emissive') {
    // Green glowing neon bars
    ctx.fillStyle = style.accentColor;
    ctx.fillRect(centerX - boxW * 0.4, centerY - 40, boxW * 0.8, 25);
    ctx.fillRect(centerX - boxW * 0.4, centerY + 15, boxW * 0.8, 25);
  } else if (type === 'diffuse') {
    // Raised textured box
    ctx.fillStyle = '#1c1c20';
    ctx.fillRect(centerX - boxW / 2, centerY - boxH / 2, boxW, boxH);
    ctx.strokeStyle = style.accentColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(centerX - boxW / 2, centerY - boxH / 2, boxW, boxH);

    // Glowing logo bars
    ctx.fillStyle = style.accentColor;
    ctx.fillRect(centerX - boxW * 0.4, centerY - 40, boxW * 0.8, 25);
    ctx.fillRect(centerX - boxW * 0.4, centerY + 15, boxW * 0.8, 25);
  }
}

/**
 * Renders an individual 4m x 2.5m print panel ready canvas for download or preview
 * complete with alignment arrows, overlap guides, and crop marks.
 */
export function renderPrintPanelCanvas(
  panelNumber: number,
  totalPanels: number,
  panelWidthM: number,
  panelHeightM: number,
  style: DecalStyle,
  overlapMm: number = 20
): HTMLCanvasElement {
  const canvasWidth = 1600; // standard preview width
  const canvasHeight = Math.round(canvasWidth * (panelHeightM / panelWidthM));
  
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Render texture canvas
  const textureCanvas = generateProceduralDecalCanvas(style, 1024, Math.round(1024 * (panelHeightM / panelWidthM)), 'diffuse');
  ctx.drawImage(textureCanvas, 0, 0, canvasWidth, canvasHeight);

  // Overlay Crop Marks & Overlap Zones
  const overlapPx = Math.round(canvasWidth * ((overlapMm / 1000) / panelWidthM));

  // Left Overlap Margin (if not first panel)
  if (panelNumber > 1) {
    ctx.fillStyle = 'rgba(255, 193, 7, 0.25)';
    ctx.fillRect(0, 0, overlapPx, canvasHeight);
    
    ctx.strokeStyle = '#ffc107';
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(overlapPx, 0);
    ctx.lineTo(overlapPx, canvasHeight);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#ffc107';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`GIÁP MÍ TRÁI +${overlapMm}mm`, 10, 30);
  }

  // Right Overlap Margin (if not last panel)
  if (panelNumber < totalPanels) {
    ctx.fillStyle = 'rgba(255, 193, 7, 0.25)';
    ctx.fillRect(canvasWidth - overlapPx, 0, overlapPx, canvasHeight);

    ctx.strokeStyle = '#ffc107';
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(canvasWidth - overlapPx, 0);
    ctx.lineTo(canvasWidth - overlapPx, canvasHeight);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#ffc107';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`GIÁP MÍ PHẢI +${overlapMm}mm`, canvasWidth - overlapPx - 180, 30);
  }

  // Panel Tag Info Box
  const tagW = 420;
  const tagH = 90;
  const tagX = (canvasWidth - tagW) / 2;
  const tagY = canvasHeight - tagH - 20;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.fillRect(tagX, tagY, tagW, tagH);
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 2;
  ctx.strokeRect(tagX, tagY, tagW, tagH);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`TẤM PANEL SỐ ${panelNumber} / ${totalPanels}`, tagX + 20, tagY + 35);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#e0e0e0';
  ctx.fillText(`Kích thước: ${panelWidthM.toFixed(2)}m x ${panelHeightM.toFixed(2)}m (Decal 3D UV)`, tagX + 20, tagY + 65);

  return canvas;
}
