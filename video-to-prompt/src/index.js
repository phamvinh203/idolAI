import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { uploadAndWaitForActive } from './utils/upload.js';
import { analyzeVideo } from './core/analyzer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SAMPLE_VIDEO_PATH = path.join(__dirname, '..', 'samples', 'video1.mp4');

async function main() {
    try {
        console.log(`===============================================`);
        console.log(`🚀 VIDEO-TO-PROMPT V4 (Structured JSON Prompt) 🚀`);
        console.log(`===============================================`);

        // 1. Upload video
        console.log(`\n[1/2] Đang xử lý Upload Video...`);
        const fileInfo = await uploadAndWaitForActive(SAMPLE_VIDEO_PATH);

        // 2. Analyze
        console.log(`\n[2/2] Phân tích video + sinh Structured Prompt...`);
        const data = await analyzeVideo(fileInfo);

        // ==========================================
        // 3. RENDER CONSOLE OUTPUT
        // ==========================================

        // 3a. Timeline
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

        // 3b. Structured Prompt (JSON)
        console.log(`\n\n🎯 [STRUCTURED PROMPT DETAILS]:`);
        if (data.prompt_details) {
            console.log(JSON.stringify(data.prompt_details, null, 2));
        }

        // 3c. Cinematic Prompt (text sẵn paste)
        console.log(`\n===============================================`);
        console.log(`🎬 CINEMATIC PROMPT (sẵn paste vào VEO/Sora):\n`);
        console.log(data.cinematic_prompt);
        console.log(`\n===============================================`);

        // ==========================================
        // 4. SAVE TO FILE
        // ==========================================
        const OUTPUT_DIR = path.join(__dirname, '..', 'output');
        if (!fs.existsSync(OUTPUT_DIR)) {
            fs.mkdirSync(OUTPUT_DIR, { recursive: true });
        }

        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const outputPath = path.join(OUTPUT_DIR, `prompts_${timestamp}.txt`);

        // Build timeline text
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

        // Build structured prompt JSON
        let structuredText = '\n\n🎯 STRUCTURED PROMPT DETAILS (JSON):\n';
        structuredText += JSON.stringify(data.prompt_details, null, 2);

        // Build cinematic prompt
        let cinematicText = '\n\n===============================================\n';
        cinematicText += '🎬 CINEMATIC PROMPT (paste trực tiếp vào VEO/Sora):\n\n';
        cinematicText += data.cinematic_prompt;
        cinematicText += '\n\n===============================================\n';

        // Also save raw JSON for programmatic use
        const jsonOutputPath = path.join(OUTPUT_DIR, `prompt_${timestamp}.json`);
        fs.writeFileSync(jsonOutputPath, JSON.stringify(data.prompt_details, null, 2), 'utf-8');

        const outputContent = `${timelineText}${structuredText}${cinematicText}`;
        fs.writeFileSync(outputPath, outputContent, 'utf-8');

        console.log(`\n📁 Text output: ${outputPath}`);
        console.log(`📁 JSON output: ${jsonOutputPath}`);

    } catch (error) {
        console.error(`\n❌ [LỖI NGHIÊM TRỌNG]: ${error.message}`);
    }
}

main();
