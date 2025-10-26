export interface DocumentFormData {
  fileName: string;
  fileType: string;
  documentType: string; 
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
  createdAt: Date;
}

export interface DocumentSelectionFormProps {
  onNext: (sourceDocument: SourceDocument) => void; 
  onCancel: () => void;
  formData: DocumentFormData;
  setFormData: (data: DocumentFormData) => void;
}

export interface DocumentListProps {
  documents: GeneratedDocument[]; 
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  selectedFileType: string;
  setSelectedFileType: (type: string) => void;
  activeTab: 'all' | 'active' | 'archived';
  setActiveTab: (tab: 'all' | 'active' | 'archived') => void;
  onNewDocument: () => void;
  onDownload: (document: GeneratedDocument) => void; 
}

export interface FilterBarProps {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  selectedFileType: string;
  setSelectedFileType: (type: string) => void;
  activeTab: 'all' | 'active' | 'archived';
  setActiveTab: (tab: 'all' | 'active' | 'archived') => void;
}

export interface FieldConfig {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'date' | 'select';
  required: boolean;
  options?: string[];
}