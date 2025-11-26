
export interface ProcessedItem {
  id: string;
  originalFile: File;
  previewUrl: string; // Original raw image
  layoutPreviewUrl: string | null; // Generated static frame with text/bg
  videoBlob: Blob | null;
  videoUrl: string | null;
  status: 'idle' | 'processing' | 'done' | 'error';
  
  // The text burned into the video
  videoTitle: string; 
  videoTitleStatus: 'idle' | 'loading' | 'done';
  fontSizeScale: number; // 1.0 is default
  layoutGapRatio: number; // Percentage of height from top where image starts (Individual override)

  // The social media caption (metadata)
  caption: string | null;
  captionStatus: 'idle' | 'loading' | 'done' | 'error';

  // Output format details
  formatExtension?: string;
}

export type VideoQuality = '1080p' | '4k';
export type VideoFormat = 'webm' | 'mp4';

export interface VideoConfig {
  quality: VideoQuality;
  format: VideoFormat;
  duration: number;
  fadeDuration: number;
  layoutGapRatio: number; // Global default
}
