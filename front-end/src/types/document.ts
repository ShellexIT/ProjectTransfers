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
  // eslint-disable-next-line no-unused-vars
  onNext: (sourceDocument: SourceDocument) => void; 
  onCancel: () => void;
  formData: DocumentFormData;
  // eslint-disable-next-line no-unused-vars
  setFormData: (formData: DocumentFormData) => void;
}

export interface DocumentListProps {
  documents: GeneratedDocument[]; 
  searchTerm: string;
  // eslint-disable-next-line no-unused-vars
  setSearchTerm: (term: string) => void;
  selectedFileType: string;
  // eslint-disable-next-line no-unused-vars
  setSelectedFileType: (type: string) => void;
  activeTab: 'all' | 'active' | 'archived';
  // eslint-disable-next-line no-unused-vars
  setActiveTab: (tab: 'all' | 'active' | 'archived') => void;
  onNewDocument: () => void;
  // eslint-disable-next-line no-unused-vars
  onDownload: (doc: GeneratedDocument) => void; 
}

export interface FilterBarProps {
  searchTerm: string;
  // eslint-disable-next-line no-unused-vars
  setSearchTerm: (term: string) => void;
  selectedFileType: string;
  // eslint-disable-next-line no-unused-vars
  setSelectedFileType: (type: string) => void;
  activeTab: 'all' | 'active' | 'archived';
  // eslint-disable-next-line no-unused-vars
  setActiveTab: (tab: 'all' | 'active' | 'archived') => void;
}

export interface FieldConfig {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'date' | 'select';
  required: boolean;
  options?: string[];
}