import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs';

const execFileAsync = promisify(execFile);

// FFmpeg path for Windows - using the installed location
const FFMPEG_PATH = process.env.FFMPEG_PATH || 'C:\\Users\\Admin\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-8.0.1-full_build\\bin\\ffmpeg.exe';

// Fallback to 'ffmpeg' if the path doesn't exist (for Linux/Mac or different installations)
const getFFmpegPath = () => {
    if (fs.existsSync(FFMPEG_PATH)) {
        return FFMPEG_PATH;
    }
    return 'ffmpeg'; // Will use PATH
};

/**
 * Extract audio from a video file using ffmpeg
 * @param {string} videoPath - Path to the source video
 * @param {string} outputDir - Directory to save the extracted audio
 * @returns {Promise<string>} Path to the extracted audio file
 */
export async function extractAudio(videoPath, outputDir) {
    const videoName = path.basename(videoPath, path.extname(videoPath));
    const outputPath = path.join(outputDir, `${videoName}_audio.mp3`);

    // Ensure output directory exists
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    console.log(`[Audio] Đang trích xuất audio từ: ${path.basename(videoPath)}`);

    const ffmpegPath = getFFmpegPath();
    console.log(`[Audio] Using FFmpeg at: ${ffmpegPath}`);

    try {
        await execFileAsync(ffmpegPath, [
            '-i', videoPath,
            '-vn',              // No video
            '-acodec', 'libmp3lame',
            '-ab', '192k',      // Bitrate 192kbps
            '-ar', '44100',     // Sample rate 44.1kHz
            '-y',               // Overwrite if exists
            outputPath
        ]);

        console.log(`[Audio] ✅ Đã trích audio thành công: ${outputPath}`);
        return outputPath;
    } catch (error) {
        // Check if video has no audio stream
        if (error.stderr && error.stderr.includes('does not contain any stream')) {
            console.log(`[Audio] ⚠️ Video không có audio track.`);
            return null;
        }
        console.error(`[Audio] ❌ Lỗi trích audio: ${error.message}`);
        throw error;
    }
}

/**
 * Merge audio into a video file using ffmpeg
 * @param {string} videoPath - Path to the video (no audio)
 * @param {string} audioPath - Path to the audio file
 * @param {string} outputPath - Path for the merged output
 * @returns {Promise<string>} Path to the merged video
 */
export async function mergeAudioVideo(videoPath, audioPath, outputPath) {
    console.log(`[Audio] Đang ghép audio vào video...`);

    const ffmpegPath = getFFmpegPath();
    console.log(`[Audio] Using FFmpeg at: ${ffmpegPath}`);

    try {
        await execFileAsync(ffmpegPath, [
            '-i', videoPath,
            '-i', audioPath,
            '-c:v', 'copy',     // Copy video stream (no re-encode)
            '-c:a', 'aac',      // Encode audio to AAC
            '-shortest',        // Cut to shortest stream
            '-y',               // Overwrite
            outputPath
        ]);

        console.log(`[Audio] ✅ Đã ghép thành công: ${outputPath}`);
        return outputPath;
    } catch (error) {
        console.error(`[Audio] ❌ Lỗi ghép audio: ${error.message}`);
        throw error;
    }
}
