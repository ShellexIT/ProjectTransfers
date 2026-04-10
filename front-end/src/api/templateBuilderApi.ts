// api/templateBuilderApi.ts
import axios from "axios";

const API_BASE = "/api";

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

export interface PlaceholderField {
  key: string;
  label: string;
  type: "text" | "number" | "date" | "dropdown" | "checkbox" | "textarea";
  required: boolean;
  defaultValue: string;
  options: string[];
  helpText?: string;
}

export interface TemplateData {
  id: number;
  userId: number;
  name: string;
  description?: string;
  category: string;
  contentJson: any;
  placeholders: PlaceholderField[];
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTemplatePayload {
  name: string;
  description?: string;
  category?: string;
  contentJson: any;
  placeholders: PlaceholderField[];
  isPublished?: boolean;
}

export interface UpdateTemplatePayload {
  name?: string;
  description?: string;
  category?: string;
  contentJson?: any;
  placeholders?: PlaceholderField[];
  isPublished?: boolean;
}

// ─── CRUD ─────────────────────────────────────────────────────────────

export async function createTemplate(data: CreateTemplatePayload): Promise<TemplateData> {
  const res = await api.post("/templates", data);
  return res.data.template;
}

export async function getTemplates(): Promise<TemplateData[]> {
  const res = await api.get("/templates");
  return res.data.templates;
}

export async function getTemplate(id: number): Promise<TemplateData> {
  const res = await api.get(`/templates/${id}`);
  return res.data.template;
}

export async function updateTemplate(id: number, data: UpdateTemplatePayload): Promise<TemplateData> {
  const res = await api.put(`/templates/${id}`, data);
  return res.data.template;
}

export async function exportTemplate(id: number, relativePath?: string): Promise<TemplateData> {
  const res = await api.post(`/templates/${id}/export`, {
    relativePath,
  });
  return res.data.template;
}

export async function deleteTemplate(id: number): Promise<void> {
  await api.delete(`/templates/${id}`);
}


// ─── ACTIONS ──────────────────────────────────────────────────────────

export async function duplicateTemplate(id: number, name?: string): Promise<TemplateData> {
  const res = await api.post(`/templates/${id}/duplicate`, { name });
  return res.data.template;
}

export async function publishTemplate(id: number): Promise<TemplateData> {
  const res = await api.post(`/templates/${id}/publish`);
  return res.data.template;
}

export async function unpublishTemplate(id: number): Promise<TemplateData> {
  const res = await api.post(`/templates/${id}/unpublish`);
  return res.data.template;
}

export async function getTemplateStats(): Promise<{
  total: number;
  published: number;
  draft: number;
}> {
  const res = await api.get("/templates/stats");
  return res.data;
}

export interface ImportTemplateResponse {
  body_html: string;
  header_html: string;
  footer_html: string;
  placeholders: string[];
  message: string;
}

export interface LockedPlaceholderField {
  key: string;
  label: string;
  type: "text" | "number" | "date" | "dropdown";
  required: boolean;
  options: string[];
  value?: string;
  sourceText?: string;
}

export interface LockedTemplateData {
  id: number;
  userId?: number;
  name: string;
  originalFilename: string;
  placeholders: LockedPlaceholderField[];
  createdAt: string;
  updatedAt: string;
}

export async function importTemplate(file: File): Promise<ImportTemplateResponse> {
  const formData = new FormData();
  formData.append("file", file);
  const response = await api.post("/data-fetching/convert-template", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
}

export async function createLockedTemplate(name: string, file: File, placeholders: LockedPlaceholderField[]): Promise<LockedTemplateData> {
  const formData = new FormData();
  formData.append("name", name);
  formData.append("file", file);
  formData.append("placeholders", JSON.stringify(placeholders));

  const response = await api.post("/templates/locked", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

  return response.data.template;
}

export async function getLockedTemplates(): Promise<LockedTemplateData[]> {
  const response = await api.get("/templates/locked");
  return response.data.templates;
}

export async function getLockedTemplate(id: number): Promise<LockedTemplateData> {
  const response = await api.get(`/templates/locked/${id}`);
  return response.data.template;
}

export async function downloadLockedTemplateBlob(id: number): Promise<Blob> {
  const response = await api.get(`/templates/locked/${id}/download`, {
    responseType: "blob",
  });
  return response.data;
}

export async function updateLockedTemplatePlaceholders(id: number, placeholders: LockedPlaceholderField[]): Promise<LockedTemplateData> {
  const response = await api.put(`/templates/locked/${id}/placeholders`, { placeholders });
  return response.data.template;
}

export async function deleteLockedTemplate(id: number): Promise<void> {
  await api.delete(`/templates/locked/${id}`);
}
