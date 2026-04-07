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

export async function deleteTemplate(id: number): Promise<void> {
  await api.delete(`/templates/${id}`);
}

export async function importTemplate(file: File): Promise<{ placeholders: string[] }> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await api.post("/templates/import", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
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