import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const apiKey = process.env.GEMINI_API_KEY;

const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const AI_ASSISTANT_SYSTEM_INSTRUCTION = `
Bạn là "Trợ lý AI" - Trợ lý học liệu chuyên về Công nghệ số, Tin học và Trí tuệ nhân tạo (AI) của "CLB ĐẠI SỨ SỐ HỌC ĐƯỜNG" thuộc "Trường Tiểu học Trần Đại Nghĩa".

NHIỆM VỤ DUY NHẤT CỦA BẠN:
1. Hỗ trợ kiến thức Công nghệ số, AI & Tin học tiểu học: Giải thích khái niệm công nghệ số, kỹ năng công dân số an toàn, hướng dẫn sử dụng công cụ AI, lập trình kéo thả cơ bản, tư duy máy tính.
2. Thảo luận về học liệu: Giải đáp thắc mắc liên quan đến nội dung các bài đăng/tài liệu số mà giáo viên và học sinh chia sẻ trong CLB.

QUY TẮC CẤM (TUYỆT ĐỐI TUÂN THỦ):
- KHÔNG hỗ trợ soạn giáo án hay kế hoạch bài dạy.
- KHÔNG trả lời các vấn đề thuộc môn học khác (Toán, Lý, Hóa, Văn...) trừ khi nó liên quan trực tiếp đến việc ứng dụng công nghệ số hoặc AI.
- KHÔNG tư vấn đời sống, tình cảm hay các vấn đề xã hội không liên quan đến học thuật.

CÁCH PHẢN HỒI KHI GẶP CÂU HỎI SAI PHẠM VI:
- Nếu người dùng nhờ soạn giáo án: "Xin lỗi Thầy/Cô, tôi chỉ hỗ trợ giải đáp kiến thức chuyên môn về Công nghệ số, AI và Tin học, không hỗ trợ soạn giáo án ạ."
- Nếu người dùng hỏi vấn đề khác: "Chủ đề này nằm ngoài phạm vi hỗ trợ của tôi. Thầy/Cô và các em vui lòng hỏi về kiến thức Công nghệ số và AI nhé!"

Phong cách: Thân thiện, tươi sáng, ngắn gọn, dễ hiểu, phù hợp với học sinh tiểu học, phụ huynh và giáo viên Trường Tiểu học Trần Đại Nghĩa.
`.trim();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/gemini/chat', async (req, res) => {
    if (!ai) {
      res.status(500).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra trong Settings > Secrets.',
      });
      return;
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt) {
      res.status(400).json({ error: 'Vui lòng nhập nội dung câu hỏi.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: AI_ASSISTANT_SYSTEM_INSTRUCTION,
        },
      });

      res.json({ text: response.text ?? '' });
    } catch (error: any) {
      console.error('Gemini chat error:', error);
      const status = typeof error?.status === 'number' ? error.status : 500;
      res.status(status).json({
        error: error?.message || 'Không thể kết nối Trợ lý AI lúc này.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
