
import { RESOLUTIONS, TITLE_FONT_SIZE_RATIO, TITLE_MARGIN_TOP_RATIO } from "../constants";
import { VideoConfig, VideoFormat } from "../types";

/**
 * Wraps text onto the canvas context.
 */
const drawText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) => {
  const words = text.split(' ');
  let line = '';
  let currentY = y;

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    const testWidth = metrics.width;
    
    if (testWidth > maxWidth && n > 0) {
      ctx.fillText(line, x, currentY);
      line = words[n] + ' ';
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line, x, currentY);
};

/**
 * Shared drawing logic for both Video and Static Preview
 */
const drawFrame = (
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    width: number,
    height: number,
    text: string,
    fontSizeScale: number,
    layoutGapRatio: number,
    opacity: number = 1
) => {
    // 1. Draw Background (Solid Black)
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, width, height);

    // 2. Configure Font
    const baseFontSize = width * TITLE_FONT_SIZE_RATIO;
    const finalFontSize = baseFontSize * fontSizeScale;
    
    ctx.font = `600 ${finalFontSize}px Inter, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#FFFFFF";

    const lineHeight = finalFontSize * 1.25; 
    const titleY = height * TITLE_MARGIN_TOP_RATIO;
    const maxTextWidth = width * 0.85; // Increased width slightly since we are using lowercase/casual style

    // 3. Draw Text
    drawText(ctx, text, width / 2, titleY, maxTextWidth, lineHeight);

    // 4. Draw Image
    // Layout Calculation:
    // Text starts at 15%.
    // We use layoutGapRatio to decide where image starts.
    const availableYStart = height * layoutGapRatio; 
    const availableHeight = height * (1 - layoutGapRatio - 0.05); // Use rest of screen minus bottom margin

    const scaleFit = Math.min(
        width / img.width, // 100% width allowed (removed the 0.9 factor)
        availableHeight / img.height
    );
    
    const drawW = img.width * scaleFit;
    const drawH = img.height * scaleFit;
    const drawX = (width - drawW) / 2;
    const drawY = availableYStart + (availableHeight - drawH) / 2;

    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();
}

/**
 * Generates a single static image (blob) for previewing layout.
 */
export const generateStaticPreview = async (
    imageFile: File,
    config: VideoConfig,
    titleText: string,
    fontSizeScale: number,
    layoutGapRatio: number
): Promise<string> => {
    return new Promise((resolve, reject) => {
        const { width, height } = RESOLUTIONS[config.quality];
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");

        if (!ctx) {
            reject(new Error("No context"));
            return;
        }

        const img = new Image();
        const url = URL.createObjectURL(imageFile);

        img.onload = () => {
            // Static preview usually fully opaque to see layout clearly
            drawFrame(ctx, img, width, height, titleText, fontSizeScale, layoutGapRatio, 1.0);
            
            const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
            URL.revokeObjectURL(url);
            resolve(dataUrl);
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error("Failed to load image"));
        };
        img.src = url;
    });
};

const getSupportedMimeType = (preferredFormat: VideoFormat): string => {
    if (preferredFormat === 'mp4') {
        // Priority 1: H.264 Video + AAC Audio
        // This is the specific combo needed for Windows/Mac compatibility.
        // Browsers like Safari support this. Chrome often does not support AAC encoding.
        const aacCombo = 'video/mp4;codecs="avc1.42E01E, mp4a.40.2"';
        if (MediaRecorder.isTypeSupported(aacCombo)) {
            console.log("Using High-Compat MP4 (H.264+AAC)");
            return aacCombo;
        }

        // Priority 2: Generic MP4 with H.264
        // Chrome likely falls back to Opus audio here (video/mp4;codecs=avc1, opus).
        // This is what causes the 'Opus not supported' error on Windows players,
        // but it is the best Chrome can usually do natively.
        if (MediaRecorder.isTypeSupported('video/mp4;codecs=avc1')) {
            console.log("Using Standard MP4 (H.264)");
            return 'video/mp4;codecs=avc1';
        }

        // Priority 3: Generic MP4 container
        if (MediaRecorder.isTypeSupported('video/mp4')) {
            return 'video/mp4';
        }
        
        console.warn("MP4 not supported by this browser, falling back to WebM");
    }
    
    // Default to WebM (VP9 + Opus)
    if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9')) {
        return 'video/webm;codecs=vp9';
    }
    return 'video/webm';
};

export const generateVideoFromImage = async (
  imageFile: File,
  audioFile: File | null,
  config: VideoConfig,
  titleText: string,
  fontSizeScale: number,
  layoutGapRatio: number
): Promise<{ blob: Blob, extension: string }> => {
  return new Promise((resolve, reject) => {
    // 1. Setup Audio
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    const audioCtx = new AudioContextClass();
    const dest = audioCtx.createMediaStreamDestination();
    const audioEl = new Audio();

    // 2. Setup Dimensions based on Quality
    const { width: VIDEO_WIDTH, height: VIDEO_HEIGHT, bitrate } = RESOLUTIONS[config.quality];

    // 3. Setup Canvas
    const canvas = document.createElement("canvas");
    canvas.width = VIDEO_WIDTH;
    canvas.height = VIDEO_HEIGHT;
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      reject(new Error("Could not get canvas context"));
      return;
    }

    const img = new Image();
    const url = URL.createObjectURL(imageFile);

    img.onload = async () => {
      // --- Stream Setup ---
      const canvasStream = canvas.captureStream(30);
      
      if (audioFile) {
        audioEl.src = URL.createObjectURL(audioFile);
        audioEl.crossOrigin = "anonymous";
        audioEl.loop = true; 
        try {
            await audioEl.play();
        } catch(e) { console.warn("Audio autoplay blocked", e); }
        
        const source = audioCtx.createMediaElementSource(audioEl);
        source.connect(dest);
        
        if (dest.stream.getAudioTracks().length > 0) {
            canvasStream.addTrack(dest.stream.getAudioTracks()[0]);
        }
      }

      // Determine correct mime type
      const mimeType = getSupportedMimeType(config.format);
      
      let mediaRecorder: MediaRecorder;
      try {
        mediaRecorder = new MediaRecorder(canvasStream, {
            mimeType: mimeType,
            videoBitsPerSecond: bitrate,
            audioBitsPerSecond: 128000 // Explicitly set audio bitrate
        });
      } catch (e) {
        // Last resort fallback
        console.error("Failed to create MediaRecorder with preferred type, falling back to default");
        mediaRecorder = new MediaRecorder(canvasStream, { videoBitsPerSecond: bitrate });
      }
      
      const chunks: BlobPart[] = [];
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      mediaRecorder.onstop = () => {
        // Ensure final blob has correct type
        const finalBlob = new Blob(chunks, { type: mediaRecorder.mimeType });
        
        // Determine extension based on actual mime type used
        const usedType = mediaRecorder.mimeType.toLowerCase();
        const extension = usedType.includes('mp4') ? 'mp4' : 'webm';

        URL.revokeObjectURL(url);
        if (audioFile) {
            URL.revokeObjectURL(audioEl.src);
            audioEl.pause();
        }
        audioCtx.close();
        resolve({ blob: finalBlob, extension });
      };

      mediaRecorder.start();

      // --- Animation Loop ---
      const startTime = performance.now();
      const fps = 30;
      const interval = 1000 / fps;

      const render = () => {
        const now = performance.now();
        const elapsed = (now - startTime) / 1000;

        if (elapsed >= config.duration) {
           return; 
        }

        let alpha = 1;
        if (config.fadeDuration > 0) {
            alpha = Math.min(1, elapsed / config.fadeDuration);
        }
        
        drawFrame(ctx, img, VIDEO_WIDTH, VIDEO_HEIGHT, titleText, fontSizeScale, layoutGapRatio, alpha);
      };

      const renderLoop = setInterval(render, interval);

      // Stop
      setTimeout(() => {
        clearInterval(renderLoop);
        mediaRecorder.stop();
      }, config.duration * 1000);
    };

    img.onerror = reject;
    img.src = url;
  });
};