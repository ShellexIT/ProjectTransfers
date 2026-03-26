import React, { useState, useEffect } from 'react';
import { Folder, ChevronRight, Home, X, Plus, FileText } from 'lucide-react';
import { templateApiService } from '../../services/dataFetchingApi';
import { useLanguageContext } from '../../context/LanguageContext';
import { Button } from '../ui/button';

interface FolderPickerProps {
  value: string;
  // eslint-disable-next-line no-unused-vars
  onChange: (path: string) => void;
  refreshTrigger?: number;
}

export default function FolderPicker({ value, onChange, refreshTrigger = 0 }: FolderPickerProps) {
  const { t } = useLanguageContext();
  const [folders, setFolders] = useState<Set<string>>(new Set());
  const [filesByPath, setFilesByPath] = useState<Record<string, {name: string, type: string}[]>>({});
  const [currentPath, setCurrentPath] = useState<string[]>([]);
  const [newFolderName, setNewFolderName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Initialize currentPath from value on mount if it's set
  useEffect(() => {
    if (value) {
      const parts = value.split(/[/\\]/).filter(Boolean);
      setCurrentPath(parts);
    } else {
      setCurrentPath([]);
    }
  }, []);

  useEffect(() => {
    async function fetchFolders() {
      try {
        setIsLoading(true);
        const templates = await templateApiService.getAllTemplates();
        const allPaths = new Set<string>();
        const filesMap: Record<string, {name: string, type: string}[]> = {};
        
        templates.forEach(t => {
          if (t.filePath) {
            const normalized = t.filePath.replace(/\\/g, '/');
            let pathWithoutPrefix = normalized;
            if (normalized.toLowerCase().startsWith('sharedfiles/')) {
              pathWithoutPrefix = normalized.substring('sharedfiles/'.length);
            }
            const parts = pathWithoutPrefix.split('/');
            
            // Remove filename from the end if present
            if (parts.length > 0) {
              const last = parts[parts.length - 1];
              if (last.toLowerCase() === t.fileName.toLowerCase() || t.fileName.toLowerCase().endsWith(last.toLowerCase())) {
                parts.pop();
              }
            }
            
            // Add progressive paths to set
            let current = '';
            parts.forEach(p => {
              if (p) {
                current = current ? `${current}/${p}` : p;
                allPaths.add(current);
              }
            });

            // Add the file to the current path's files array
            if (!filesMap[current]) {
                filesMap[current] = [];
            }
            filesMap[current].push({ name: t.fileName, type: t.fileType });
          }
        });
        setFolders(allPaths);
        setFilesByPath(filesMap);
      } catch (error) {
        console.error('Error fetching folders:', error);
      } finally {
        setIsLoading(false);
      }
    }
    fetchFolders();
  }, [refreshTrigger]);

  const currentPathString = currentPath.join('/');
  
  // Get direct subfolders of the current path
  const subfolders = Array.from(folders).filter(path => {
    if (currentPathString === '') {
      return !path.includes('/'); // top level folders only
    } else {
      return path.startsWith(currentPathString + '/') && 
             path.substring(currentPathString.length + 1).indexOf('/') === -1;
    }
  }).map(path => {
    const parts = path.split('/');
    return parts[parts.length - 1];
  }).sort((a,b) => a.localeCompare(b));

  const currentFiles = filesByPath[currentPathString] ? [...filesByPath[currentPathString]].sort((a,b) => a.name.localeCompare(b.name)) : [];

  const handleNavigate = (folder: string) => {
    const newPath = [...currentPath, folder];
    setCurrentPath(newPath);
    onChange(newPath.join('/'));
  };

  const handleNavigateUp = (index: number) => {
    const newPath = currentPath.slice(0, index + 1);
    setCurrentPath(newPath);
    onChange(newPath.join('/'));
  };

  const handleGoRoot = () => {
    setCurrentPath([]);
    onChange('');
  };

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    
    const folderName = newFolderName.trim();
    const newPath = currentPathString ? `${currentPathString}/${folderName}` : folderName;
    
    setFolders(prev => {
      const next = new Set(prev);
      next.add(newPath);
      return next;
    });
    
    // Navigate into the newly created folder
    const newPathArr = [...currentPath, folderName];
    setCurrentPath(newPathArr);
    onChange(newPathArr.join('/'));
    
    setNewFolderName('');
    setIsCreating(false);
  };

  return (
    <div className="border border-border rounded-lg bg-card overflow-hidden flex flex-col max-h-80">
      {/* Breadcrumbs Header */}
      <div className="flex items-center gap-1 p-3 bg-muted/30 border-b border-border overflow-x-auto whitespace-nowrap scrollbar-hide">
        <button
          onClick={handleGoRoot}
          className={`flex items-center gap-1.5 px-2 py-1 rounded-md transition-colors text-sm font-medium ${
            currentPath.length === 0 
              ? 'bg-[#9B9A30]/10 text-[#9B9A30]' 
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
          type="button"
        >
          <Home className="w-4 h-4" />
          {t("UploadPage.folder_picker.root")}
        </button>
        
        {currentPath.map((folder, idx) => (
          <React.Fragment key={`${folder}-${idx}`}>
            <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
            <button
              onClick={() => handleNavigateUp(idx)}
              className={`px-2 py-1 rounded-md transition-colors text-sm font-medium ${
                idx === currentPath.length - 1
                  ? 'bg-[#9B9A30]/10 text-[#9B9A30]'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
              type="button"
            >
              {folder}
            </button>
          </React.Fragment>
        ))}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-2 min-h-[160px]">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground space-y-3 py-8">
            <div className="w-6 h-6 border-2 border-[#9B9A30] border-t-transparent rounded-full animate-spin"></div>
            <span className="text-sm">{t("UploadPage.folder_picker.loading")}</span>
          </div>
        ) : subfolders.length > 0 || currentFiles.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {subfolders.map((folder) => (
              <button
                key={folder}
                onClick={() => handleNavigate(folder)}
                className="flex items-center gap-3 p-3 rounded-md transition-colors hover:bg-muted text-left border border-transparent hover:border-border group"
                type="button"
              >
                <Folder className="w-5 h-5 text-[#9B9A30] group-hover:fill-[#9B9A30]/20 transition-colors" />
                <span className="text-sm font-medium text-foreground truncate">{folder}</span>
              </button>
            ))}
            {currentFiles.map((file, idx) => (
              <div
                key={`file-${file.name}-${idx}`}
                className="flex items-center gap-3 p-3 rounded-md text-left border border-transparent opacity-80"
              >
                <FileText className="w-5 h-5 text-muted-foreground transition-colors" />
                <span className="text-sm font-medium text-foreground truncate" title={file.name}>{file.name}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground py-8">
            <Folder className="w-12 h-12 text-muted-foreground/30 mb-3" />
            <span className="text-sm">{t("UploadPage.folder_picker.empty")}</span>
          </div>
        )}
      </div>

      {/* Footer / Create Folder */}
      <div className="p-3 border-t border-border bg-muted/10">
        {isCreating ? (
          <form onSubmit={handleCreateFolder} className="flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder={t("UploadPage.folder_picker.folder_name")}
                className="w-full h-9 px-3 text-sm border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-[#9B9A30] bg-background text-foreground"
              />
            </div>
            <Button 
              type="submit" 
              size="sm" 
              disabled={!newFolderName.trim()}
              className="bg-[#9B9A30] hover:bg-[#9B9A30]/90 text-white h-9"
            >
              {t("UploadPage.folder_picker.create")}
            </Button>
            <Button 
              type="button" 
              variant="outline" 
              size="sm" 
              onClick={() => {
                setIsCreating(false);
                setNewFolderName('');
              }}
              className="h-9 w-9 p-0"
              title={t("UploadPage.folder_picker.cancel")}
            >
              <X className="w-4 h-4" />
            </Button>
          </form>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsCreating(true)}
            className="w-full justify-start text-muted-foreground hover:text-foreground"
          >
            <Plus className="w-4 h-4 mr-2" />
            {t("UploadPage.folder_picker.new_folder")}
          </Button>
        )}
      </div>
    </div>
  );
}
