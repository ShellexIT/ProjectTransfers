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
  onNext: (_sourceDocument: SourceDocument) => void; 
  onCancel: () => void;
  formData: DocumentFormData;
  setFormData: (_formData: DocumentFormData) => void;
  projects: Project[];
  currentFolderId?: string | null;
  currentFolderName?: string | null;
}

export interface DocumentListProps {
  documents: GeneratedDocument[];
  projects: Project[]; 
  searchTerm: string;
  setSearchTerm: (_term: string) => void;
  selectedFileType: string;
  selectedProject: string;
  setSelectedFileType: (_type: string) => void;
  setSelectedProject: (_projectId: string) => void;
  activeTab: 'all' | 'active' | 'archived';
  setActiveTab: (_tab: 'all' | 'active' | 'archived') => void;
  onNewDocument: () => void;
  onDownload: (_doc: GeneratedDocument) => void; 
  onCreateProject: () => void; 
  onDeleteProject: (_projectId: string) => void;
  onFolderClick?: (_folder: GeneratedDocument) => void; 
  onDeleteFolder?: (_folder: GeneratedDocument) => void; 
  folderNavigation: FolderNavigation;
  onBreadcrumbClick: (_breadcrumbIndex: number) => void;
}

export interface FilterBarProps {
  searchTerm: string;
  setSearchTerm: (_term: string) => void;
  selectedFileType: string;
  setSelectedFileType: (_type: string) => void;
  activeTab: 'all' | 'active' | 'archived';
  setActiveTab: (_tab: 'all' | 'active' | 'archived') => void;
  selectedProject?: string;
  setSelectedProject?: (_projectId: string) => void;
  projects?: Project[];
  showNewButtons?: boolean;
  setShowNewButtons?: (_show: boolean) => void;
  onNewDocument?: () => void;
  onNewProject?: () => void;
  currentFolderId?: string | null;
}