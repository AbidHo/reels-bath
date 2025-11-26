import { GoogleGenAI } from "@google/genai";
import { GEMINI_MODEL } from "../constants";

const fileToBase64 = async (file: File): Promise<string> => {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = error => reject(error);
  });
};

export const generateCaptionForImage = async (
  imageFile: File
): Promise<string> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("API Key is missing");
  
  const ai = new GoogleGenAI({ apiKey });
  const base64Data = await fileToBase64(imageFile);

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: {
        parts: [
          { inlineData: { mimeType: imageFile.type, data: base64Data } },
          { text: "Write a short, engaging Instagram caption for this image. Include relevant emojis and 3-5 hashtags. Keep it under 50 words." }
        ]
      }
    });
    return response.text || "Could not generate caption.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw new Error("Failed to generate caption");
  }
};

export const generateVideoTitle = async (
  imageFile: File
): Promise<string> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) return ""; // Fail silently if no key, user can edit manually
  
  const ai = new GoogleGenAI({ apiKey });
  const base64Data = await fileToBase64(imageFile);

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: {
        parts: [
          { inlineData: { mimeType: imageFile.type, data: base64Data } },
          { text: "Analyze this image and write a short, viral text hook (overlay text) for a Reel.\n\nSTYLE GUIDE:\n1. VIBE: Casual, relatable, sometimes funny, sometimes sarcastic, sometimes just a simple label. Mix it up.\n2. FORMAT: use lowercase mostly. minimal punctuation. NO periods at the end.\n3. POV: You can use 'pov:' style if it fits, or 'me when', or just a direct statement.\n4. CONTENT: Agree with the image content but add personality. Don't be robotic.\n5. LENGTH: Super short. Max 8-10 words.\n\nExamples:\n- pov: you actually tried this\n- stop doing this immediately\n- wait this is actually genius\n- the only lunch i want\n- why is this so real\n- 3 foods to avoid" }
        ]
      }
    });
    return response.text ? response.text.trim().replace(/^"|"$/g, '') : "";
  } catch (error) {
    console.error("Gemini Title Error:", error);
    return "";
  }
};