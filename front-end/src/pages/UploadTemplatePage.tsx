import React, { useState, useRef, useEffect } from "react";
import { Upload, FileText, X, CheckCircle, AlertCircle, Settings, LogOut, Plus } from "lucide-react";
import { useLoaderData, useNavigate } from "react-router-dom";
import Sidebar from "../components/ui/Sidebar";
import { Button } from "../components/ui/button";
import { useAuthContext, type User } from "../context/authContext";
import { logoutUser, api } from "../api/authApi";

interface FileWithStatus {
  file: File;
  status: "pending" | "uploading" | "success" | "error";
  error?: string;
}

export default function UploadTemplatePage() {
  const userData = useLoaderData() as User;
  const { setUser } = useAuthContext();
  const navigate = useNavigate();

  useEffect(() => {
    if (userData) {
      setUser(userData);
    }
  }, [userData, setUser]);
  const [selectedFiles, setSelectedFiles] = useState<FileWithStatus[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] =
    useState<"idle" | "success" | "error">("idle");
  const [uploadMessage, setUploadMessage] = useState<string>("");
  const [relativePath, setRelativePath] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateFile = (file: File): string | null => {
    if (
      !file.name.toLowerCase().endsWith(".doc") &&
      !file.name.toLowerCase().endsWith(".docx")
    ) {
      return "Only .doc and .docx files are supported";
    }

    const maxSize = 50 * 1024 * 1024;
    if (file.size > maxSize) {
      return "File size must be less than 50MB";
    }

    return null;
  };

  const handleFilesSelect = (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const validFiles: FileWithStatus[] = [];
    const errors: string[] = [];

    fileArray.forEach((file) => {
      const error = validateFile(file);
      if (error) {
        errors.push(`${file.name}: ${error}`);
      } else {
        const isDuplicate = selectedFiles.some(
          (f) => f.file.name === file.name && f.file.size === file.size
        );
        if (!isDuplicate) {
          validFiles.push({ file, status: "pending" });
        } else {
          errors.push(`${file.name}: File already selected`);
        }
      }
    });

    if (validFiles.length > 0) {
      setSelectedFiles((prev) => [...prev, ...validFiles]);
      setUploadStatus("idle");
    }

    if (errors.length > 0) {
      setUploadStatus("error");
      setUploadMessage(errors.join("; "));
    } else if (validFiles.length > 0) {
      setUploadMessage("");
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFilesSelect(files);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFilesSelect(files);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleAddMoreFiles = () => {
    fileInputRef.current?.click();
  };

  const handleUpload = async () => {
    const pendingFiles = selectedFiles.filter((f) => f.status === "pending");
    if (pendingFiles.length === 0) return;

    setIsUploading(true);
    setUploadStatus("idle");
    setUploadMessage("");

    const results = { success: 0, failed: 0, errors: [] as string[] };

    for (let i = 0; i < pendingFiles.length; i++) {
      const fileWithStatus = pendingFiles[i];

      setSelectedFiles((prev) =>
        prev.map((f) =>
          f.file === fileWithStatus.file ? { ...f, status: "uploading" } : f
        )
      );

        try {
          const form = new FormData();
          form.append("file", fileWithStatus.file, fileWithStatus.file.name);
          if (relativePath) form.append("relative_path", relativePath);

          const url = (import.meta.env.VITE_API_BASE_URL || "") + "/api/documents/upload";
          const response = await fetch(url, {
            method: "POST",
            body: form,
            credentials: "include",
          });

          const data = await response.json().catch(() => ({}));

          if (response.ok && data.success !== false) {
            setSelectedFiles((prev) =>
              prev.map((f) =>
                f.file === fileWithStatus.file ? { ...f, status: "success" } : f
              )
            );
            results.success++;
          } else {
            const raw = data?.message ?? data ?? "Upload failed";
            const errMsg = typeof raw === 'string' ? raw : (raw?.message ?? JSON.stringify(raw));
            setSelectedFiles((prev) =>
              prev.map((f) =>
                f.file === fileWithStatus.file
                  ? { ...f, status: "error", error: errMsg }
                  : f
              )
            );
            results.failed++;
            results.errors.push(`${fileWithStatus.file.name}: ${errMsg}`);
          }
        } catch (err: any) {
          const raw = err?.response?.data?.message ?? err?.response?.data ?? err?.message ?? "Upload failed";
          const errMsg = typeof raw === 'string' ? raw : (raw?.message ?? JSON.stringify(raw));
          setSelectedFiles((prev) =>
            prev.map((f) =>
              f.file === fileWithStatus.file
                ? { ...f, status: "error", error: errMsg }
                : f
            )
          );
          results.failed++;
          results.errors.push(`${fileWithStatus.file.name}: ${errMsg}`);
        }
    }

    if (results.failed === 0) {
      setUploadStatus("success");
      setUploadMessage(`Successfully uploaded ${results.success} template(s)!`);
    } else {
      setUploadStatus("error");
      setUploadMessage(`Some uploads failed. ${results.errors.join("; ")}`);
    }

    setIsUploading(false);
  };

  const handleRemoveFile = (fileToRemove: File) => {
    setSelectedFiles((prev) => prev.filter((f) => f.file !== fileToRemove));
    setUploadStatus("idle");
    setUploadMessage("");
  };

  const handleClearAll = () => {
    setSelectedFiles([]);
    setUploadStatus("idle");
    setUploadMessage("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleLogout = async() => {
     try {
          await logoutUser();
          navigate('/login');
        } catch (error) {
          console.error('Logout failed:', error);
        }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes <= 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  return (
    <div className="flex flex-row">
      <div className="flex min-h-screen">
        <Sidebar />
      </div>

      {/* FIX: dark-mode aware background */}
      <div className="w-full min-h-screen bg-background font-sans">
        <header className="border-b border-border bg-background">
          <div className="w-full px-6 py-4 flex items-center justify-between">
            <p className="text-xl font-semibold text-foreground">Upload Template</p>

            <div className="flex items-center gap-4">
              {/* FIX: theme-aware icon colors */}
              <button className="p-2 hover:bg-muted rounded-lg transition-colors">
                <Settings className="w-5 h-5 text-foreground" />
              </button>
              <button  onClick={handleLogout} className="p-2 hover:bg-destructive/10 rounded-lg transition-colors group" title="Logout">
                <LogOut className="w-5 h-5 text-foreground group-hover:text-destructive" />
              </button>

              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-sm font-medium text-primary-foreground">
                SA
              </div>
            </div>
          </div>
        </header>

        <main className="w-full px-6 py-8">
          <div className="max-w-3xl mx-auto">
            <div className="bg-card border border-border rounded-lg p-6 shadow-sm mb-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-foreground">
                  Upload Template Files
                </h2>

                {selectedFiles.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleClearAll}
                    className="text-destructive hover:text-destructive"
                  >
                    <X className="w-4 h-4" />
                    Clear All
                  </Button>
                )}
              </div>

              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors cursor-pointer
                  ${
                    isDragging
                      ? "border-primary bg-primary/10"
                      : "border-border hover:border-primary hover:bg-muted"
                  }
                `}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".doc,.docx"
                  multiple
                  onChange={handleFileInputChange}
                  className="hidden"
                />

                <Upload
                  className={`w-12 h-12 mx-auto mb-4 ${
                    isDragging
                      ? "text-primary"
                      : "text-muted-foreground"
                  }`}
                />

                <p className="text-foreground font-medium mb-2">
                  {isDragging
                    ? "Drop your templates here"
                    : "Drop templates here or click to browse"}
                </p>
                <p className="text-sm text-muted-foreground">
                  Supports .doc and .docx up to 50MB
                </p>
              </div>

              {selectedFiles.length > 0 && (
                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-foreground">
                      {selectedFiles.length} file(s) selected
                    </p>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleAddMoreFiles}
                      className="gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      Add More Files
                    </Button>
                  </div>

                  {/* FIX: dark-mode aware list background */}
                  <div className="max-h-64 overflow-y-auto space-y-2 border border-border rounded-lg p-3 bg-background">
                    {selectedFiles.map((fileWithStatus) => (
                      <div
                        key={`${fileWithStatus.file.name}-${fileWithStatus.file.size}`}
                        className={`
                          flex items-center justify-between p-3 rounded-lg border
                          ${
                            fileWithStatus.status === "success"
                              ? "bg-chart-3/10 border-chart-3/20"
                              : fileWithStatus.status === "error"
                              ? "bg-destructive/10 border-destructive/20"
                              : fileWithStatus.status === "uploading"
                              ? "bg-primary/10 border-primary/20"
                              : "bg-muted border-border"
                          }
                        `}
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <FileText className="w-5 h-5 text-muted-foreground shrink-0" />

                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">
                              {fileWithStatus.file.name}
                            </p>

                            <p className="text-xs text-muted-foreground">
                              {formatFileSize(fileWithStatus.file.size)}

                              {fileWithStatus.status === "uploading" && (
                                <span className="ml-2">• Uploading...</span>
                              )}

                              {fileWithStatus.status === "success" && (
                                <span className="ml-2 text-chart-3">• Uploaded</span>
                              )}

                              {fileWithStatus.status === "error" &&
                                fileWithStatus.error && (
                                  <span className="ml-2 text-destructive">
                                    • {fileWithStatus.error}
                                  </span>
                                )}
                            </p>
                          </div>
                        </div>

                        {fileWithStatus.status !== "uploading" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveFile(fileWithStatus.file);
                            }}
                            className="shrink-0 text-muted-foreground hover:text-destructive"
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        )}

                        {fileWithStatus.status === "uploading" && (
                          <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin shrink-0" />
                        )}

                        {fileWithStatus.status === "success" && (
                          <CheckCircle className="w-5 h-5 text-chart-3 shrink-0" />
                        )}
                        {fileWithStatus.status === "error" && (
                          <AlertCircle className="w-5 h-5 text-destructive shrink-0" />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-4">
                <label
                  htmlFor="relative-path"
                  className="block text-sm font-medium text-foreground mb-2"
                >
                  Optional: Subfolder Path
                </label>

                <input
                  id="relative-path"
                  type="text"
                  value={relativePath}
                  onChange={(e) => setRelativePath(e.target.value)}
                  placeholder="e.g., invoices/2024 or quotes"
                  className="w-full px-3 py-2 border border-border rounded-md bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />

                <p className="text-xs text-muted-foreground mt-1">
                  Specify a subfolder path if you want to organize templates
                </p>
              </div>

              {uploadMessage && (
                <div
                  className={`
                    mt-4 p-4 rounded-lg flex items-center gap-3 border 
                    ${
                      uploadStatus === "success"
                        ? "bg-chart-3/10 text-chart-3 border-chart-3/20"
                        : "bg-destructive/10 text-destructive border-destructive/20"
                    }
                  `}
                >
                  {uploadStatus === "success" ? (
                    <CheckCircle className="w-5 h-5" />
                  ) : (
                    <AlertCircle className="w-5 h-5" />
                  )}
                  <p className="text-sm font-medium">{uploadMessage}</p>
                </div>
              )}

              <div className="mt-6 flex justify-end gap-3">
                {selectedFiles.length > 0 && (
                  <Button
                    variant="outline"
                    onClick={handleAddMoreFiles}
                    disabled={isUploading}
                  >
                    <Plus className="w-4 h-4" />
                    Add More Files
                  </Button>
                )}

                <Button
                  onClick={handleUpload}
                  disabled={
                    selectedFiles.filter((f) => f.status === "pending").length ===
                      0 || isUploading
                  }
                  className="min-w-[120px]"
                >
                  {isUploading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      {selectedFiles.length > 1
                        ? `Upload ${
                            selectedFiles.filter((f) => f.status === "pending")
                              .length
                          } Templates`
                        : "Upload Template"}
                    </>
                  )}
                </Button>
              </div>
            </div>

            <div className="bg-muted border border-border rounded-lg p-6">
              <h3 className="text-md font-semibold text-foreground mb-3">
                Upload Instructions
              </h3>

              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Only .doc and .docx files are supported</span>
                </li>

                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Maximum file size is 50MB</span>
                </li>

                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>You may specify a subfolder path</span>
                </li>

                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Multiple uploads supported</span>
                </li>

                <li className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>Templates become available in the Templates page</span>
                </li>
              </ul>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
