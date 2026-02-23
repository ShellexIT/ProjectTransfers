// api/templateImageApi.ts
//
// Handles uploading images for the template builder.
// Used by the TipTap image upload hook.

import axios from "axios";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
});

export interface ImageUploadResult {
  url: string;
  filename: string;
  originalSize: number;
  compressedSize: number;
  compressionRatio: string;
}

/**
 * Upload an image file for use in the template editor.
 * The backend compresses it to WebP and returns a URL.
 */
export async function uploadTemplateImage(file: File): Promise<ImageUploadResult> {
  const formData = new FormData();
  formData.append("image", file);

  const res = await api.post("/templates/images/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

  return res.data;
}