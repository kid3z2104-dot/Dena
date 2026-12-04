import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Endpoint: AI Decal Texture Prompt Assistant
  app.post('/api/ai-decal-prompt', async (req, res) => {
    try {
      const { prompt, wallDims, currentStyle } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        return res.json({
          result: `GỢI Ý PHỐI CẢNH 3D DECAL VÀ TÍNH TOÁN VẬT TƯ:
- Mảng tường dài: ${wallDims?.length || 20.6}m | Cao: ${wallDims?.height || 2.5}m | Diện tích: ${((wallDims?.length || 20.6) * (wallDims?.height || 2.5)).toFixed(2)}m²
- Số lượng tấm in 4m x 2.5m: ${Math.ceil((wallDims?.length || 20.6) / 4.0)} tấm ghép liền mạch.

ĐỀ XUẤT THIẾT KẾ:
1. Mẫu phong cách: ${currentStyle || 'Đá Đen Vân 3D & Nẹp Inox Vàng Gold'}
2. Chất liệu: Decal UV PVC phủ màng chống chói 3D dập nổi vân đá tự nhiên.
3. Đèn LED: Thanh nhôm nẹp chìm âm khe giữa các khớp nối 4m, nhiệt độ màu 2700K Warm White.
4. Mép dán: Chồng mí 20mm xả lưỡi trích không lộ khe.`
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: `Bạn là chuyên gia thiết kế nội thất & in ấn decal 3D khổ lớn. Hãy tư vấn cho mảng tường ${wallDims?.length || 20.6}m x ${wallDims?.height || 2.5}m dán tấm decal 4m x 2.5m. Yêu cầu của người dùng: "${prompt}". Phong cách hiện tại: "${currentStyle}". Trả lời ngắn gọn, súc tích bằng tiếng Việt bao gồm:
1. Đánh giá bối cảnh & màu sắc phối hợp.
2. Quy cách in ấn Decal UV & kỹ thuật dán chồng mí 20mm.
3. Giải pháp đèn LED thanh nhôm nẹp trang trí.`
      });

      res.json({ result: response.text });
    } catch (err: any) {
      console.error('Error generating AI prompt:', err);
      res.json({
        result: `GỢI Ý PHỐI CẢNH DECAL 3D KHỔ LỚN (20.6m x 2.5m):
- Tấm in: 5 tấm 4m x 2.5m + 1 tấm 0.6m x 2.5m
- Mép chồng mí: 20mm (dán xả trích)
- Đèn hắt: LED thanh nhôm 12V 2700K Nẹp Vàng Gold`
      });
    }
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
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
