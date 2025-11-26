import React, { useState } from 'react';
import JSZip from 'jszip';
import { ProcessedItem, VideoConfig, VideoQuality, VideoFormat } from './types';
import { generateVideoFromImage, generateStaticPreview } from './utils/videoUtils';
import { generateVideoTitle } from './services/geminiService';
import { DEFAULT_DURATION, DEFAULT_FADE_DURATION, DEFAULT_LAYOUT_GAP } from './constants';
import Uploader from './components/Uploader';
import VideoResultCard from './components/VideoResultCard';
import { Images, Music, Play, RefreshCw, Trash2, Video, Wand2, Settings2, BoxSelect, Loader2, FileVideo } from 'lucide-react';

const App: React.FC = () => {
  const [items, setItems] = useState<ProcessedItem[]>([]);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  
  const [config, setConfig] = useState<VideoConfig>({
      quality: '4k',
      format: 'webm',
      duration: DEFAULT_DURATION,
      fadeDuration: DEFAULT_FADE_DURATION,
      layoutGapRatio: DEFAULT_LAYOUT_GAP
  });

  const [processing, setProcessing] = useState(false);
  const [zipping, setZipping] = useState(false);

  // Handle Image Selection
  const handleImagesSelected = async (files: File[]) => {
    // Create items immediately
    const newItems: ProcessedItem[] = files.map(file => ({
      id: Math.random().toString(36).substring(7),
      originalFile: file,
      previewUrl: URL.createObjectURL(file),
      layoutPreviewUrl: null, // Initial layout preview is null
      videoBlob: null,
      videoUrl: null,
      status: 'idle',
      videoTitle: "Loading hook...",
      videoTitleStatus: 'loading',
      caption: null,
      captionStatus: 'idle',
      fontSizeScale: 1.0,
      layoutGapRatio: config.layoutGapRatio, // Inherit current global setting
      formatExtension: undefined
    }));
    
    setItems(prev => [...prev, ...newItems]);

    // Generate Titles in background
    for (const item of newItems) {
        generateVideoTitle(item.originalFile).then(title => {
            const finalTitle = title || "Watch till the end";
            setItems(prev => {
                const currentItems = prev.map(i => {
                    if (i.id === item.id) {
                        return { 
                            ...i, 
                            videoTitle: finalTitle, 
                            videoTitleStatus: 'done' 
                        };
                    }
                    return i;
                });
                
                return currentItems;
            });
        });
    }
  };

  const handleAudioSelected = (files: File[]) => {
    if (files.length > 0) setAudioFile(files[0]);
  };

  const removeItem = (id: string) => {
    setItems(prev => prev.filter(item => item.id !== id));
  };

  const updateTitle = (id: string, title: string) => {
    setItems(prev => prev.map(i => i.id === id ? { ...i, videoTitle: title } : i));
  };

  const updateCaption = (id: string, caption: string) => {
      setItems(prev => prev.map(i => i.id === id ? { ...i, caption } : i));
  };

  const updateCaptionStatus = (id: string, status: ProcessedItem['captionStatus']) => {
      setItems(prev => prev.map(i => i.id === id ? { ...i, captionStatus: status } : i));
  };

  const updateFontSize = (id: string, scale: number) => {
      setItems(prev => prev.map(i => i.id === id ? { ...i, fontSizeScale: scale } : i));
  };

  const updateLayoutGap = (id: string, gap: number) => {
      setItems(prev => prev.map(i => i.id === id ? { ...i, layoutGapRatio: gap } : i));
  };

  const handleGeneratePreview = async (id: string) => {
      const item = items.find(i => i.id === id);
      if (!item) return;

      try {
          const url = await generateStaticPreview(
              item.originalFile,
              config,
              item.videoTitle,
              item.fontSizeScale,
              item.layoutGapRatio
          );
          setItems(prev => prev.map(i => i.id === id ? { ...i, layoutPreviewUrl: url } : i));
      } catch (e) {
          console.error("Preview generation failed", e);
      }
  };

  // Process Logic
  const processItem = async (item: ProcessedItem) => {
    try {
        setItems(prev => prev.map(i => i.id === item.id ? { ...i, status: 'processing' } : i));
        
        const { blob, extension } = await generateVideoFromImage(
            item.originalFile, 
            audioFile, 
            config, 
            item.videoTitle,
            item.fontSizeScale,
            item.layoutGapRatio
        );
        const url = URL.createObjectURL(blob);
        
        setItems(prev => prev.map(i => i.id === item.id ? { 
            ...i, 
            status: 'done',
            videoBlob: blob,
            videoUrl: url,
            formatExtension: extension
        } : i));
    } catch (error) {
        console.error("Error processing item", error);
        setItems(prev => prev.map(i => i.id === item.id ? { ...i, status: 'error' } : i));
    }
  };

  const handleProcessAll = async () => {
    if (items.length === 0) return;
    setProcessing(true);
    for (const item of items) {
        await processItem(item);
    }
    setProcessing(false);
  };

  const handleDownloadZip = async () => {
      const processedItems = items.filter(i => i.videoBlob);
      if (processedItems.length === 0) return;

      setZipping(true);
      const zip = new JSZip();
      
      processedItems.forEach((item, index) => {
          const ext = item.formatExtension || 'webm';
          const filename = `reel_${index + 1}_${item.originalFile.name.split('.')[0]}.${ext}`;
          if (item.videoBlob) {
              zip.file(filename, item.videoBlob);
          }
          // Optionally add text file for caption
          if (item.caption) {
             zip.file(`reel_${index + 1}_caption.txt`, item.caption);
          }
      });

      const content = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(content);
      const a = document.createElement("a");
      a.href = url;
      a.download = "reels_batch.zip";
      a.click();
      URL.revokeObjectURL(url);
      setZipping(false);
  };

  return (
    <div className="min-h-screen bg-black text-slate-200 font-sans selection:bg-blue-500/30">
      
      {/* Top Navigation */}
      <nav className="border-b border-zinc-900 bg-black/50 backdrop-blur-md sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
              <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-900/20">
                    <Video className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h1 className="font-bold text-lg leading-none tracking-tight text-white">ReelsForge</h1>
                    <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-semibold">Bulk Creator</span>
                  </div>
              </div>
              <div className="flex items-center gap-4">
                  <div className="hidden md:flex flex-col items-end">
                      <span className="text-xs font-bold text-zinc-400">Gemini 3 Pro</span>
                      <span className="text-[10px] text-zinc-600">Auto-Hook Generation</span>
                  </div>
              </div>
          </div>
      </nav>

      <main className="max-w-7xl mx-auto p-6 space-y-8">
        
        {/* Control Center */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Left: Uploaders */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-4 h-full">
                <div className="col-span-1 h-48">
                    <Uploader 
                        label="Images" 
                        accept="image/*" 
                        multiple={true} 
                        onFilesSelected={handleImagesSelected}
                        icon={<Images className="w-6 h-6" />}
                        subtext="Batch Upload"
                    />
                </div>
                <div className="col-span-1 h-48">
                    <Uploader 
                        label={audioFile ? "Music Set" : "Add Music"} 
                        accept="audio/*" 
                        onFilesSelected={handleAudioSelected}
                        icon={<Music className={`w-6 h-6 ${audioFile ? 'text-green-400' : ''}`} />}
                        subtext={audioFile ? audioFile.name.slice(0, 15) + "..." : "Background Track"}
                    />
                </div>
            </div>

            {/* Right: Global Settings */}
            <div className="lg:col-span-7 bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 flex flex-col justify-between">
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-6">
                    {/* Quality */}
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-2">
                            <Settings2 className="w-3 h-3" /> Quality
                        </label>
                        <select 
                            value={config.quality}
                            onChange={(e) => setConfig({...config, quality: e.target.value as VideoQuality})}
                            className="w-full bg-black border border-zinc-700 text-sm rounded-lg p-2.5 text-white focus:border-blue-500 outline-none"
                        >
                            <option value="1080p">1080p</option>
                            <option value="4k">4K (Slow)</option>
                        </select>
                    </div>

                    {/* Format */}
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-2">
                            <FileVideo className="w-3 h-3" /> Format
                        </label>
                        <select 
                            value={config.format}
                            onChange={(e) => setConfig({...config, format: e.target.value as VideoFormat})}
                            className="w-full bg-black border border-zinc-700 text-sm rounded-lg p-2.5 text-white focus:border-blue-500 outline-none"
                        >
                            <option value="webm">WebM</option>
                            <option value="mp4">MP4 (Safari/Compat)</option>
                        </select>
                    </div>

                    {/* Duration */}
                    <div className="space-y-2">
                        <div className="flex justify-between">
                            <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Length</label>
                            <span className="text-xs font-mono text-blue-400">{config.duration}s</span>
                        </div>
                        <input 
                            type="range" min="3" max="15" 
                            value={config.duration} 
                            onChange={(e) => setConfig({...config, duration: Number(e.target.value)})} 
                            className="w-full h-1.5 bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                        />
                    </div>

                    {/* Fade */}
                    <div className="space-y-2">
                        <div className="flex justify-between">
                            <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Fade In</label>
                            <span className="text-xs font-mono text-purple-400">{config.fadeDuration}s</span>
                        </div>
                        <input 
                            type="range" min="0" max="5" step="0.5"
                            value={config.fadeDuration} 
                            onChange={(e) => setConfig({...config, fadeDuration: Number(e.target.value)})} 
                            className="w-full h-1.5 bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                        />
                    </div>

                    {/* Global Spacing (Gap) */}
                    <div className="space-y-2">
                        <div className="flex justify-between">
                            <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Def. Spacing</label>
                            <span className="text-xs font-mono text-green-400">{Math.round(config.layoutGapRatio * 100)}%</span>
                        </div>
                         <input 
                            type="range" min="0.15" max="0.40" step="0.01"
                            value={config.layoutGapRatio} 
                            onChange={(e) => setConfig({...config, layoutGapRatio: Number(e.target.value)})} 
                            className="w-full h-1.5 bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-green-500"
                            title="Default spacing for new uploads"
                        />
                    </div>
                </div>

                <div className="flex gap-4">
                    <button
                        onClick={handleProcessAll}
                        disabled={items.length === 0 || processing}
                        className={`flex-1 py-4 rounded-xl font-bold flex items-center justify-center gap-3 transition-all ${
                            items.length === 0 || processing
                            ? 'bg-zinc-800 text-zinc-600 cursor-not-allowed'
                            : 'bg-white text-black hover:bg-zinc-200 shadow-[0_0_20px_rgba(255,255,255,0.1)]'
                        }`}
                    >
                        {processing ? (
                            <>
                                <RefreshCw className="w-5 h-5 animate-spin" />
                                Rendering Batch...
                            </>
                        ) : (
                            <>
                                <Play className="w-5 h-5 fill-black" />
                                Generate {items.length} Videos
                            </>
                        )}
                    </button>

                    {items.some(i => i.status === 'done') && (
                        <button
                            onClick={handleDownloadZip}
                            disabled={zipping}
                            className="px-6 rounded-xl font-bold bg-zinc-800 text-white hover:bg-zinc-700 border border-zinc-700 flex items-center gap-2"
                        >
                            {zipping ? <Loader2 className="w-5 h-5 animate-spin" /> : <BoxSelect className="w-5 h-5" />}
                            ZIP All
                        </button>
                    )}
                </div>
            </div>
        </div>

        {/* Results Grid */}
        {items.length > 0 && (
            <div className="pt-6 border-t border-zinc-900">
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <Video className="w-5 h-5 text-zinc-500" />
                        Workspace
                    </h2>
                    <button onClick={() => setItems([])} className="text-xs text-red-500 hover:text-red-400 flex items-center gap-1">
                        <Trash2 className="w-3 h-3" /> Clear Workspace
                    </button>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pb-20">
                    {items.map(item => (
                        <div key={item.id} className="relative group">
                             <button 
                                onClick={() => removeItem(item.id)}
                                className="absolute -top-3 -right-3 z-30 bg-zinc-800 text-zinc-400 p-1.5 rounded-full hover:bg-red-900 hover:text-white border border-zinc-700 opacity-0 group-hover:opacity-100 transition-all"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <VideoResultCard 
                                item={item} 
                                onUpdateCaption={updateCaption}
                                onUpdateTitle={updateTitle}
                                onSetCaptionStatus={updateCaptionStatus}
                                onUpdateFontSize={updateFontSize}
                                onUpdateLayoutGap={updateLayoutGap}
                                onGeneratePreview={handleGeneratePreview}
                            />
                        </div>
                    ))}
                </div>
            </div>
        )}

        {items.length === 0 && (
            <div className="text-center py-20 border-2 border-dashed border-zinc-900 rounded-3xl bg-zinc-900/20">
                <Wand2 className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
                <h3 className="text-zinc-500 font-medium">Start by adding images above</h3>
            </div>
        )}
      </main>
    </div>
  );
};

export default App;