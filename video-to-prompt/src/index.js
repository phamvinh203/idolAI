import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { uploadAndWaitForActive } from './utils/upload.js';
import { analyzeVideo } from './core/analyzer.js';
import { extractAudio } from './utils/audio-extractor.js';
import { downloadTikTokAudio } from './utils/tiktok-audio.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SAMPLE_VIDEO_PATH = path.join(__dirname, '..', 'samples', 'video1.mp4');
const OUTPUT_DIR = path.join(__dirname, '..', 'output');
const AUDIO_DIR = path.join(OUTPUT_DIR, 'audio');

// =============================================
// CONFIG: Set TikTok music URL here (optional)
// =============================================
const TIKTOK_MUSIC_URL = process.env.TIKTOK_MUSIC_URL || '';

async function main() {
    try {
        console.log(`===============================================`);
        console.log(`🚀 VIDEO-TO-PROMPT V4 (Structured + Audio) 🚀`);
        console.log(`===============================================`);

        // Ensure output dirs exist
        if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
        if (!fs.existsSync(AUDIO_DIR)) fs.mkdirSync(AUDIO_DIR, { recursive: true });

        // ====== STEP 1: Upload & Analyze Video ======
        console.log(`\n[1/3] Đang xử lý Upload Video...`);
        const fileInfo = await uploadAndWaitForActive(SAMPLE_VIDEO_PATH);

        console.log(`\n[2/3] Phân tích video + sinh Structured Prompt...`);
        const data = await analyzeVideo(fileInfo);

        // ====== STEP 2: Extract Audio from Original Video ======
        console.log(`\n[3/3] Trích xuất audio từ video gốc...`);
        let audioPath = null;
        try {
            audioPath = await extractAudio(SAMPLE_VIDEO_PATH, AUDIO_DIR);
        } catch (err) {
            console.log(`[Audio] ⚠️ Không thể trích audio: ${err.message}`);
        }

        // ====== STEP 2b: Download TikTok Audio (if URL provided) ======
        let tiktokAudioPath = null;
        if (TIKTOK_MUSIC_URL) {
            console.log(`\n🎵 Đang tải nhạc từ TikTok...`);
            try {
                tiktokAudioPath = await downloadTikTokAudio(TIKTOK_MUSIC_URL, AUDIO_DIR);
            } catch (err) {
                console.log(`[TikTok] ⚠️ Không thể tải nhạc: ${err.message}`);
            }
        }

        // ====== STEP 3: Render Console Output ======
        console.log(`\n\n⏱️  [TIMELINE - BÓC BĂNG TỪNG GIÂY]:`);
        if (data.timeline_breakdown) {
            data.timeline_breakdown.forEach(s => {
                console.log(`\n  📍 [${s.time_range}]`);
                console.log(`     Mặt:       ${s.face}`);
                console.log(`     Thân:       ${s.body}`);
                console.log(`     Tay trái:   ${s.left_hand}`);
                console.log(`     Tay phải:   ${s.right_hand}`);
                console.log(`     Ngón tay:   ${s.fingers_detail}`);
            });
        }

        console.log(`\n\n🎯 [STRUCTURED PROMPT DETAILS]:`);
        if (data.prompt_details) {
            console.log(JSON.stringify(data.prompt_details, null, 2));
        }

        console.log(`\n===============================================`);
        console.log(`🎬 CINEMATIC PROMPT (sẵn paste vào VEO/Sora):\n`);
        console.log(data.cinematic_prompt);
        console.log(`\n===============================================`);

        // ====== STEP 4: Save Files ======
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');

        // Save .txt
        const txtPath = path.join(OUTPUT_DIR, `prompts_${timestamp}.txt`);
        let timelineText = '⏱️ TIMELINE BREAKDOWN:\n';
        if (data.timeline_breakdown) {
            data.timeline_breakdown.forEach(s => {
                timelineText += `\n[${s.time_range}]\n`;
                timelineText += `  Mặt:     ${s.face}\n`;
                timelineText += `  Thân:     ${s.body}\n`;
                timelineText += `  Tay trái: ${s.left_hand}\n`;
                timelineText += `  Tay phải: ${s.right_hand}\n`;
                timelineText += `  Ngón tay: ${s.fingers_detail}\n`;
            });
        }

        let promptSection = '\n\n🎯 STRUCTURED PROMPT DETAILS (JSON):\n';
        promptSection += JSON.stringify(data.prompt_details, null, 2);
        promptSection += '\n\n===============================================\n';
        promptSection += '🎬 CINEMATIC PROMPT:\n\n';
        promptSection += data.cinematic_prompt;
        promptSection += '\n\n===============================================\n';

        // Audio info section
        let audioSection = '\n🎵 AUDIO FILES:\n';
        if (audioPath) audioSection += `  Audio từ video gốc: ${audioPath}\n`;
        if (tiktokAudioPath) audioSection += `  Audio từ TikTok: ${tiktokAudioPath}\n`;
        if (!audioPath && !tiktokAudioPath) audioSection += '  Không có audio.\n';

        fs.writeFileSync(txtPath, `${timelineText}${promptSection}${audioSection}`, 'utf-8');

        // Save .json
        const jsonPath = path.join(OUTPUT_DIR, `prompt_${timestamp}.json`);
        const jsonOutput = {
            ...data.prompt_details,
            cinematic_prompt: data.cinematic_prompt,
            audio: {
                extracted_from_video: audioPath || null,
                downloaded_from_tiktok: tiktokAudioPath || null
            }
        };
        fs.writeFileSync(jsonPath, JSON.stringify(jsonOutput, null, 2), 'utf-8');

        console.log(`\n📁 Text output:  ${txtPath}`);
        console.log(`📁 JSON output:  ${jsonPath}`);
        if (audioPath) console.log(`🎵 Audio (gốc):  ${audioPath}`);
        if (tiktokAudioPath) console.log(`🎵 Audio (TT):   ${tiktokAudioPath}`);

        console.log(`\n💡 Tip: Để ghép audio vào video AI, chạy:`);
        console.log(`   ffmpeg -i video_ai.mp4 -i "${audioPath || tiktokAudioPath || 'audio.mp3'}" -c:v copy -c:a aac -shortest output_final.mp4`);

    } catch (error) {
        console.error(`\n❌ [LỖI NGHIÊM TRỌNG]: ${error.message}`);
    }
}

main();
