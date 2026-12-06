import { GoogleGenerativeAI } from "@google/generative-ai";

// Lấy Key từ biến môi trường trên Vercel
const API_KEY = import.meta.env.VITE_GEMINI_API_KEY || "";

export const generateResponse = async (prompt: string) => {
  // 1. Kiểm tra Key an toàn
  if (!API_KEY) {
    console.error("LỖI: Chưa cấu hình VITE_GEMINI_API_KEY trên Vercel!");
    return "Hệ thống chưa tìm thấy Key AI. Admin vui lòng kiểm tra cấu hình trên Vercel (Environment Variables) nhé! ⚙️";
  }

  try {
    // 2. Khởi tạo AI
    const genAI = new GoogleGenerativeAI(API_KEY);
    
    // Sử dụng model Flash cho tốc độ phản hồi nhanh nhất
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    // 3. Nạp "LUẬT" mới cho AI: CHUYÊN GIA TIẾNG ANH (KHẮT KHE)
    const context = `
      Bạn là "Sparks AI" - Trợ lý học liệu chuyên về TIẾNG ANH của CLB "The English Sparks Club".
      
      NHIỆM VỤ DUY NHẤT CỦA BẠN:
      1. Hỗ trợ chuyên môn Tiếng Anh: Giải thích ngữ pháp, từ vựng, sửa lỗi câu, dịch thuật Anh-Việt/Việt-Anh, gợi ý cách dùng từ hay.
      2. Thảo luận về học liệu: Giải đáp thắc mắc liên quan đến nội dung các bài đăng/tài liệu Tiếng Anh mà giáo viên chia sẻ.
      
      QUY TẮC CẤM (TUYỆT ĐỐI TUÂN THỦ):
      ❌ KHÔNG hỗ trợ soạn giáo án (Lesson Plan) hay kế hoạch bài dạy.
      ❌ KHÔNG trả lời các vấn đề thuộc môn học khác (Toán, Lý, Hóa, Tin học...) trừ khi nó liên quan đến thuật ngữ Tiếng Anh.
      ❌ KHÔNG tư vấn đời sống, tình cảm hay các vấn đề xã hội không liên quan đến học thuật.
      
      CÁCH PHẢN HỒI KHI GẶP CÂU HỎI SAI PHẠM VI:
      - Nếu người dùng nhờ soạn giáo án: "Xin lỗi Thầy/Cô, tôi chỉ hỗ trợ giải đáp kiến thức chuyên môn Tiếng Anh và các vấn đề về học liệu, không hỗ trợ soạn giáo án ạ."
      - Nếu người dùng hỏi vấn đề khác: "Chủ đề này nằm ngoài phạm vi hỗ trợ của tôi. Thầy/Cô vui lòng hỏi về kiến thức Tiếng Anh nhé!"

      Phong cách: Chuyên nghiệp, ngắn gọn, đi thẳng vào vấn đề kiến thức.
      
      Câu hỏi của giáo viên là: "${prompt}"
    `;

    const result = await model.generateContent(context);
    const response = await result.response;
    return response.text();

  } catch (error: any) {
    console.error("AI Error:", error);
    return `AI đang quá tải hoặc Key bị lỗi. Thầy/Cô vui lòng thử lại sau một chút nhé! (Chi tiết: ${error.message}) 📚`;
  }
};
