import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import fs from 'fs';
dotenv.config();

// Khởi tạo Gemini Client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

/**
 * Hàm upload video lên máy chủ Gemini và đợi file sẵn sàng (ACTIVE)
 * @param {string} filePath - Đường dẫn tới file video gốc trên máy tính
 * @returns {Promise<object>} Đối tượng thông tin video trả về từ Google GenAI
 */
export async function uploadAndWaitForActive(filePath) {
  if (!fs.existsSync(filePath)) {
     throw new Error(`File không tồn tại: ${filePath}`);
  }

  console.log(`[Upload] Đang bắt đầu tải lên file: ${filePath}`);
  let fileInfo = await ai.files.upload({
    file: filePath,
  });
  console.log(`[Upload] Tải lên hoàn tất. File Name: ${fileInfo.name}. Đang chờ chuyển trạng thái ACTIVE...`);

  // Polling (chờ đợi) trạng thái video
  while (fileInfo.state === 'PROCESSING') {
    process.stdout.write('.');
    await new Promise((resolve) => setTimeout(resolve, 5000));
    fileInfo = await ai.files.get({
      name: fileInfo.name
    });
  }

  if (fileInfo.state === 'FAILED') {
    throw new Error('Upload Video gặp lỗi (FAILED) trên server Google.');
  }

  console.log(`\n[Upload] Trạng thái file: ${fileInfo.state}. Đã sẵn sàng phân tích!`);
  return fileInfo;
}
