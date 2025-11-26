import React, { useState } from 'react';
import { ProcessedItem } from '../types';
import { generateCaptionForImage } from '../services/geminiService';
import { Loader2, Download, Sparkles, Eye } from 'lucide-react';

interface Props {
  item: ProcessedItem;
  onUpdateCaption: (id: string, caption: string) => void;
  onUpdateTitle: (id: string, title: string) => void;
  onSetCaptionStatus: (id: string, status: ProcessedItem['captionStatus']) => void;
  onUpdateFontSize: (id: string, scale: number) => void;
  onUpdateLayoutGap: (id: string, gap: number) => void;
  onGeneratePreview: (id: string) => void;
}

const VideoResultCard: React.FC<Props> = ({ 
    item, 
    onUpdateCaption, 
    onUpdateTitle, 
    onSetCaptionStatus,
    onUpdateFontSize,
    onUpdateLayoutGap,
    onGeneratePreview
}) => {
  const [copied, setCopied] = useState(false);

  const handleGenerateCaption = async () => {
    // Only used for UI feedback, service handles internal access
    if (!process.env.API_KEY) {
      alert("API Key not found in environment.");
      return;
    }

    onSetCaptionStatus(item.id, 'loading');
    try {
      const caption = await generateCaptionForImage(item.originalFile);
      onUpdateCaption(item.id, caption);
      onSetCaptionStatus(item.id, 'done');
    } catch (e) {
      onSetCaptionStatus(item.id, 'error');
    }
  };

  const copyToClipboard = () => {
    if (item.caption) {
      navigator.clipboard.writeText(item.caption);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="bg-zinc-900 rounded-xl overflow-hidden border border-zinc-800 flex flex-col shadow-xl">
      {/* Edit Title Section (The Hook) */}
      <div className="p-3 bg-black border-b border-zinc-800 space-y-2">
        <div>
            <label className="text-[10px] uppercase font-bold text-zinc-500 mb-1 block">Video Hook</label>
            <input 
                value={item.videoTitle}
                onChange={(e) => onUpdateTitle(item.id, e.target.value)}
                placeholder="Enter title here..."
                className="w-full bg-zinc-900 text-white text-sm border border-zinc-700 rounded px-2 py-1 focus:border-blue-500 outline-none font-bold"
            />
        </div>
        
        <div className="flex gap-2">
             <div className="flex-1 space-y-2">
                 {/* Text Size Slider */}
                 <div>
                    <label className="text-[10px] uppercase font-bold text-zinc-500 mb-0.5 flex justify-between">
                        Size
                        <span className="text-blue-400 text-[10px]">{Math.round(item.fontSizeScale * 100)}%</span>
                    </label>
                    <input 
                        type="range"
                        min="0.75"
                        max="1.5"
                        step="0.05"
                        value={item.fontSizeScale}
                        onChange={(e) => onUpdateFontSize(item.id, Number(e.target.value))}
                        className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-blue-500 block"
                    />
                 </div>

                 {/* Spacing Slider */}
                 <div>
                    <label className="text-[10px] uppercase font-bold text-zinc-500 mb-0.5 flex justify-between">
                        Spacing
                        <span className="text-green-400 text-[10px]">{Math.round(item.layoutGapRatio * 100)}%</span>
                    </label>
                    <input 
                        type="range"
                        min="0.15"
                        max="0.5"
                        step="0.01"
                        value={item.layoutGapRatio}
                        onChange={(e) => onUpdateLayoutGap(item.id, Number(e.target.value))}
                        className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-green-500 block"
                    />
                 </div>
             </div>
             
             <button 
                onClick={() => onGeneratePreview(item.id)}
                className="self-end p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition-colors"
                title="Update Preview"
             >
                <Eye className="w-5 h-5" />
             </button>
        </div>
      </div>

      <div className="relative aspect-[9/16] bg-black group border-b border-zinc-800">
        {item.status === 'processing' && (
           <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-20 backdrop-blur-sm">
             <div className="text-center">
                <Loader2 className="w-8 h-8 text-blue-500 animate-spin mx-auto mb-2" />
                <span className="text-xs font-medium text-blue-200">Rendering...</span>
             </div>
           </div>
        )}
        
        {item.videoUrl ? (
          <video 
            src={item.videoUrl} 
            className="w-full h-full object-contain"
            controls
            playsInline
            loop
          />
        ) : (
          <div className="relative w-full h-full bg-black flex items-center justify-center">
             {item.layoutPreviewUrl ? (
                 <img 
                    src={item.layoutPreviewUrl}
                    alt="Layout Preview"
                    className="w-full h-full object-contain"
                 />
             ) : (
                 // Fallback Initial State (Raw Image + HTML Mockup if no preview generated yet)
                 <div className="absolute inset-0 flex flex-col items-center pt-8 px-4 bg-black">
                    <p className="text-white font-bold text-center leading-tight text-sm opacity-50 mb-8 pointer-events-none">
                        (Click eye to preview layout)
                    </p>
                    <img 
                        src={item.previewUrl} 
                        alt="Preview" 
                        className="w-[85%] object-contain opacity-50 grayscale"
                    />
                 </div>
             )}
          </div>
        )}
      </div>

      <div className="p-3 flex-1 flex flex-col gap-3 bg-zinc-900">
        <div className="flex justify-between items-center">
            <span className={`text-[10px] px-2 py-0.5 rounded-full border ${item.status === 'done' ? 'border-green-500/30 text-green-400' : 'border-zinc-700 text-zinc-500'}`}>
                {item.status === 'done' ? 'READY' : 'PENDING'}
            </span>
            {item.videoUrl && (
                <a 
                    href={item.videoUrl} 
                    download={`reel-${item.originalFile.name.split('.')[0]}.${item.formatExtension || 'webm'}`}
                    className="text-blue-400 hover:text-blue-300 transition-colors"
                >
                    <Download className="w-4 h-4" />
                </a>
            )}
        </div>

        {/* AI Caption Section */}
        <div className="mt-auto">
            {item.caption ? (
                <div className="space-y-2">
                    <p className="text-[10px] text-zinc-400 bg-black p-2 rounded border border-zinc-800 max-h-16 overflow-y-auto">
                        {item.caption}
                    </p>
                    <button 
                        onClick={copyToClipboard}
                        className="w-full flex items-center justify-center gap-2 py-1.5 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 rounded transition-colors text-zinc-300"
                    >
                        {copied ? "Copied!" : "Copy Caption"}
                    </button>
                </div>
            ) : (
                <button
                    onClick={handleGenerateCaption}
                    disabled={item.captionStatus === 'loading'}
                    className="w-full flex items-center justify-center gap-2 py-2 text-xs font-bold text-zinc-400 hover:text-white border border-dashed border-zinc-700 hover:border-zinc-500 rounded transition-all"
                >
                    {item.captionStatus === 'loading' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                    Generate Post Caption
                </button>
            )}
        </div>
      </div>
    </div>
  );
};

export default VideoResultCard;