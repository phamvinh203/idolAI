import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import { uploadAndWaitForActive } from './utils/upload.js';
import { analyzeVideo } from './core/analyzer.js';
import { extractAudio, mergeAudioVideo } from './utils/audio-extractor.js';
import { downloadTikTokAudio } from './utils/tiktok-audio.js';
import { generateVideoFromImage } from './core/video-generator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Setup directories
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const OUTPUT_DIR = path.join(__dirname, '..', 'output');
const AUDIO_DIR = path.join(OUTPUT_DIR, 'audio');
const VIDEO_DIR = path.join(OUTPUT_DIR, 'video');

[UPLOADS_DIR, OUTPUT_DIR, AUDIO_DIR, VIDEO_DIR].forEach(dir => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// Setup static folder so frontend can access audio/video files
app.use('/output', express.static(OUTPUT_DIR));
app.use('/uploads', express.static(UPLOADS_DIR));

// Multer storage - supports multiple file fields
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, UPLOADS_DIR);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

// ==========================================
// API ENDPOINT 1: Analyze Video -> Prompt + Audio
// ==========================================
app.post('/api/analyze', upload.single('video'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'Không tìm thấy file video.' });
        }

        const videoPath = req.file.path;
        const tiktokUrl = req.body.tiktokUrl || '';
        
        console.log(`[API] Nhận yêu cầu phân tích video: ${req.file.originalname}`);

        // 1. Upload & Analyze
        console.log(`  -> Đang upload lên Gemini...`);
        const fileInfo = await uploadAndWaitForActive(videoPath);
        
        console.log(`  -> Đang phân tích nội dung video...`);
        const data = await analyzeVideo(fileInfo);

        // 2. Extract Audio
        console.log(`  -> Đang trích xuất Audio...`);
        let audioPath = null;
        try {
            const extracted = await extractAudio(videoPath, AUDIO_DIR);
            if (extracted) {
                audioPath = '/output/audio/' + path.basename(extracted);
            }
        } catch (e) {
            console.error('[API] Lỗi trích audio:', e.message);
        }

        // 3. Download TikTok Audio
        let tiktokAudioPath = null;
        if (tiktokUrl) {
            console.log(`  -> Đang tải nhạc TikTok từ: ${tiktokUrl}`);
            try {
                const downloaded = await downloadTikTokAudio(tiktokUrl, AUDIO_DIR);
                if (downloaded) {
                    tiktokAudioPath = '/output/audio/' + path.basename(downloaded);
                }
            } catch (e) {
                console.error('[API] Lỗi tải TikTok:', e.message);
            }
        }

        console.log(`[API] ✅ Hoàn tất phân tích!`);

        return res.json({
            success: true,
            data: {
                timeline_breakdown: data.timeline_breakdown,
                prompt_details: data.prompt_details,
                cinematic_prompt: data.cinematic_prompt,
                audio: {
                    extracted: audioPath,
                    tiktok: tiktokAudioPath
                }
            }
        });

    } catch (error) {
        console.error(`[API] ❌ Lỗi server: ${error.message}`);
        return res.status(500).json({ error: error.message });
    }
});

// ==========================================
// API ENDPOINT 2: Generate Video from Image + Prompt + Audio
// ==========================================
const uploadFields = upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'audioFile', maxCount: 1 }
]);

app.post('/api/generate-video', uploadFields, async (req, res) => {
    try {
        // Validate inputs
        if (!req.files?.image?.[0]) {
            return res.status(400).json({ error: 'Chưa upload ảnh nhân vật.' });
        }
        if (!req.body.prompt) {
            return res.status(400).json({ error: 'Chưa cung cấp prompt.' });
        }

        const imagePath = req.files.image[0].path;
        const prompt = req.body.prompt;
        const aspectRatio = req.body.aspectRatio || '9:16';
        const duration = parseInt(req.body.duration) || 8;
        const facePreservation = req.body.facePreservation || 'strong';
        
        // Audio source: either uploaded file, or URL to existing audio on server
        let audioAbsPath = null;
        if (req.files?.audioFile?.[0]) {
            audioAbsPath = req.files.audioFile[0].path;
        } else if (req.body.audioUrl) {
            // audioUrl is like "/output/audio/video1_audio.mp3"
            const relPath = req.body.audioUrl.replace(/^\//, '');
            audioAbsPath = path.join(__dirname, '..', relPath);
            if (!fs.existsSync(audioAbsPath)) {
                audioAbsPath = null;
            }
        }

        console.log(`[API] Nhận yêu cầu tạo video:`);
        console.log(`  Ảnh: ${req.files.image[0].originalname}`);
        console.log(`  Prompt: ${prompt.substring(0, 80)}...`);
        console.log(`  AspectRatio: ${aspectRatio}, Duration: ${duration}s`);
        console.log(`  Audio: ${audioAbsPath ? path.basename(audioAbsPath) : 'Không'}`);

        // Step 1: Generate video with Veo 3.1
        console.log(`  -> Đang gọi Veo 3.1 tạo video...`);
        console.log(`  -> Face preservation level: ${facePreservation}`);
        const rawVideoPath = await generateVideoFromImage(imagePath, prompt, VIDEO_DIR, {
            aspectRatio,
            durationSeconds: duration,
            facePreservation,
        });

        let finalVideoPath = rawVideoPath;
        let finalVideoUrl = '/output/video/' + path.basename(rawVideoPath);

        // Step 2: Merge audio if available
        if (audioAbsPath) {
            console.log(`  -> Đang ghép audio vào video...`);
            const mergedName = `final_${Date.now()}.mp4`;
            const mergedPath = path.join(VIDEO_DIR, mergedName);
            try {
                await mergeAudioVideo(rawVideoPath, audioAbsPath, mergedPath);
                finalVideoPath = mergedPath;
                finalVideoUrl = '/output/video/' + mergedName;
                console.log(`  -> ✅ Đã ghép audio thành công!`);
            } catch (e) {
                console.error(`  -> ⚠️ Ghép audio lỗi, trả về video không có nhạc:`, e.message);
            }
        }

        console.log(`[API] ✅ Hoàn tất tạo video!`);

        return res.json({
            success: true,
            data: {
                videoUrl: finalVideoUrl,
                rawVideoUrl: '/output/video/' + path.basename(rawVideoPath),
                hasAudio: !!audioAbsPath,
            }
        });

    } catch (error) {
        console.error(`[API] ❌ Lỗi tạo video: ${error.message}`);
        return res.status(500).json({ error: error.message });
    }
});

// Start Server
app.listen(PORT, () => {
    console.log(`===============================================`);
    console.log(`🚀 VIDEO-TO-PROMPT SERVER V2 ON PORT ${PORT} 🚀`);
    console.log(`===============================================`);
});
