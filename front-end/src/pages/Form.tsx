import { useState, useEffect } from 'react';
import { useLoaderData } from 'react-router-dom';
import { useAuthContext, type User } from '../context/authContext';

const containerStyle = {
  minHeight: '100vh',
  display: 'flex',
  backgroundColor: 'var(--color-background)'
};

const sidebarStyle = {
  width: '260px',
  backgroundColor: 'var(--color-sidebar)',
  borderRight: '1px solid var(--color-sidebar-border)',
  padding: '1.5rem 1rem',
  display: 'flex',
  flexDirection: 'column' as const
};

const mainContentStyle = {
  flex: 1,
  padding: '2rem',
  overflowY: 'auto' as const
};

const headerStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '1rem',
  marginBottom: '2rem',
  paddingBottom: '1rem',
  borderBottom: '1px solid var(--color-border)'
};

const cardStyle = {
  backgroundColor: 'var(--color-card)',
  borderRadius: 'var(--radius-lg)',
  border: '1px solid var(--color-border)',
  padding: '2rem',
  maxWidth: '1200px'
};

const labelStyle = {
  display: 'block',
  fontSize: '0.875rem',
  fontWeight: '500',
  color: 'var(--color-foreground)',
  marginBottom: '0.5rem'
};

const inputStyle = {
  width: '100%',
  padding: '0.625rem 0.75rem',
  fontSize: '0.875rem',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--color-border)',
  backgroundColor: 'var(--color-input)',
  color: 'var(--color-foreground)',
  outline: 'none',
  transition: 'border-color 0.2s',
  fontFamily: 'var(--font-sans)'
};

const textareaStyle = {
  ...inputStyle,
  minHeight: '120px',
  resize: 'vertical' as const
};

const buttonStyle = {
  padding: '0.625rem 1.5rem',
  fontSize: '0.875rem',
  fontWeight: '500',
  borderRadius: 'var(--radius-md)',
  border: 'none',
  cursor: 'pointer',
  transition: 'opacity 0.2s',
  fontFamily: 'var(--font-sans)'
};

export function Form() {
  const userData = useLoaderData() as User;
  const { setUser } = useAuthContext();

  useEffect(() => {
    if (userData) {
      setUser(userData);
    }
  }, [userData, setUser]);

  const [activeMenu, setActiveMenu] = useState('my-documents');
  
  const [formData, setFormData] = useState({
    field1: '',
    field2: '',
    field3: '',
    field4: ''
  });

  const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);
  const [showAddressDropdown, setShowAddressDropdown] = useState(false);

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSaveDraft = () => {
    console.log('Saving draft:', formData);
    // Add your draft save logic here
  };

  const handleGenerateDocument = () => {
    console.log('Generating document:', formData);
    // Add your document generation logic here
  };

  const menuItems = [
    { id: 'dashboards', label: 'Dashboards', icon: '▦' },
    { id: 'templates', label: 'Templates', icon: '📄' },
    { id: 'my-documents', label: 'My Documents', icon: '📑' }
  ];

  return (
    <div style={containerStyle}>
      {/* Sidebar */}
      <aside style={sidebarStyle}>
        <div style={{ marginBottom: '2rem' }}>
          <h1 style={{
            fontSize: '1.25rem',
            fontWeight: 'bold',
            color: 'var(--color-sidebar-foreground)',
            fontFamily: 'var(--font-sans)'
          }}>
            (PROJECT NAME)
          </h1>
        </div>

        <button
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.625rem 1rem',
            backgroundColor: 'var(--color-sidebar-primary)',
            color: 'var(--color-sidebar-primary-foreground)',
            border: 'none',
            borderRadius: 'var(--radius-md)',
            cursor: 'pointer',
            fontSize: '0.875rem',
            fontWeight: '500',
            marginBottom: '1.5rem',
            width: '100%',
            fontFamily: 'var(--font-sans)'
          }}
        >
          <span>+</span>
          <span>New Document</span>
        </button>

        <div style={{
          padding: '0.5rem 0.75rem',
          marginBottom: '1rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          backgroundColor: 'rgba(255, 255, 255, 0.05)',
          borderRadius: 'var(--radius-md)',
          color: 'var(--color-sidebar-foreground)',
          fontSize: '0.875rem'
        }}>
          <span>🔍</span>
          <span>Search</span>
        </div>

        <div style={{ marginTop: '1rem' }}>
          <div style={{
            fontSize: '0.75rem',
            fontWeight: '600',
            color: 'var(--color-muted-foreground)',
            marginBottom: '0.5rem',
            textTransform: 'uppercase',
            letterSpacing: '0.05em'
          }}>
            MAIN MENU
          </div>
          {menuItems.map(item => (
            <button
              key={item.id}
              onClick={() => setActiveMenu(item.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.625rem 0.75rem',
                width: '100%',
                border: 'none',
                backgroundColor: activeMenu === item.id ? 'rgba(255, 255, 255, 0.1)' : 'transparent',
                color: 'var(--color-sidebar-foreground)',
                cursor: 'pointer',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.875rem',
                marginBottom: '0.25rem',
                textAlign: 'left',
                fontFamily: 'var(--font-sans)',
                transition: 'background-color 0.2s'
              }}
              onMouseEnter={(e) => {
                if (activeMenu !== item.id) {
                  e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)';
                }
              }}
              onMouseLeave={(e) => {
                if (activeMenu !== item.id) {
                  e.currentTarget.style.backgroundColor = 'transparent';
                }
              }}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </aside>

      {/* Main Content */}
      <main style={mainContentStyle}>
        <header style={headerStyle}>
          <button
            style={{
              padding: '0.5rem',
              border: '1px solid var(--color-border)',
              backgroundColor: 'var(--color-card)',
              borderRadius: 'var(--radius-md)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-foreground)'
            }}
          >
            ☰
          </button>
          <h2 style={{
            fontSize: '1.25rem',
            fontWeight: '600',
            color: 'var(--color-foreground)',
            margin: 0,
            fontFamily: 'var(--font-sans)'
          }}>
            File Name
          </h2>
          <button
            style={{
              padding: '0.5rem',
              border: 'none',
              backgroundColor: 'transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-foreground)',
              fontSize: '1.25rem'
            }}
          >
            ☆
          </button>
        </header>

        <div style={cardStyle}>
          <div style={{ marginBottom: '1.5rem' }}>
            <p style={{
              color: 'var(--color-muted-foreground)',
              fontSize: '0.875rem',
              margin: 0
            }}>
              Using Template 3
            </p>
          </div>

          <form style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div style={{ position: 'relative' }}>
              <label htmlFor="field1" style={labelStyle}>
                Company name
              </label>
              <input
                id="field1"
                type="text"
                placeholder="Company name"
                value={formData.field1}
                onChange={(e) => handleInputChange('field1', e.target.value)}
                onFocus={(e) => {
                  e.target.style.borderColor = 'var(--color-ring)';
                  setShowCompanyDropdown(true);
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = 'var(--color-border)';
                  setTimeout(() => setShowCompanyDropdown(false), 200);
                }}
                style={inputStyle}
              />
              {showCompanyDropdown && (
                <div style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  marginTop: '0.25rem',
                  backgroundColor: 'var(--color-card)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: 'var(--shadow-lg)',
                  zIndex: 10
                }}>
                  <button
                    type="button"
                    onClick={() => {
                      handleInputChange('field1', 'Shellex');
                      setShowCompanyDropdown(false);
                    }}
                    style={{
                      width: '100%',
                      padding: '0.625rem 0.75rem',
                      border: 'none',
                      backgroundColor: 'transparent',
                      color: 'var(--color-foreground)',
                      textAlign: 'left',
                      cursor: 'pointer',
                      fontSize: '0.875rem',
                      fontFamily: 'var(--font-sans)',
                      transition: 'background-color 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--color-muted)'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    Shellax
                  </button>
                </div>
              )}
            </div>

            <div style={{ position: 'relative' }}>
              <label htmlFor="field2" style={labelStyle}>
                Address
              </label>
              <input
                id="field2"
                type="text"
                placeholder="Address"
                value={formData.field2}
                onChange={(e) => handleInputChange('field2', e.target.value)}
                onFocus={(e) => {
                  e.target.style.borderColor = 'var(--color-ring)';
                  setShowAddressDropdown(true);
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = 'var(--color-border)';
                  setTimeout(() => setShowAddressDropdown(false), 200);
                }}
                style={inputStyle}
              />
              {showAddressDropdown && (
                <div style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  marginTop: '0.25rem',
                  backgroundColor: 'var(--color-card)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: 'var(--shadow-lg)',
                  zIndex: 10
                }}>
                  <button
                    type="button"
                    onClick={() => {
                      handleInputChange('field2', '123 street name');
                      setShowAddressDropdown(false);
                    }}
                    style={{
                      width: '100%',
                      padding: '0.625rem 0.75rem',
                      border: 'none',
                      backgroundColor: 'transparent',
                      color: 'var(--color-foreground)',
                      textAlign: 'left',
                      cursor: 'pointer',
                      fontSize: '0.875rem',
                      fontFamily: 'var(--font-sans)',
                      transition: 'background-color 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--color-muted)'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    123 street name
                  </button>
                </div>
              )}
            </div>

            <div>
              <label htmlFor="field3" style={labelStyle}>
                Info Field 3
              </label>
              <input
                id="field3"
                type="text"
                placeholder="Value"
                value={formData.field3}
                onChange={(e) => handleInputChange('field3', e.target.value)}
                style={inputStyle}
                onFocus={(e) => e.target.style.borderColor = 'var(--color-ring)'}
                onBlur={(e) => e.target.style.borderColor = 'var(--color-border)'}
              />
            </div>

            <div>
              <label htmlFor="field4" style={labelStyle}>
                Info Field 4
              </label>
              <textarea
                id="field4"
                placeholder="Value"
                value={formData.field4}
                onChange={(e) => handleInputChange('field4', e.target.value)}
                style={textareaStyle}
                onFocus={(e) => e.target.style.borderColor = 'var(--color-ring)'}
                onBlur={(e) => e.target.style.borderColor = 'var(--color-border)'}
              />
            </div>

            <div style={{
              display: 'flex',
              gap: '1rem',
              marginTop: '1rem'
            }}>
              <button
                type="button"
                onClick={handleSaveDraft}
                style={{
                  ...buttonStyle,
                  flex: 1,
                  backgroundColor: 'var(--color-card)',
                  color: 'var(--color-foreground)',
                  border: '1px solid var(--color-border)'
                }}
                onMouseEnter={(e) => e.currentTarget.style.opacity = '0.8'}
                onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
              >
                Save as draft
              </button>
              <button
                type="button"
                onClick={handleGenerateDocument}
                style={{
                  ...buttonStyle,
                  flex: 1,
                  backgroundColor: 'var(--color-foreground)',
                  color: 'var(--color-background)'
                }}
                onMouseEnter={(e) => e.currentTarget.style.opacity = '0.9'}
                onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
              >
                Generate document
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}