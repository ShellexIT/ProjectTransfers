import React, { useState } from 'react';

interface DynamicPlaceholderFormProps {
  placeholders: string[];
  // eslint-disable-next-line no-unused-vars
  onSubmit: (data: Record<string, string>) => void;
  onCancel: () => void;
  templateName: string;
  isSubmitting?: boolean;
}

const DynamicPlaceholderForm: React.FC<DynamicPlaceholderFormProps> = ({
  placeholders,
  onSubmit,
  onCancel,
  templateName,
  isSubmitting = false
}) => {
  // Initialize form data with empty strings for each placeholder
  const [formData, setFormData] = useState<Record<string, string>>(() => {
    const initialData: Record<string, string> = {};
    placeholders.forEach(placeholder => {
      initialData[placeholder] = '';
    });
    return initialData;
  });

  const handleChange = (placeholder: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [placeholder]: value
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate that all fields are filled
    const emptyFields = placeholders.filter(placeholder => !formData[placeholder]?.trim());
    
    if (emptyFields.length > 0) {
      alert(`Please fill in all required fields: ${emptyFields.join(', ')}`);
      return;
    }
    
    onSubmit(formData);
  };

  // Helper function to format placeholder name for display
  const formatPlaceholderLabel = (placeholder: string): string => {
    // Convert snake_case or camelCase to Title Case
    return placeholder
      .replace(/_/g, ' ')
      .replace(/([A-Z])/g, ' $1')
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ')
      .trim();
  };

  // Helper function to determine input type based on placeholder name
  const getInputType = (placeholder: string): string => {
    const lowerPlaceholder = placeholder.toLowerCase();
    
    if (lowerPlaceholder.includes('email')) return 'email';
    if (lowerPlaceholder.includes('phone') || lowerPlaceholder.includes('tel')) return 'tel';
    if (lowerPlaceholder.includes('date')) return 'date';
    if (lowerPlaceholder.includes('number') || lowerPlaceholder.includes('amount') || lowerPlaceholder.includes('price')) return 'number';
    if (lowerPlaceholder.includes('url') || lowerPlaceholder.includes('website')) return 'url';
    
    return 'text';
  };

  // Helper function to determine if field should be textarea
  const shouldUseTextarea = (placeholder: string): boolean => {
    const lowerPlaceholder = placeholder.toLowerCase();
    return lowerPlaceholder.includes('description') || 
           lowerPlaceholder.includes('address') || 
           lowerPlaceholder.includes('notes') ||
           lowerPlaceholder.includes('comments');
  };

  return (
    <div className="w-full bg-white rounded-lg shadow-lg border border-gray-200 p-6" style={{ fontFamily: 'Inter, sans-serif' }}>
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Fill Template Data</h2>
        <p className="text-sm text-gray-600">
          Template: <span className="font-medium text-gray-900">{templateName}</span>
        </p>
        <p className="text-sm text-gray-500 mt-1">
          Please fill in all {placeholders.length} field{placeholders.length !== 1 ? 's' : ''} to generate your document
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Dynamic Form Fields */}
        <div className="space-y-4 mb-6">
          {placeholders.map((placeholder) => (
            <div key={placeholder} className="form-group">
              <label 
                htmlFor={`field-${placeholder}`}
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                {formatPlaceholderLabel(placeholder)}
                <span className="text-red-500 ml-1">*</span>
              </label>
              
              {shouldUseTextarea(placeholder) ? (
                <textarea
                  id={`field-${placeholder}`}
                  value={formData[placeholder]}
                  onChange={(e) => handleChange(placeholder, e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white resize-y min-h-[80px]"
                  placeholder={`Enter ${formatPlaceholderLabel(placeholder).toLowerCase()}`}
                  required
                />
              ) : (
                <input
                  id={`field-${placeholder}`}
                  type={getInputType(placeholder)}
                  value={formData[placeholder]}
                  onChange={(e) => handleChange(placeholder, e.target.value)}
                  className="w-full h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                  placeholder={`Enter ${formatPlaceholderLabel(placeholder).toLowerCase()}`}
                  required
                />
              )}
              
              {/* Show placeholder name as helper text */}
              <p className="text-xs text-gray-500 mt-1">
                Placeholder: <code className="bg-gray-100 px-1 py-0.5 rounded">${'{' + placeholder + '}'}</code>
              </p>
            </div>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-end border-t border-gray-200 pt-6">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="w-full sm:w-48 h-10 border border-gray-300 rounded-lg bg-white text-gray-700 font-medium hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-48 h-10 bg-[#9B9A30] text-white rounded-lg font-medium hover:opacity-90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                Generating...
              </>
            ) : (
              'Generate Document'
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default DynamicPlaceholderForm;