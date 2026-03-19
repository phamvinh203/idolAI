import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs';

const execFileAsync = promisify(execFile);

/**
 * Download audio from a TikTok URL using yt-dlp
 * Supports both video URLs and music/sound URLs
 * @param {string} tiktokUrl - TikTok video or music URL
 * @param {string} outputDir - Directory to save the downloaded audio
 * @returns {Promise<string>} Path to the downloaded audio file
 */
export async function downloadTikTokAudio(tiktokUrl, outputDir) {
    // Ensure output directory exists
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    const outputTemplate = path.join(outputDir, 'tiktok_%(id)s.%(ext)s');

    console.log(`[TikTok] Đang tải audio từ: ${tiktokUrl}`);

    try {
        const { stdout } = await execFileAsync('yt-dlp', [
            '--extract-audio',          // Extract audio only
            '--audio-format', 'mp3',    // Convert to MP3
            '--audio-quality', '0',     // Best quality
            '-o', outputTemplate,       // Output template
            '--no-playlist',            // Single video only
            '--print', 'after_move:filepath',  // Print final filepath
            tiktokUrl
        ], { timeout: 60000 }); // 60s timeout

        const downloadedPath = stdout.trim().split('\n').pop();

        if (downloadedPath && fs.existsSync(downloadedPath)) {
            console.log(`[TikTok] ✅ Đã tải audio thành công: ${downloadedPath}`);
            return downloadedPath;
        }

        // Fallback: find the most recent mp3 in output dir
        const files = fs.readdirSync(outputDir)
            .filter(f => f.startsWith('tiktok_') && f.endsWith('.mp3'))
            .map(f => ({
                name: f,
                path: path.join(outputDir, f),
                time: fs.statSync(path.join(outputDir, f)).mtime.getTime()
            }))
            .sort((a, b) => b.time - a.time);

        if (files.length > 0) {
            console.log(`[TikTok] ✅ Đã tải audio thành công: ${files[0].path}`);
            return files[0].path;
        }

        throw new Error('Không tìm thấy file audio sau khi tải.');
    } catch (error) {
        if (error.message.includes('is not recognized') || error.message.includes('ENOENT')) {
            console.error(`[TikTok] ❌ yt-dlp chưa được cài. Chạy: winget install yt-dlp.yt-dlp`);
        } else {
            console.error(`[TikTok] ❌ Lỗi tải audio: ${error.message}`);
        }
        throw error;
    }
}

/**
 * Download TikTok video with audio (full video)
 * @param {string} tiktokUrl - TikTok video URL
 * @param {string} outputDir - Directory to save
 * @returns {Promise<string>} Path to the downloaded video
 */
export async function downloadTikTokVideo(tiktokUrl, outputDir) {
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    const outputTemplate = path.join(outputDir, 'tiktok_%(id)s.%(ext)s');

    console.log(`[TikTok] Đang tải video từ: ${tiktokUrl}`);

    try {
        const { stdout } = await execFileAsync('yt-dlp', [
            '-f', 'best',
            '-o', outputTemplate,
            '--no-playlist',
            '--print', 'after_move:filepath',
            tiktokUrl
        ], { timeout: 120000 }); // 2 min timeout

        const downloadedPath = stdout.trim().split('\n').pop();

        if (downloadedPath && fs.existsSync(downloadedPath)) {
            console.log(`[TikTok] ✅ Đã tải video thành công: ${downloadedPath}`);
            return downloadedPath;
        }

        throw new Error('Không tìm thấy file video sau khi tải.');
    } catch (error) {
        console.error(`[TikTok] ❌ Lỗi tải video: ${error.message}`);
        throw error;
    }
}
