export interface PlaceholderFieldMeta {
  key: string;
  label: string;
  fieldType: "text" | "number" | "date" | "dropdown" | "checkbox" | "textarea";
  required: boolean;
  defaultValue: string;
  options: string[];   // For dropdown type
  helpText: string;
}

export interface DocumentFormData {
  fileName: string;
  fileType: string;
  documentType: string;
  projectId: string;
  parentId?: string;
  placeholderData?: Record<string, string>;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  isDefault: boolean;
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
  isFavorite?: boolean;
}

export interface GeneratedDocument {
  id: string;
  fileName: string;
  fileType: string;
  documentType: string;
  projectId: string;
  projectName: string;
  createdAt: Date | string;
  archivedAt?: Date | string;
  sharedAt?: Date | string;
  fileSize: number;
  sizeFormatted?: string;
  blob?: Blob;
  type?: 'document' | 'folder';
  parentId?: string;
  children?: GeneratedDocument[];
  permission?: 'owner' | 'viewer';
}

export interface FolderNavigation {
  currentFolderId: string | null;
  breadcrumbs: Array<{ id: string | null; name: string }>;
}

export interface DocumentSelectionFormProps {
  // eslint-disable-next-line no-unused-vars
  onNext: (sourceDocument: SourceDocument, placeholderData?: Record<string, string>, formData?: DocumentFormData) => Promise<void>;
  onCancel: () => void;
  formData: DocumentFormData;
  // eslint-disable-next-line no-unused-vars
  setFormData: (formData: DocumentFormData) => void;
}

export interface DocumentListProps {
  documents: GeneratedDocument[];
  projects: Project[];
  projectById: Map<string, { id: string; name: string }>;
  searchTerm: string;
  // eslint-disable-next-line no-unused-vars
  setSearchTerm: (term: string) => void;
  selectedFileType: string;
  selectedProject: string;
  // eslint-disable-next-line no-unused-vars
  setSelectedFileType: (type: string) => void;
  // eslint-disable-next-line no-unused-vars
  setSelectedProject: (projectId: string) => void;
  activeTab: 'all' | 'active' | 'archived' | 'shared';
  // eslint-disable-next-line no-unused-vars
  setActiveTab: (tab: 'all' | 'active' | 'archived' | 'shared') => void;
  onNewDocument: () => void;
  // eslint-disable-next-line no-unused-vars
  onDownload: (doc: GeneratedDocument) => void;
  // eslint-disable-next-line no-unused-vars
  onPreview: (doc: GeneratedDocument) => void;
  onCreateProject: () => void;
  // eslint-disable-next-line no-unused-vars 
  onDeleteProject: (projectId: string) => void;
  // eslint-disable-next-line no-unused-vars
  onFolderClick?: (folder: GeneratedDocument) => void;
  // eslint-disable-next-line no-unused-vars
  onDeleteFolder?: (folder: GeneratedDocument) => void;
  folderNavigation: FolderNavigation;
  // eslint-disable-next-line no-unused-vars
  onBreadcrumbClick: (breadcrumbIndex: number) => void;
  // eslint-disable-next-line no-unused-vars
  onDeleteDocument?: (doc: GeneratedDocument) => void;
  // Archived state lifted to wizard so it survives navigation (unmount/remount)
  archivedDocuments: GeneratedDocument[];
  archivedDocIds: Set<number>;
  // eslint-disable-next-line no-unused-vars
  onArchivedDocumentsChange: (updater: (prev: GeneratedDocument[]) => GeneratedDocument[]) => void;
  // eslint-disable-next-line no-unused-vars
  onArchivedDocIdsChange: (updater: (prev: Set<number>) => Set<number>) => void;
  onRefreshArchived: () => Promise<void>;
}

export interface FilterBarProps {
  searchTerm: string;
  // eslint-disable-next-line no-unused-vars
  setSearchTerm: (term: string) => void;
  selectedFileType: string;
  // eslint-disable-next-line no-unused-vars
  setSelectedFileType: (type: string) => void;
  activeTab: 'all' | 'active' | 'archived' | 'shared';
  // eslint-disable-next-line no-unused-vars
  setActiveTab: (tab: 'all' | 'active' | 'archived' | 'shared') => void;
  selectedProject?: string;
  // eslint-disable-next-line no-unused-vars
  setSelectedProject?: (projectId: string) => void;
  projects?: Project[];
  showNewButtons?: boolean;
  // eslint-disable-next-line no-unused-vars
  setShowNewButtons?: (show: boolean) => void;
  onNewDocument?: () => void;
  onNewProject?: () => void;
  currentFolderId?: string | null;
}

export interface RepeatedField {
  placeholder: string;
  templates: string[]; // template names that share this field
  commonValue?: string;
}

export interface RepeatedFieldsState {
  hasRepeatedFields: boolean;
  fields: RepeatedField[];
  showCommonForm: boolean;
  commonData: Record<string, string>;
  userChoice: 'consolidate' | 'separate' | null;
  initialData?: {
    common: Record<string, string>;
    documents: Record<string, Record<string, string>>;
  };
}

// Interface for tracking individual document states
export interface DocumentProcessingState {
  document: SourceDocument;
  isSelected: boolean;
  placeholders: string[];
  placeholderMeta: PlaceholderFieldMeta[] | null;
  placeholderData: Record<string, string>;
  showForm: boolean;
  isExtracting: boolean;
  formData: DocumentFormData;
  isCompleted: boolean;
  initialData?: Record<string, string>;
  hasError?: boolean;
}