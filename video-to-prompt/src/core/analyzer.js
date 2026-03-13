import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
dotenv.config();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

// ============================================================
// V4 SCHEMA: Structured JSON Prompt (theo mẫu chuyên nghiệp)
// ============================================================
const responseSchema = {
    type: Type.OBJECT,
    properties: {
        // ===== PHẦN 1: TIMELINE (giữ nguyên để phân tích chi tiết) =====
        timeline_breakdown: {
            type: Type.ARRAY,
            description: "Chia video thành các đoạn 1 giây. Ghi chép CHÍNH XÁC từng bộ phận cơ thể.",
            items: {
                type: Type.OBJECT,
                properties: {
                    time_range: { type: Type.STRING, description: "Ví dụ: '0s-1s', '1s-2s'" },
                    face: { type: Type.STRING, description: "Biểu cảm TỰ NHIÊN: thần thái, cảm xúc, hướng nhìn." },
                    body: { type: Type.STRING, description: "Tư thế thân, vai, hông, đầu." },
                    left_hand: { type: Type.STRING, description: "Vị trí + hành động tay trái." },
                    right_hand: { type: Type.STRING, description: "Vị trí + hành động tay phải." },
                    fingers_detail: { type: Type.STRING, description: "Hình dạng ngón tay nếu nhìn rõ." }
                }
            }
        },

        // ===== PHẦN 2: STRUCTURED PROMPT (JSON chuyên nghiệp) =====
        prompt_details: {
            type: Type.OBJECT,
            description: "Prompt chi tiết theo cấu trúc JSON chuyên nghiệp, bao gồm đầy đủ subject, clothing, environment, lighting, styling, camera, và movement. TẤT CẢ bằng tiếng Anh.",
            properties: {
                subject: {
                    type: Type.OBJECT,
                    description: "Mô tả nhân vật chính trong video.",
                    properties: {
                        type: { type: Type.STRING, description: "Loại nhân vật: 'Young woman', 'Young man', 'Teenager', etc." },
                        appearance: {
                            type: Type.OBJECT,
                            properties: {
                                hair: { type: Type.STRING, description: "Kiểu tóc, màu tóc, độ dài, cách để (buộc/xõa/búi), chi tiết đặc biệt." },
                                skin: { type: Type.STRING, description: "Tông da, chất lượng da nhìn thấy." },
                                face: { type: Type.STRING, description: "Biểu cảm TỔNG THỂ chủ đạo trong video: confident, playful, sultry, cute, etc." },
                                body_type: { type: Type.STRING, description: "Dáng người nhìn thấy: slender, athletic, curvy, etc." }
                            }
                        },
                        pose: {
                            type: Type.OBJECT,
                            description: "Tư thế chủ đạo/đặc trưng nhất của nhân vật trong video.",
                            properties: {
                                stance: { type: Type.STRING, description: "Tư thế đứng/ngồi tổng thể chủ đạo." },
                                hands: { type: Type.STRING, description: "Mô tả vị trí và hành động tay ĐẶC TRƯNG NHẤT trong video." },
                                gaze: { type: Type.STRING, description: "Hướng nhìn chính: direct to camera, looking away, downward, etc." }
                            }
                        }
                    }
                },
                clothing: {
                    type: Type.OBJECT,
                    description: "Chi tiết trang phục.",
                    properties: {
                        outfit: {
                            type: Type.OBJECT,
                            properties: {
                                style: { type: Type.STRING, description: "Phong cách trang phục: minimalist, boho, streetwear, elegant, etc." },
                                fabric: { type: Type.STRING, description: "Chất liệu nhận diện được: satin, cotton, linen, denim, etc." },
                                color: { type: Type.STRING, description: "Màu sắc chính của trang phục." },
                                details: { type: Type.STRING, description: "Chi tiết đặc biệt: ruffles, lace, buttons, straps, etc." }
                            }
                        },
                        accessories: {
                            type: Type.STRING,
                            description: "Phụ kiện: dây chuyền, vòng tay, nhẫn, kính, mũ, khuyên tai, etc. Liệt kê hết."
                        }
                    }
                },
                environment: {
                    type: Type.OBJECT,
                    description: "Bối cảnh quay.",
                    properties: {
                        background: { type: Type.STRING, description: "Mô tả phông nền: tường, phòng, ngoài trời, etc." },
                        details: { type: Type.STRING, description: "Chi tiết phông nền: màu sắc, kết cấu, vật dụng xung quanh." },
                        setting: { type: Type.STRING, description: "Bối cảnh tổng thể: indoor studio, outdoor daylight, urban, etc." }
                    }
                },
                lighting: {
                    type: Type.OBJECT,
                    properties: {
                        type: { type: Type.STRING, description: "Loại ánh sáng: natural daylight, studio flash, ring light, neon, etc." },
                        quality: { type: Type.STRING, description: "Chất lượng: soft diffused, harsh direct, dramatic, even, etc." },
                        direction: { type: Type.STRING, description: "Hướng chiếu: front-lit, side-lit, backlit, rim light, etc." }
                    }
                },
                styling: {
                    type: Type.OBJECT,
                    properties: {
                        aesthetic: { type: Type.STRING, description: "Phong cách thẩm mỹ: minimalist, bohemian, glamorous, Y2K, Korean, etc." },
                        mood: { type: Type.STRING, description: "Tâm trạng/cảm giác tổng thể: energetic, chill, romantic, confident, sultry, playful." }
                    }
                },
                camera_details: {
                    type: Type.OBJECT,
                    properties: {
                        shot_type: { type: Type.STRING, description: "Loại shot: medium shot, close-up, full body, etc." },
                        angle: { type: Type.STRING, description: "Góc quay: eye-level, low angle, high angle, etc." },
                        orientation: { type: Type.STRING, description: "Hướng quay: vertical 9:16, horizontal 16:9, square 1:1." },
                        movement: { type: Type.STRING, description: "Camera cố định hay chuyển động: static, slow pan, tracking, etc." }
                    }
                },
                movement_choreography: {
                    type: Type.OBJECT,
                    description: "PHẦN QUAN TRỌNG NHẤT cho video: mô tả dòng chảy chuyển động.",
                    properties: {
                        overall_flow: { type: Type.STRING, description: "Mô tả tổng quan dòng chảy chuyển động trong video bằng ngôn ngữ TỰ NHIÊN, KHÔNG timestamp. Ví dụ: 'She begins with a still pose, then gracefully transitions into a rhythmic sway...' " },
                        key_gestures: { type: Type.STRING, description: "Liệt kê 3-5 cử chỉ tay/cơ thể ĐẶC TRƯNG NHẤT, phân cách bằng dấu phẩy." },
                        rhythm: { type: Type.STRING, description: "Nhịp điệu chuyển động: slow and graceful, bouncy, sharp and snappy, fluid, etc." },
                        transitions: { type: Type.STRING, description: "Cách chuyển đổi giữa các pose: smooth, abrupt pop, flowing, etc." }
                    }
                }
            }
        },

        // ===== PHẦN 3: CINEMATIC PROMPT TEXT (bản text để paste trực tiếp) =====
        cinematic_prompt: {
            type: Type.STRING,
            description: "MỘT đoạn prompt text tiếng Anh duy nhất (120-150 từ) TỔNG HỢP toàn bộ prompt_details ở trên thành 1 đoạn văn cinematic mạch lạc. KHÔNG dùng timestamp. Bắt đầu bằng bối cảnh + camera + trang phục, sau đó mô tả dòng chảy chuyển động. Đây là bản text sẵn sàng paste vào VEO/Sora."
        }
    },
    required: ["timeline_breakdown", "prompt_details", "cinematic_prompt"]
};

// ============================================================
// V4 SYSTEM PROMPT
// ============================================================
const SYSTEM_INSTRUCTION = `
Bạn là chuyên gia FORENSIC VIDEO ANALYSIS kiêm AI PROMPT ENGINEER hàng đầu. Bạn PHẢI tuân thủ quy trình 3 BƯỚC:

## BƯỚC 1: QUAN SÁT (Watch & Log)
Xem video CHẬM RÃI, tua đi tua lại nhiều lần. Ở mỗi giây, ghi chép riêng biệt:
- **Khuôn mặt**: Thần thái + cảm xúc tự nhiên (KHÔNG liệt kê cơ học)
- **Thân**: tư thế, vai, hông, đầu
- **Tay trái + Tay phải**: vị trí + hành động
- **Ngón tay**: hình dạng nếu nhìn rõ

## BƯỚC 2: KIỂM CHỨNG (Verify)
Xem lại video, đối chiếu bản ghi. Xóa chi tiết bịa, bổ sung chi tiết sót.

## BƯỚC 3: SINH STRUCTURED PROMPT
Dựa trên bản ghi, sinh ra prompt theo CẤU TRÚC JSON CHI TIẾT:

### A. prompt_details (JSON Object):
Phân tích video thành các category chuyên nghiệp:
- **subject**: type, appearance (hair, skin, face expression, body_type), pose (stance, hands, gaze)
- **clothing**: outfit (style, fabric, color, details), accessories  
- **environment**: background, details, setting
- **lighting**: type, quality, direction
- **styling**: aesthetic, mood
- **camera_details**: shot_type, angle, orientation, movement
- **movement_choreography**: overall_flow, key_gestures (3-5 cử chỉ đặc trưng), rhythm, transitions

### B. cinematic_prompt (Text):
TỔNG HỢP tất cả thành 1 đoạn văn 120-150 từ sẵn sàng paste vào VEO/Sora:
- Câu 1: Camera + lighting + background
- Câu 2-3: Subject + clothing + accessories
- Câu 4-6: Movement flow (KHÔNG dùng timestamp, dùng "begins by... then... gradually...")
- PHẢI ghi rõ chuyển đổi: "vertical 9:16 video" hoặc "portrait orientation"

## QUY TẮC:
1. TẤT CẢ prompt_details và cinematic_prompt phải viết bằng TIẾNG ANH.
2. KHÔNG BAO GIỜ BỊA. Chỉ tả những gì THỰC SỰ THẤY.
3. cinematic_prompt TUYỆT ĐỐI KHÔNG dùng timestamp.
4. movement_choreography.overall_flow phải mô tả DÒNG CHẢY CHUYỂN ĐỘNG tự nhiên.
`;

/**
 * Analyze video - V4 Structured JSON Prompt
 */
export async function analyzeVideo(fileInfo) {
    console.log(`[Analyzer] Gửi yêu cầu phân tích video (V4 - Structured JSON Prompt)...`);
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: [
                {
                    fileData: {
                        fileUri: fileInfo.uri,
                        mimeType: fileInfo.mimeType
                    }
                },
                `NHIỆM VỤ: Phân tích video theo quy trình FORENSIC 3 BƯỚC.

BƯỚC 1 - QUAN SÁT: Xem frame-by-frame, chia 1 giây/đoạn, ghi chép face/body/left_hand/right_hand/fingers.
BƯỚC 2 - KIỂM CHỨNG: Xem lại, đối chiếu, sửa sai.
BƯỚC 3 - SINH PROMPT: Tạo prompt_details (JSON structured) và cinematic_prompt (text 120-150 từ sẵn paste vào VEO).

TẤT CẢ prompt phải viết bằng TIẾNG ANH. Trả lời theo JSON.`
            ],
            config: {
                systemInstruction: SYSTEM_INSTRUCTION,
                responseMimeType: "application/json",
                responseSchema: responseSchema,
                temperature: 0.1
            }
        });

        return JSON.parse(response.text);
    } catch (error) {
        console.error("[Analyzer] Lỗi trong quá trình phân tích video: ", error);
        throw error;
    }
}
