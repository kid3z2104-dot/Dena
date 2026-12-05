import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

function buildFallbackSuggestion(wallDims: {
  length?: number;
  height?: number;
  panelWidth?: number;
  overlapMargin?: number;
} | undefined, currentStyle?: string) {
  const length = Number(wallDims?.length) > 0 ? Number(wallDims?.length) : 16.8;
  const height = Number(wallDims?.height) > 0 ? Number(wallDims?.height) : 2.5;
  const panelWidth = Number(wallDims?.panelWidth) > 0 ? Number(wallDims?.panelWidth) : 4.2;
  const overlapMargin = Number(wallDims?.overlapMargin) >= 0 ? Number(wallDims?.overlapMargin) : 20;

  const lengthMm = Math.round(length * 1000);
  const panelMm = Math.round(panelWidth * 1000);
  const fullCount = Math.floor(lengthMm / panelMm);
  const remMm = lengthMm - fullCount * panelMm;
  const hasPartial = remMm > 50;
  const panelSummary = hasPartial
    ? `${fullCount} tấm ${panelWidth}m × ${height}m + 1 tấm ${(remMm / 1000).toFixed(2)}m × ${height}m`
    : `${fullCount} tấm chuẩn ${panelWidth}m × ${height}m liền mạch`;

  return `GỢI Ý PHỐI CẢNH 3D DECAL VÀ TÍNH TOÁN VẬT TƯ:
- Mảng tường dài: ${length}m | Cao: ${height}m | Diện tích: ${(length * height).toFixed(2)}m²
- Quy cách chia tấm: ${panelSummary}

ĐỀ XUẤT THIẾT KẾ:
1. Mẫu phong cách: ${currentStyle || 'DEKA V-Bevel Signature — Đá Travertine Origami & Lam Óc Chó'}
2. Chất liệu: Decal UV PVC phủ màng mờ chống chói 3D dập nổi vân đá Travertine & lam gỗ tự nhiên.
3. Đèn LED: Khe LED giấu cạnh 12V 2700K Warm White kết hợp nẹp đồng Champagne Brushed 3mm.
4. Mép dán: Chồng mí ${overlapMargin}mm xả lưỡi trích đảm bảo khớp nối không lộ khe.`;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json());

  // API Endpoint: AI Decal Texture Prompt Assistant
  app.post('/api/ai-decal-prompt', async (req, res) => {
    const { prompt, wallDims, currentStyle } = req.body || {};
    try {
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        return res.json({
          result: buildFallbackSuggestion(wallDims, currentStyle),
        });
      }

      const length = Number(wallDims?.length) > 0 ? Number(wallDims?.length) : 16.8;
      const height = Number(wallDims?.height) > 0 ? Number(wallDims?.height) : 2.5;
      const panelWidth = Number(wallDims?.panelWidth) > 0 ? Number(wallDims?.panelWidth) : 4.2;
      const overlapMargin = Number(wallDims?.overlapMargin) >= 0 ? Number(wallDims?.overlapMargin) : 20;

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Bạn là chuyên gia thiết kế nội thất & in ấn decal 3D khổ lớn. Hãy tư vấn cho mảng tường ${length}m x ${height}m dán tấm decal khổ ${panelWidth}m x ${height}m. Yêu cầu của người dùng: "${String(prompt || '').slice(0, 1000)}". Phong cách hiện tại: "${String(currentStyle || '')}". Trả lời ngắn gọn, súc tích bằng tiếng Việt bao gồm:
1. Đánh giá bối cảnh & màu sắc phối hợp.
2. Quy cách in ấn Decal UV & kỹ thuật dán chồng mí ${overlapMargin}mm.
3. Giải pháp đèn LED thanh nhôm nẹp trang trí.`,
      });

      res.json({ result: response.text || buildFallbackSuggestion(wallDims, currentStyle) });
    } catch (err) {
      console.error('Error generating AI prompt:', err);
      res.json({
        result: buildFallbackSuggestion(wallDims, currentStyle),
      });
    }
  });

  // Unknown API routes return JSON 404 instead of SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // Vite middleware for dev / static for prod
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) return next();
        const patched = result.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR WebSocket disabled in preview environment */'
        );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(
      '/assets',
      express.static(path.join(distPath, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );
    app.use(
      express.static(distPath, {
        maxAge: '1d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
