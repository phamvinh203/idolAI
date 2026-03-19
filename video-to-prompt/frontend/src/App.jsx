import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { motion, AnimatePresence } from 'framer-motion';
import { UploadCloud, FileVideo, Music, Image, ChevronRight, Copy, Check, Sparkles, Volume2, Key, Film, Code, RefreshCw, Play, Download } from 'lucide-react';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import axios from 'axios';

const API_BASE_URL = 'http://localhost:3001';

// ==============================
// PHASE 1: Analyze Component
// ==============================
function AnalyzePhase({ onAnalysisDone }) {
  const [videoFile, setVideoFile] = useState(null);
  const [tiktokUrl, setTiktokUrl] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (files) => files?.length > 0 && setVideoFile(files[0]),
    accept: { 'video/mp4': ['.mp4'], 'video/quicktime': ['.mov'] },
    maxFiles: 1,
    disabled: isProcessing,
  });

  const handleProcess = async () => {
    if (!videoFile) return toast.error('Vui lòng chọn video!');
    setIsProcessing(true);
    toast.info('Đang phân tích video... Mất khoảng 1-2 phút.');

    const formData = new FormData();
    formData.append('video', videoFile);
    if (tiktokUrl) formData.append('tiktokUrl', tiktokUrl);

    try {
      const { data } = await axios.post(`${API_BASE_URL}/api/analyze`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 300000,
      });
      if (data.success) {
        onAnalysisDone(data.data);
        toast.success('Phân tích hoàn tất! 🎉');
      }
    } catch (err) {
      toast.error('Lỗi: ' + (err.response?.data?.error || err.message));
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <FileVideo className="w-5 h-5 text-purple-400" /> 1. Upload Video Mẫu
        </h2>
        <div {...getRootProps()} className={`border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer group
          ${isDragActive ? 'border-purple-500 bg-purple-500/10' : 'border-slate-700 hover:border-slate-500'} ${isProcessing ? 'opacity-50 pointer-events-none' : ''}`}>
          <input {...getInputProps()} />
          {videoFile ? (
            <div className="flex flex-col items-center gap-2">
              <div className="w-14 h-14 rounded-full bg-emerald-500/20 flex items-center justify-center"><Check className="w-7 h-7 text-emerald-400" /></div>
              <p className="font-medium text-emerald-400">{videoFile.name}</p>
              <p className="text-xs text-slate-500">{(videoFile.size / (1024*1024)).toFixed(2)} MB</p>
              <button onClick={(e) => { e.stopPropagation(); setVideoFile(null); }} className="text-xs text-slate-400 hover:text-red-400 underline">Đổi file</button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <UploadCloud className="w-10 h-10 text-slate-500 group-hover:text-purple-400 transition-colors" />
              <p className="text-slate-300 font-medium">Kéo thả video vào đây</p>
              <p className="text-xs text-slate-500">MP4, MOV</p>
            </div>
          )}
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <Music className="w-5 h-5 text-pink-400" /> 2. Link nhạc TikTok <span className="text-xs bg-slate-800 px-2 py-1 rounded text-slate-400 font-normal">Tùy chọn</span>
        </h2>
        <input type="text" placeholder="Dán link TikTok video/music..." value={tiktokUrl} onChange={(e) => setTiktokUrl(e.target.value)} disabled={isProcessing}
          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-purple-500 transition-all disabled:opacity-50" />
      </div>

      <button onClick={handleProcess} disabled={!videoFile || isProcessing}
        className={`w-full py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all ${!videoFile ? 'bg-slate-800 text-slate-500 cursor-not-allowed' : isProcessing ? 'bg-indigo-600 cursor-wait' : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:shadow-lg hover:shadow-purple-500/25 hover:-translate-y-0.5'}`}>
        {isProcessing ? (<><RefreshCw className="w-5 h-5 animate-spin" /> Đang phân tích với Gemini...</>) : (<>Phân tích Video <ChevronRight className="w-5 h-5" /></>)}
      </button>
    </div>
  );
}

// ==============================
// PHASE 2: Generate Video Component
// ==============================
function GeneratePhase({ analysisResult }) {
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedVideo, setGeneratedVideo] = useState(null);
  const [aspectRatio, setAspectRatio] = useState('9:16');
  const [duration, setDuration] = useState(8);
  const [facePreservation, setFacePreservation] = useState('strong');

  const { getRootProps, getInputProps } = useDropzone({
    onDrop: (files) => {
      if (files?.length > 0) {
        setImageFile(files[0]);
        setImagePreview(URL.createObjectURL(files[0]));
      }
    },
    accept: { 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/webp': ['.webp'] },
    maxFiles: 1,
    disabled: isGenerating,
  });

  const handleGenerate = async () => {
    if (!imageFile) return toast.error('Vui lòng upload ảnh nhân vật!');
    setIsGenerating(true);
    setGeneratedVideo(null);
    toast.info('Đang tạo video bằng Veo 3.1... Mất khoảng 2-5 phút.');

    const formData = new FormData();
    formData.append('image', imageFile);
    formData.append('prompt', analysisResult.cinematic_prompt);
    formData.append('aspectRatio', aspectRatio);
    formData.append('duration', duration);
    formData.append('facePreservation', facePreservation);

    // Pass audio URL if available
    const audioUrl = analysisResult.audio?.extracted || analysisResult.audio?.tiktok;
    if (audioUrl) {
      formData.append('audioUrl', audioUrl);
    }

    try {
      const { data } = await axios.post(`${API_BASE_URL}/api/generate-video`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 600000, // 10 minutes
      });
      if (data.success) {
        setGeneratedVideo(data.data);
        toast.success('Video đã tạo xong! 🎬');
      }
    } catch (err) {
      toast.error('Lỗi tạo video: ' + (err.response?.data?.error || err.message));
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="glass-panel rounded-2xl p-6">
      <h3 className="font-bold text-white text-lg flex items-center gap-2 mb-6">
        <Play className="w-5 h-5 text-emerald-400" /> Tạo Video AI (Veo 3.1)
      </h3>

      {/* Image upload */}
      <div {...getRootProps()} className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all group mb-4 ${imageFile ? 'border-emerald-500/50' : 'border-slate-700 hover:border-indigo-500'} ${isGenerating ? 'opacity-50 pointer-events-none' : ''}`}>
        <input {...getInputProps()} />
        {imagePreview ? (
          <div className="flex items-center gap-4">
            <img src={imagePreview} alt="Preview" className="w-20 h-20 object-cover rounded-lg border border-slate-600" />
            <div className="text-left">
              <p className="font-medium text-emerald-400">{imageFile.name}</p>
              <p className="text-xs text-slate-500">{(imageFile.size / 1024).toFixed(0)} KB</p>
              <button onClick={(e) => { e.stopPropagation(); setImageFile(null); setImagePreview(null); }} className="text-xs text-slate-400 hover:text-red-400 underline mt-1">Đổi ảnh</button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <Image className="w-10 h-10 text-slate-500 group-hover:text-indigo-400 transition-colors" />
            <p className="text-slate-300 font-medium">Upload ảnh nhân vật của bạn</p>
            <p className="text-xs text-slate-500">PNG, JPG, WebP</p>
          </div>
        )}
      </div>

      {/* Options */}
      <div className="grid grid-cols-2 gap-3 mb-3">
        <div>
          <label className="text-xs text-slate-400 mb-1 block">Tỷ lệ khung hình</label>
          <select value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value)} disabled={isGenerating}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500">
            <option value="9:16">9:16 (Dọc / TikTok)</option>
            <option value="16:9">16:9 (Ngang / YouTube)</option>
          </select>
        </div>
        <div>
          <label className="text-xs text-slate-400 mb-1 block">Thời lượng</label>
          <select value={duration} onChange={(e) => setDuration(Number(e.target.value))} disabled={isGenerating}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500">
            <option value={4}>4 giây</option>
            <option value={6}>6 giây</option>
            <option value={8}>8 giây</option>
          </select>
        </div>
      </div>

      {/* Face Preservation Option */}
      <div className="mb-4">
        <label className="text-xs text-slate-400 mb-2 block flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-purple-400"></span>
          Giữ nguyên khuôn mặt
        </label>
        <div className="grid grid-cols-3 gap-2">
          {[
            { value: 'strong', label: 'Mạnh nhất', desc: 'Ưu tiên cao nhất' },
            { value: 'medium', label: 'Trung bình', desc: 'Khớp tương đối' },
            { value: 'none', label: 'Tắt', desc: 'Chỉ theo phong cách' }
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFacePreservation(opt.value)}
              disabled={isGenerating}
              className={`py-2 px-2 rounded-lg text-xs transition-all ${
                facePreservation === opt.value
                  ? 'bg-purple-600 text-white font-medium'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
              } ${isGenerating ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <div className="font-medium">{opt.label}</div>
              <div className={`text-[10px] ${facePreservation === opt.value ? 'text-purple-200' : 'text-slate-500'}`}>{opt.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Audio info */}
      {(analysisResult.audio?.extracted || analysisResult.audio?.tiktok) && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3 mb-4 flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <p className="text-xs text-emerald-300">Audio sẽ được tự động ghép vào video sau khi Veo tạo xong.</p>
        </div>
      )}

      {/* Generate button */}
      <button onClick={handleGenerate} disabled={!imageFile || isGenerating}
        className={`w-full py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-all ${!imageFile ? 'bg-slate-800 text-slate-500 cursor-not-allowed' : isGenerating ? 'bg-emerald-700 cursor-wait' : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:shadow-lg hover:shadow-emerald-500/25 hover:-translate-y-0.5'}`}>
        {isGenerating ? (<><RefreshCw className="w-5 h-5 animate-spin" /> Veo 3.1 đang tạo video... (2-5 phút)</>) : (<><Sparkles className="w-5 h-5" /> Tạo Video với Veo 3.1</>)}
      </button>

      {/* Generated Video Result */}
      <AnimatePresence>
        {generatedVideo && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-6">
            <div className="bg-slate-900 rounded-xl overflow-hidden border border-slate-700">
              <video controls autoPlay className="w-full" src={`${API_BASE_URL}${generatedVideo.videoUrl}`} />
            </div>
            <div className="flex gap-2 mt-3">
              <a href={`${API_BASE_URL}${generatedVideo.videoUrl}`} download className="flex-1 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-center text-sm font-medium flex items-center justify-center gap-2 transition-colors">
                <Download className="w-4 h-4" /> Tải Video {generatedVideo.hasAudio ? '(có nhạc)' : '(không nhạc)'}
              </a>
              {generatedVideo.rawVideoUrl !== generatedVideo.videoUrl && (
                <a href={`${API_BASE_URL}${generatedVideo.rawVideoUrl}`} download className="py-2.5 px-4 rounded-lg bg-slate-700 hover:bg-slate-600 text-center text-sm font-medium transition-colors">
                  Video gốc
                </a>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ==============================
// MAIN APP
// ==============================
function App() {
  const [analysisResult, setAnalysisResult] = useState(null);
  const [copiedStates, setCopiedStates] = useState({});

  const copyToClipboard = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedStates({ ...copiedStates, [id]: true });
    toast.success('Đã copy!');
    setTimeout(() => setCopiedStates(prev => ({ ...prev, [id]: false })), 2000);
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-200 p-4 md:p-8 font-sans selection:bg-purple-500/30">
      <ToastContainer theme="dark" position="bottom-right" />

      {/* Header */}
      <header className="max-w-7xl mx-auto mb-10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-purple-500/20">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">Video-to-Prompt AI</h1>
            <p className="text-slate-400 text-sm">Phân tích + Tạo video • Veo 3.1 + Gemini</p>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">

        {/* LEFT: Input */}
        <div className="lg:col-span-5 space-y-6">
          <AnalyzePhase onAnalysisDone={setAnalysisResult} />

          {/* Phase 2: Generate Video (only shows after analysis) */}
          <AnimatePresence>
            {analysisResult && (
              <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
                <GeneratePhase analysisResult={analysisResult} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* RIGHT: Output */}
        <div className="lg:col-span-7">
          <AnimatePresence mode="popLayout">
            {!analysisResult && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="h-full min-h-[400px] border-2 border-dashed border-slate-800 rounded-2xl flex flex-col items-center justify-center text-slate-500 p-8 text-center">
                <Sparkles className="w-12 h-12 mb-4 opacity-20" />
                <p className="font-medium text-lg">Kết quả sẽ hiện tại đây</p>
                <p className="text-sm mt-2 max-w-sm">Upload video mẫu → Nhận Cinematic Prompt → Upload ảnh của bạn → Tạo video bằng AI Veo 3.1</p>
              </motion.div>
            )}

            {analysisResult && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">

                {/* Cinematic Prompt */}
                <div className="glass-panel rounded-2xl overflow-hidden shadow-xl shadow-purple-900/10">
                  <div className="bg-slate-800/80 px-6 py-4 flex items-center justify-between border-b border-slate-700">
                    <h3 className="font-semibold text-white flex items-center gap-2"><Film className="w-5 h-5 text-purple-400" /> Cinematic Prompt</h3>
                    <button onClick={() => copyToClipboard(analysisResult.cinematic_prompt, 'cine')}
                      className="flex items-center gap-2 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm transition-colors">
                      {copiedStates['cine'] ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />} {copiedStates['cine'] ? 'Đã copy' : 'Copy'}
                    </button>
                  </div>
                  <div className="p-6">
                    <p className="text-base leading-relaxed text-slate-300">{analysisResult.cinematic_prompt}</p>
                    <div className="mt-3 flex gap-2">
                      <span className="text-xs px-2 py-1 bg-purple-500/20 text-purple-400 rounded">Veo Ready</span>
                      <span className="text-xs px-2 py-1 bg-blue-500/20 text-blue-400 rounded">Sora Ready</span>
                    </div>
                  </div>
                </div>

                {/* Structured JSON */}
                <div className="glass-panel rounded-2xl overflow-hidden">
                  <div className="bg-slate-800/80 px-6 py-4 flex items-center justify-between border-b border-slate-700">
                    <h3 className="font-semibold text-white flex items-center gap-2"><Code className="w-5 h-5 text-indigo-400" /> Structured JSON</h3>
                    <button onClick={() => copyToClipboard(JSON.stringify(analysisResult.prompt_details, null, 2), 'json')}
                      className="flex items-center gap-2 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm transition-colors">
                      {copiedStates['json'] ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />} {copiedStates['json'] ? 'Đã copy' : 'Copy JSON'}
                    </button>
                  </div>
                  <pre className="p-6 overflow-x-auto text-sm text-slate-300 font-mono bg-[#0d1117] max-h-[400px]">
                    <code>{JSON.stringify(analysisResult.prompt_details, null, 2)}</code>
                  </pre>
                </div>

                {/* Audio */}
                <div className="glass-panel rounded-2xl p-6">
                  <h3 className="font-semibold text-white flex items-center gap-2 mb-4"><Volume2 className="w-5 h-5 text-emerald-400" /> Audio</h3>
                  {analysisResult.audio?.extracted && (
                    <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700 mb-3">
                      <p className="text-sm text-slate-400 mb-2">Từ video gốc:</p>
                      <audio controls className="w-full h-10"><source src={`${API_BASE_URL}${analysisResult.audio.extracted}`} type="audio/mpeg" /></audio>
                    </div>
                  )}
                  {analysisResult.audio?.tiktok && (
                    <div className="bg-slate-800/50 rounded-xl p-4 border border-slate-700">
                      <p className="text-sm text-slate-400 mb-2">Từ TikTok:</p>
                      <audio controls className="w-full h-10"><source src={`${API_BASE_URL}${analysisResult.audio.tiktok}`} type="audio/mpeg" /></audio>
                    </div>
                  )}
                  {!analysisResult.audio?.extracted && !analysisResult.audio?.tiktok && (
                    <p className="text-sm text-slate-500 italic">Không có audio.</p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

export default App;
