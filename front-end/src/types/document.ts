export interface DocumentFormData {
  fileName: string;
  fileType: string;
  documentType: string; 
  projectId: string;
  parentId?: string;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  documentCount: number;
}

export interface SourceDocument {
  id: string;
  fileName: string;
  fileType: string;
  documentType: string; 
  description?: string;
  category?: string;
  lastModified?: Date;
  filePath: string;
  size: number;
  folder?: string;
  language?: string;
  sizeFormatted?: string;
}

export interface GeneratedDocument {
  id: string;
  fileName: string;
  fileType: string;
  documentType: string;
  projectId: string;
  projectName: string; 
  createdAt: Date;
  sizeFormatted?: string;
  blob?: Blob;
  type?: 'document' | 'folder';
  parentId?: string;
  children?: GeneratedDocument[];
}

export interface FolderNavigation {
  currentFolderId: string | null;
  breadcrumbs: Array<{ id: string | null; name: string }>;
}

export interface DocumentSelectionFormProps {
  onNext: (sourceDocument: SourceDocument) => void; 
  onCancel: () => void;
  formData: DocumentFormData;
  setFormData: (formData: DocumentFormData) => void;
  projects: Project[];
  currentFolderId?: string | null;
  currentFolderName?: string | null;
}

export interface DocumentListProps {
  documents: GeneratedDocument[];
  projects: Project[]; 
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  selectedFileType: string;
  selectedProject: string;
  setSelectedFileType: (type: string) => void;
  setSelectedProject: (projectId: string) => void;
  activeTab: 'all' | 'active' | 'archived';
  setActiveTab: (tab: 'all' | 'active' | 'archived') => void;
  onNewDocument: () => void;
  onDownload: (doc: GeneratedDocument) => void; 
  onCreateProject: () => void; 
  onDeleteProject: (projectId: string) => void;
  onFolderClick?: (folder: GeneratedDocument) => void; 
  onDeleteFolder?: (folder: GeneratedDocument) => void; 
  folderNavigation: FolderNavigation;
  onBreadcrumbClick: (breadcrumbIndex: number) => void;
}

export interface FilterBarProps {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  selectedFileType: string;
  setSelectedFileType: (type: string) => void;
  activeTab: 'all' | 'active' | 'archived';
  setActiveTab: (tab: 'all' | 'active' | 'archived') => void;
  selectedProject?: string;
  setSelectedProject?: (projectId: string) => void;
  projects?: Project[];
  showNewButtons?: boolean;
  setShowNewButtons?: (show: boolean) => void;
  onNewDocument?: () => void;
  onNewProject?: () => void;
  currentFolderId?: string | null;
}