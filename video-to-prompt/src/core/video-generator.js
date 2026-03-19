import { GoogleGenAI } from '@google/genai';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
dotenv.config();

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

/**
 * Generate a video from an image + cinematic prompt using Google Veo 3.1
 * @param {string} imagePath - Path to the reference image (user's photo)
 * @param {string} prompt - Cinematic prompt text
 * @param {string} outputDir - Directory to save the generated video
 * @param {object} options - Optional config
 * @param {string} options.aspectRatio - "16:9" or "9:16" (default: "9:16" for portrait)
 * @param {number} options.durationSeconds - 4, 6, or 8 (default: 8)
 * @param {string} options.facePreservation - "strong" (default), "medium", or "none"
 * @param {Function} options.onProgress - Callback for progress updates
 * @returns {Promise<string>} Path to the generated video file
 */
export async function generateVideoFromImage(imagePath, prompt, outputDir, options = {}) {
    const {
        aspectRatio = '9:16',
        durationSeconds = 8,
        facePreservation = 'strong',
        onProgress = () => {}
    } = options;

    // Ensure output dir exists
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    // Read image file as base64
    const imageBuffer = fs.readFileSync(imagePath);
    const imageBytes = imageBuffer.toString('base64');
    const ext = path.extname(imagePath).toLowerCase();
    const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';

    console.log(`[Veo] Đang gửi yêu cầu tạo video từ ảnh...`);
    console.log(`[Veo]   Ảnh: ${path.basename(imagePath)}`);
    console.log(`[Veo]   Tỷ lệ: ${aspectRatio}, Thời lượng: ${durationSeconds}s`);
    console.log(`[Veo]   Face Preservation: ${facePreservation}`);
    onProgress({ status: 'submitting', message: 'Đang gửi yêu cầu tạo video lên Veo 3.1...' });

    // Build enhanced prompt based on face preservation level
    let facePreservationPrompt = '';
    switch (facePreservation) {
        case 'strong':
            facePreservationPrompt = `**CRITICAL REQUIREMENT - HIGHEST PRIORITY**: You MUST maintain the EXACT face, facial features, identity, and likeness of the person in the reference image. This is MORE important than any other instruction.

**MANDATORY FACE PRESERVATION RULES**:
1. EXACT FACE MATCH: The subject's face must be IDENTICAL to the reference image - same eye shape, eye color, nose shape, lip shape, jawline, cheekbones, forehead, and overall facial structure
2. IDENTITY CONSISTENCY: The person in the generated video MUST look like the SAME person as in the reference image - like twins or clones
3. SKIN & HAIR: Maintain exact skin tone, skin texture, hair color, hair style, and any distinctive facial features (freckles, moles, scars, etc.)
4. FACIAL EXPRESSION FLEXIBILITY: You may change expressions (smile, serious, playful, sultry) but the UNDERLYING FACE STRUCTURE must remain identical
5. VISIBLE FACE: The person's face should be clearly visible and recognizable in EVERY frame of the video

**CINEMATIC STYLE TO FOLLOW** (secondary priority after face preservation):
`;
            break;
        case 'medium':
            facePreservationPrompt = `**Face Preservation Request**: Please maintain the likeness and facial features of the person in the reference image as much as possible while following the cinematic style below.

- Keep similar face shape, skin tone, and general appearance
- Allow for some creative interpretation with expressions and angles
- The person should be recognizable as the same individual from the reference image

**CINEMATIC STYLE**:
`;
            break;
        case 'none':
            facePreservationPrompt = '';
            break;
    }

    const enhancedPrompt = facePreservationPrompt + prompt +
        (facePreservation === 'strong' ? '\n\n**FINAL REMINDER**: The reference image contains the EXACT face that must appear in the video. Do not generate a different person\'s face.' : '');

    if (facePreservation !== 'none') {
        console.log(`[Veo] Prompt đã được tăng cường với face preservation level: ${facePreservation}`);
    }

    // Step 1: Submit video generation request
    let operation = await ai.models.generateVideos({
        model: 'veo-3.1-generate-preview',
        prompt: enhancedPrompt,
        image: {
            imageBytes: imageBytes,
            mimeType: mimeType,
        },
        config: {
            aspectRatio: aspectRatio,
            durationSeconds: durationSeconds,
        }
    });

    // Step 2: Poll until done
    console.log(`[Veo] Đã gửi yêu cầu. Đang chờ Veo 3.1 tạo video...`);
    let pollCount = 0;
    const maxPolls = 60; // Up to 10 minutes (60 * 10s)

    while (!operation.done) {
        pollCount++;
        if (pollCount > maxPolls) {
            throw new Error('Video generation timed out after 10 minutes.');
        }

        const waitMsg = `Đang tạo video... (${pollCount * 10}s)`;
        console.log(`[Veo] ${waitMsg}`);
        onProgress({ status: 'generating', message: waitMsg, elapsed: pollCount * 10 });

        await new Promise(resolve => setTimeout(resolve, 10000)); // Wait 10s
        operation = await ai.operations.getVideosOperation({ operation });
    }

    // Step 3: Download the video
    console.log(`[Veo] ✅ Video đã tạo xong! Đang tải về...`);
    onProgress({ status: 'downloading', message: 'Video đã tạo xong! Đang tải về...' });

    const generatedVideo = operation.response.generatedVideos[0];
    const timestamp = Date.now();
    const videoFilename = `veo_generated_${timestamp}.mp4`;
    const videoPath = path.join(outputDir, videoFilename);

    await ai.files.download({
        file: generatedVideo.video,
        downloadPath: videoPath,
    });

    console.log(`[Veo] ✅ Video đã lưu tại: ${videoPath}`);
    onProgress({ status: 'done', message: 'Hoàn tất!', videoPath });

    return videoPath;
}
