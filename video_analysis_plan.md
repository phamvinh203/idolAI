# Kế Hoạch Phân Tích Video & Tạo Prompt (Gemini API)

Tài liệu này trình bày cấu trúc Payload của Gemini Veo 3.1 API (dựa trên tài liệu bạn cung cấp) và quy trình từng bước để phân tích một video ngắn, lấy thông tin âm nhạc, và tạo ra 2 prompt mô tả hoạt động.

## 1. Cấu trúc Payload Tạo Video (Veo 3.1)
Dựa trên tài liệu Google AI for Developers, đây là payload chuẩn để tạo video:

### JavaScript SDK
```javascript
import { GoogleGenAI } from "@google/genai";
const ai = new GoogleGenAI({});

let operation = await ai.models.generateVideos({
  model: "veo-3.1-generate-preview",
  prompt: "Câu lệnh mô tả video muốn tạo ở đây...",
  config: {
    resolution: "4k",      // Tùy chọn: "4k" hoặc "1080p"...
    aspectRatio: "9:16",   // Tùy chọn: "9:16", "16:9"...
  },
});
```

### REST API
```json
POST https://generativelanguage.googleapis.com/v1beta/models/veo-3.1-generate-preview:predictLongRunning

{
  "instances": [
    {
      "prompt": "Câu lệnh mô tả video muốn tạo ở đây..."
    }
  ],
  "parameters": {
    "resolution": "4k"
  }
}
```

---

## 2. Kế Hoạch Pipeline Phân Tích Video Ngắn
Để đáp ứng yêu cầu: **"Đưa 1 video ngắn vào -> Phân tích lấy nhạc -> Tạo 2 prompt về hoạt động"**, chúng ta sẽ thiết kế một pipeline sử dụng kết hợp bộ đôi **Gemini 1.5 Pro** (để phân tích) và **Veo 3.1** (nếu muốn tạo lại video từ prompt).

### Bước 1: Tiền xử lý và Tải Video (Upload Video)
- Sử dụng **File API** của Gemini để upload file video gốc (.mp4, .mov...).
- **Lưu ý quan trọng:** Cần thiết lập vòng lặp chờ (polling) để đảm bảo trạng thái file chuyển sang `ACTIVE` trước khi đưa vào mô hình phân tích.

### Bước 2: Phân Tích Video bằng Gemini 1.5 Pro
- **Mô hình:** `gemini-1.5-pro` (Vì mô hình này hỗ trợ video understanding xuất sắc cả hình ảnh lẫn âm thanh).
- **Prompt hệ thống đề xuất đưa vào Gemini:**
  > "Hãy phân tích video được đính kèm và thực hiện 2 yêu cầu sau:
  > 1. Trích xuất và mô tả chi tiết phần âm thanh gốc/âm nhạc đang phát trong video (thể loại, nhịp điệu, nhạc cụ, cảm xúc).
  > 2. Phân tích các hoạt động/sự kiện chính xảy ra trong hình ảnh. Từ đó, hãy viết ra đúng 2 prompt (câu lệnh bằng tiếng Anh) mô tả lại 2 cảnh quay/hoạt động nổi bật nhất. Mỗi prompt phải được viết chi tiết, tối ưu cho mô hình tạo video (VD: góc máy, ánh sáng, hành động cụ thể)."

### Bước 3: Trích xuất Dữ Liệu Đầu Ra (Parsing)
Sau khi Gemini 1.5 Pro trả kết quả, ta sẽ tách dữ liệu thành 2 phần:
- **Ngữ cảnh Âm thanh:** Dùng để lưu trữ hoặc làm từ khóa đồng bộ nhạc sau này.
- **Danh sách 2 Prompts:** Lưu lại dưới dạng mảng (Array). VD:
  1. `Prompt 1: "A medium shot of a person running happily through a dense forest, golden hour lighting, dynamic motion..."`
  2. `Prompt 2: "Close up of hands preparing coffee, steam rising, warm cinematic interior lighting..."`

### Bước 4: Tự Động Hóa Chuyển Tiếp Sang Veo 3.1 (Tùy chọn)
- Nếu người dùng muốn tự động mô phỏng lại 2 hoạt động trên, ta lấy 2 prompt từ [Bước 3] rồi nạp trực tiếp vào **Payload của Veo 3.1 API** (như đã định nghĩa ở phần 1).
- Có thể thêm tham số `aspectRatio` tùy chỉnh để render video đầu ra phù hợp định dạng gốc.

---
**Tóm tắt luồng công việc (Flow):**
`User Video` -> `File API` -> `Gemini 1.5 Pro (Extract Audio + 2 Prompts)` -> `Veo 3.1 Generate Payload`
