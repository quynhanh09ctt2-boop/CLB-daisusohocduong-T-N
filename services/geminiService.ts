export const generateResponse = async (prompt: string): Promise<string> => {
  try {
    const response = await fetch('/api/gemini/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || `HTTP ${response.status}`);
    }

    return data?.text || 'Trợ lý AI chưa có phản hồi cho câu hỏi này.';
  } catch (error: any) {
    console.error('AI Error:', error);
    return `AI đang bận hoặc chưa thể kết nối. Thầy/Cô và các em vui lòng thử lại sau nhé! (${error?.message || 'Lỗi kết nối'})`;
  }
};
