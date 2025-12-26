import React, { useState } from 'react';
import type { RepeatedField } from '../../types/document';

interface CommonFieldsFormProps {
  repeatedFields: RepeatedField[];
  // eslint-disable-next-line no-unused-vars
  onSubmit: (data: Record<string, string>) => void;
  onCancel: () => void;
  templateNames: string[];
  currentUserName?: string;
}

// Helper functions for form fields
const getInputType = (placeholder: string): string => {
  const lowerPlaceholder = placeholder.toLowerCase();

  if (lowerPlaceholder.includes('email')) return 'email';
  if (lowerPlaceholder.includes('phone') || lowerPlaceholder.includes('tel')) return 'tel';
  if (lowerPlaceholder.includes('date')) return 'date';
  if (lowerPlaceholder.includes('number') || lowerPlaceholder.includes('amount') || lowerPlaceholder.includes('price')) return 'number';
  if (lowerPlaceholder.includes('url') || lowerPlaceholder.includes('website')) return 'url';

  return 'text';
};

const shouldUseTextarea = (placeholder: string): boolean => {
  const lowerPlaceholder = placeholder.toLowerCase();
  return lowerPlaceholder.includes('description') ||
    lowerPlaceholder.includes('address') ||
    lowerPlaceholder.includes('notes') ||
    lowerPlaceholder.includes('comments');
};

const formatPlaceholderLabel = (placeholder: string): string => {
  return placeholder
    .replace(/_/g, ' ')
    .replace(/([A-Z])/g, ' $1')
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
    .trim();
};

const CommonFieldsForm: React.FC<CommonFieldsFormProps> = ({
  repeatedFields,
  onSubmit,
  onCancel,
  templateNames,
  currentUserName
}) => {
  const [formData, setFormData] = useState<Record<string, string>>(() => {
    const initialData: Record<string, string> = {};

    // Auto-populate with current user name for creator fields
    repeatedFields.forEach(field => {
      const lowerField = field.placeholder.toLowerCase();
      if (currentUserName && (lowerField.includes('creator') || lowerField.includes('author'))) {
        initialData[field.placeholder] = currentUserName;
      } else {
        initialData[field.placeholder] = '';
      }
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
    const emptyFields = repeatedFields.filter(field => !formData[field.placeholder]?.trim());

    if (emptyFields.length > 0) {
      alert(`Please fill in all required fields: ${emptyFields.map(f => f.placeholder).join(', ')}`);
      return;
    }

    onSubmit(formData);
  };

  return (
    <div className="w-full bg-white rounded-lg shadow-lg border border-gray-200 p-6" style={{ fontFamily: 'Inter, sans-serif' }}>
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Common Fields</h2>
        <p className="text-sm text-gray-600">
          These fields appear in multiple templates. Fill them once and they'll be applied to all selected templates.
        </p>
        <div className="mt-3 p-3 bg-gray-50 border border-gray-200 rounded-lg">
          <p className="text-sm text-gray-800 font-medium">Templates affected:</p>
          <ul className="text-sm text-gray-700 mt-1 list-disc list-inside">
            {templateNames.map(name => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Common Fields */}
        <div className="space-y-4 mb-6">
          {repeatedFields.map((field) => (
            <div key={field.placeholder} className="form-group">
              <label
                htmlFor={`field-${field.placeholder}`}
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                {formatPlaceholderLabel(field.placeholder)}
                <span className="text-red-500 ml-1">*</span>
              </label>

              {shouldUseTextarea(field.placeholder) ? (
                <textarea
                  id={`field-${field.placeholder}`}
                  value={formData[field.placeholder]}
                  onChange={(e) => handleChange(field.placeholder, e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white resize-y min-h-[80px]"
                  placeholder={`Enter ${formatPlaceholderLabel(field.placeholder).toLowerCase()}`}
                  required
                />
              ) : (
                <input
                  id={`field-${field.placeholder}`}
                  type={getInputType(field.placeholder)}
                  value={formData[field.placeholder]}
                  onChange={(e) => handleChange(field.placeholder, e.target.value)}
                  className="w-full h-10 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                  placeholder={`Enter ${formatPlaceholderLabel(field.placeholder).toLowerCase()}`}
                  required
                />
              )}

              {/* Show which templates use this field */}
              <p className="text-xs text-gray-500 mt-1">
                Used in: {field.templates.slice(0, 3).join(', ')}
                {field.templates.length > 3 && ` and ${field.templates.length - 3} more`}
              </p>
            </div>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-end border-t border-gray-200 pt-6">
          <button
            type="button"
            onClick={onCancel}
            className="w-full sm:w-48 h-10 border border-gray-300 rounded-lg bg-white text-gray-700 font-medium hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>

          <button
            type="submit"
            className="w-full sm:w-48 h-10 bg-[#9B9A30] text-white rounded-lg font-medium hover:opacity-90 transition-colors flex items-center justify-center gap-2"
          >
            Save Common Fields
          </button>
        </div>
      </form>
    </div>
  );
};

export default CommonFieldsForm;