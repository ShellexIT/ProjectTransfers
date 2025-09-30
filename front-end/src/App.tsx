import { useState, useEffect } from 'react';
import { 
  FileText, Zap, Shield, 
  Moon, Sun, ChevronRight, Clock, 
  BarChart3, ArrowUpRight,
  FileSearch, Bot, Layers, Sparkles, Database,
  Activity, Globe, Lock, Award, Settings
} from 'lucide-react';
import {  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts';


const fontLink = document.createElement('link');
fontLink.href = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500;600;700;800&family=Playfair+Display:wght@400;700;900&family=Source+Code+Pro:wght@400;500;600&display=swap';
fontLink.rel = 'stylesheet';
document.head.appendChild(fontLink);

const App = () => {
  const [isDark, setIsDark] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [animatedStats, setAnimatedStats] = useState({
    documents: 0,
    automation: 0,
    accuracy: 0,
    time: 0
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  // Animate stats on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      setAnimatedStats({
        documents: 24537,
        automation: 94,
        accuracy: 99.8,
        time: 72
      });
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  // Chart data
  const performanceData = [
    { month: 'Jan', documents: 2400, automated: 2100, accuracy: 98 },
    { month: 'Feb', documents: 3200, automated: 2900, accuracy: 98.5 },
    { month: 'Mar', documents: 4100, automated: 3800, accuracy: 99 },
    { month: 'Apr', documents: 3800, automated: 3600, accuracy: 99.2 },
    { month: 'May', documents: 4500, automated: 4300, accuracy: 99.5 },
    { month: 'Jun', documents: 5200, automated: 5000, accuracy: 99.8 }
  ];

  const documentTypes = [
    { name: 'Contracts', value: 35, color: 'var(--chart-1)' },
    { name: 'Invoices', value: 28, color: 'var(--chart-2)' },
    { name: 'Reports', value: 22, color: 'var(--chart-3)' },
    { name: 'Legal', value: 15, color: 'var(--chart-4)' }
  ];

  const radarData = [
    { subject: 'Speed', A: 95, fullMark: 100 },
    { subject: 'Accuracy', A: 99, fullMark: 100 },
    { subject: 'Volume', A: 88, fullMark: 100 },
    { subject: 'Complexity', A: 92, fullMark: 100 },
    { subject: 'Integration', A: 85, fullMark: 100 },
    { subject: 'Security', A: 98, fullMark: 100 }
  ];

  const timelineData = [
    { time: '00:00', processing: 120, completed: 100 },
    { time: '04:00', processing: 80, completed: 70 },
    { time: '08:00', processing: 320, completed: 290 },
    { time: '12:00', processing: 450, completed: 420 },
    { time: '16:00', processing: 380, completed: 350 },
    { time: '20:00', processing: 220, completed: 200 }
  ];

  return (
    <div className="min-h-screen transition-colors duration-500" style={{ 
      backgroundColor: 'var(--background)',
      color: 'var(--foreground)',
      fontFamily: 'var(--font-sans)'
    }}>

      <nav className="sticky top-0 z-50 backdrop-blur-lg border-b" style={{ 
        borderColor: 'var(--border)',
        backgroundColor: isDark ? 'rgba(35, 39, 47, 0.8)' : 'rgba(255, 255, 255, 0.8)'
      }}>
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center animate-pulse" style={{ 
                  background: 'linear-gradient(135deg, var(--primary), var(--accent))',
                  boxShadow: 'var(--shadow-lg)'
                }}>
                  <FileText size={24} color="white" />
                </div>
                <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full animate-pulse" style={{
                  backgroundColor: 'var(--chart-2)',
                  boxShadow: '0 0 10px var(--chart-2)'
                }}></div>
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight" style={{ 
                  fontFamily: 'var(--font-serif)',
                  letterSpacing: 'var(--tracking-tight)'
                }}>
                  Shellex
                </h1>
                <p className="text-xs uppercase tracking-widest" style={{
                  color: 'var(--muted-foreground)',
                  letterSpacing: '0.15em'
                }}>
                  Document Automation
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-6">
              <div className="hidden md:flex items-center gap-6">
                <button className="text-sm font-medium hover:opacity-80 transition-opacity">Solutions</button>
                <button className="text-sm font-medium hover:opacity-80 transition-opacity">Analytics</button>
                <button className="text-sm font-medium hover:opacity-80 transition-opacity">Enterprise</button>
              </div>
              
              <div className="flex items-center gap-3">
                <button className="p-2 rounded-lg hover:opacity-80 transition-all" style={{
                  backgroundColor: 'var(--muted)',
                  color: 'var(--muted-foreground)'
                }}>
                  <Settings size={18} />
                </button>
                <button
                  onClick={() => setIsDark(!isDark)}
                  className="p-2 rounded-lg transition-all duration-300 hover:scale-105"
                  style={{ 
                    backgroundColor: 'var(--secondary)',
                    color: 'var(--secondary-foreground)',
                    boxShadow: 'var(--shadow-md)'
                  }}
                >
                  {isDark ? <Sun size={18} /> : <Moon size={18} />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </nav>


      <section className="px-6 pt-12 pb-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { 
                label: 'Documents Processed', 
                value: animatedStats.documents.toLocaleString(), 
                icon: FileText, 
                change: '+12.5%',
                color: 'var(--primary)'
              },
              { 
                label: 'Automation Rate', 
                value: `${animatedStats.automation}%`, 
                icon: Bot, 
                change: '+5.2%',
                color: 'var(--chart-1)'
              },
              { 
                label: 'Accuracy Score', 
                value: `${animatedStats.accuracy}%`, 
                icon: Shield, 
                change: '+0.8%',
                color: 'var(--chart-2)'
              },
              { 
                label: 'Time Saved', 
                value: `${animatedStats.time}h`, 
                icon: Clock, 
                change: '+18.3%',
                color: 'var(--chart-3)'
              }
            ].map((stat, i) => (
              <div 
                key={i}
                className="group relative overflow-hidden p-6 rounded-2xl transition-all duration-500 hover:scale-105"
                style={{ 
                  backgroundColor: 'var(--card)',
                  border: '1px solid var(--border)',
                  boxShadow: 'var(--shadow-lg)'
                }}
              >
                <div className="absolute top-0 right-0 w-32 h-32 opacity-10" style={{
                  background: `radial-gradient(circle, ${stat.color}, transparent)`,
                  transform: 'translate(30%, -30%)'
                }}></div>
                
                <div className="flex items-start justify-between mb-4">
                  <div className="p-3 rounded-xl" style={{ 
                    backgroundColor: stat.color,
                    color: 'white',
                    boxShadow: `0 8px 20px ${stat.color}40`
                  }}>
                    <stat.icon size={20} />
                  </div>
                  <span className="text-xs font-semibold px-2 py-1 rounded-full" style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-foreground)'
                  }}>
                    {stat.change}
                  </span>
                </div>
                
                <div className="space-y-1">
                  <h3 className="text-3xl font-bold transition-all duration-300" style={{
                    fontFamily: 'Montserrat, var(--font-sans)',
                    letterSpacing: 'var(--tracking-tight)'
                  }}>
                    {stat.value}
                  </h3>
                  <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>
                    {stat.label}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>


      <section className="px-6 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8">
            <h2 className="text-3xl font-bold mb-2" style={{ 
              fontFamily: 'var(--font-sans)',
              letterSpacing: 'var(--tracking-normal)'
            }}>
              Real-Time Analytics Dashboard
            </h2>
            <p style={{ color: 'var(--muted-foreground)' }}>
              Monitor your document processing performance and automation metrics
            </p>
          </div>


          <div className="flex gap-2 mb-8 p-1 rounded-xl" style={{ 
            backgroundColor: 'var(--muted)',
            width: 'fit-content'
          }}>
            {['overview', 'performance', 'distribution'].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className="px-6 py-2 rounded-lg font-medium text-sm capitalize transition-all duration-300"
                style={{
                  backgroundColor: activeTab === tab ? 'var(--background)' : 'transparent',
                  color: activeTab === tab ? 'var(--foreground)' : 'var(--muted-foreground)',
                  boxShadow: activeTab === tab ? 'var(--shadow-sm)' : 'none'
                }}
              >
                {tab}
              </button>
            ))}
          </div>


          <div className="grid lg:grid-cols-2 gap-6">

            <div className="p-6 rounded-2xl" style={{ 
              backgroundColor: 'var(--card)',
              border: '1px solid var(--border)',
              boxShadow: 'var(--shadow-xl)'
            }}>
              <h3 className="text-lg font-semibold mb-6 flex items-center gap-2">
                <Activity size={18} style={{ color: 'var(--primary)' }} />
                Processing Trend
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={performanceData}>
                  <defs>
                    <linearGradient id="colorDocuments" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="var(--primary)" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorAutomated" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--chart-2)" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="var(--chart-2)" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.3} />
                  <XAxis dataKey="month" stroke="var(--muted-foreground)" fontSize={12} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={12} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'var(--popover)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      color: 'var(--popover-foreground)'
                    }}
                  />
                  <Area type="monotone" dataKey="documents" stroke="var(--primary)" fillOpacity={1} fill="url(#colorDocuments)" strokeWidth={2} />
                  <Area type="monotone" dataKey="automated" stroke="var(--chart-2)" fillOpacity={1} fill="url(#colorAutomated)" strokeWidth={2} />
                  <Legend />
                </AreaChart>
              </ResponsiveContainer>
            </div>


            <div className="p-6 rounded-2xl" style={{ 
              backgroundColor: 'var(--card)',
              border: '1px solid var(--border)',
              boxShadow: 'var(--shadow-xl)'
            }}>
              <h3 className="text-lg font-semibold mb-6 flex items-center gap-2">
                <Layers size={18} style={{ color: 'var(--chart-1)' }} />
                Document Distribution
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={documentTypes}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {documentTypes.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'var(--popover)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      color: 'var(--popover-foreground)'
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>


            <div className="p-6 rounded-2xl" style={{ 
              backgroundColor: 'var(--card)',
              border: '1px solid var(--border)',
              boxShadow: 'var(--shadow-xl)'
            }}>
              <h3 className="text-lg font-semibold mb-6 flex items-center gap-2">
                <Sparkles size={18} style={{ color: 'var(--accent)' }} />
                Performance Metrics
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="var(--border)" />
                  <PolarAngleAxis dataKey="subject" stroke="var(--muted-foreground)" fontSize={12} />
                  <PolarRadiusAxis angle={90} domain={[0, 100]} stroke="var(--muted-foreground)" fontSize={10} />
                  <Radar name="Score" dataKey="A" stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.3} strokeWidth={2} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'var(--popover)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      color: 'var(--popover-foreground)'
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>


            <div className="p-6 rounded-2xl" style={{ 
              backgroundColor: 'var(--card)',
              border: '1px solid var(--border)',
              boxShadow: 'var(--shadow-xl)'
            }}>
              <h3 className="text-lg font-semibold mb-6 flex items-center gap-2">
                <BarChart3 size={18} style={{ color: 'var(--chart-3)' }} />
                Hourly Processing
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={timelineData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.3} />
                  <XAxis dataKey="time" stroke="var(--muted-foreground)" fontSize={12} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={12} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'var(--popover)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      color: 'var(--popover-foreground)'
                    }}
                  />
                  <Bar dataKey="processing" fill="var(--chart-3)" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="completed" fill="var(--chart-4)" radius={[8, 8, 0, 0]} />
                  <Legend />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>


      <section className="px-6 py-16">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold mb-4" style={{ 
              fontFamily: 'Playfair Display, var(--font-serif)',
              letterSpacing: 'var(--tracking-tight)'
            }}>
              Enterprise-Grade Automation
            </h2>
            <p className="text-xl" style={{ color: 'var(--muted-foreground)' }}>
              Powered by advanced AI and machine learning algorithms
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: FileSearch,
                title: 'Intelligent OCR',
                description: 'Extract text from any document format with 99.9% accuracy',
                gradient: 'linear-gradient(135deg, var(--primary), var(--chart-1))'
              },
              {
                icon: Bot,
                title: 'AI Classification',
                description: 'Automatically categorize and route documents based on content',
                gradient: 'linear-gradient(135deg, var(--chart-2), var(--accent))'
              },
              {
                icon: Database,
                title: 'Data Extraction',
                description: 'Pull structured data from unstructured documents instantly',
                gradient: 'linear-gradient(135deg, var(--chart-3), var(--chart-4))'
              },
              {
                icon: Lock,
                title: 'Secure Processing',
                description: 'Bank-level encryption for all document processing workflows',
                gradient: 'linear-gradient(135deg, var(--destructive), var(--chart-1))'
              },
              {
                icon: Globe,
                title: 'Global Scale',
                description: 'Process millions of documents across multiple languages',
                gradient: 'linear-gradient(135deg, var(--chart-4), var(--primary))'
              },
              {
                icon: Zap,
                title: 'Real-Time API',
                description: 'Integrate with your existing systems via RESTful APIs',
                gradient: 'linear-gradient(135deg, var(--accent), var(--chart-2))'
              }
            ].map((feature, i) => (
              <div 
                key={i}
                className="group relative p-8 rounded-2xl transition-all duration-500 hover:scale-105 overflow-hidden"
                style={{ 
                  backgroundColor: 'var(--card)',
                  border: '1px solid var(--border)',
                  boxShadow: 'var(--shadow-lg)'
                }}
              >
                <div 
                  className="absolute inset-0 opacity-0 group-hover:opacity-10 transition-opacity duration-500"
                  style={{ background: feature.gradient }}
                ></div>
                
                <div className="relative z-10">
                  <div 
                    className="w-14 h-14 rounded-xl flex items-center justify-center mb-4"
                    style={{ 
                      background: feature.gradient,
                      boxShadow: 'var(--shadow-md)'
                    }}
                  >
                    <feature.icon size={24} color="white" />
                  </div>
                  
                  <h3 className="text-xl font-semibold mb-3" style={{
                    fontFamily: 'Montserrat, var(--font-sans)'
                  }}>
                    {feature.title}
                  </h3>
                  
                  <p style={{ 
                    color: 'var(--muted-foreground)',
                    lineHeight: '1.6'
                  }}>
                    {feature.description}
                  </p>
                  
                  <button className="mt-4 flex items-center gap-1 text-sm font-medium" style={{
                    color: 'var(--primary)'
                  }}>
                    Learn more <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>


      <section className="px-6 py-20">
        <div className="max-w-4xl mx-auto text-center">
          <div className="p-12 rounded-3xl relative overflow-hidden" style={{
            background: 'linear-gradient(135deg, var(--primary), var(--accent))',
            boxShadow: 'var(--shadow-2xl)'
          }}>
            <div className="absolute inset-0 opacity-20">
              <div className="absolute top-10 left-10 w-64 h-64 rounded-full" style={{
                background: 'radial-gradient(circle, white, transparent)'
              }}></div>
              <div className="absolute bottom-10 right-10 w-96 h-96 rounded-full" style={{
                background: 'radial-gradient(circle, white, transparent)'
              }}></div>
            </div>
            
            <div className="relative z-10">
              <h2 className="text-4xl md:text-5xl font-bold mb-6 text-white" style={{
                fontFamily: 'Playfair Display, var(--font-serif)',
                letterSpacing: 'var(--tracking-tight)'
              }}>
                Ready to Transform Your Document Workflow?
              </h2>
              
              <p className="text-xl mb-8 text-white/90">
                Join thousands of enterprises automating their document processing with Shellex
              </p>
              
              <div className="flex gap-4 justify-center">
                <button className="px-8 py-4 rounded-xl font-semibold bg-white transition-all duration-300 hover:scale-105 flex items-center gap-2" style={{
                  color: 'var(--primary)',
                  boxShadow: 'var(--shadow-xl)'
                }}>
                  Start Free Trial <ArrowUpRight size={18} />
                </button>
                <button className="px-8 py-4 rounded-xl font-semibold border-2 border-white text-white transition-all duration-300 hover:bg-white/10">
                  Schedule Demo
                </button>
              </div>
              
              <div className="flex justify-center gap-8 mt-10">
                {[
                  { icon: Award, text: 'SOC 2 Certified' },
                  { icon: Shield, text: 'GDPR Compliant' },
                  { icon: Lock, text: 'ISO 27001' }
                ].map((badge, i) => (
                  <div key={i} className="flex items-center gap-2 text-white/80">
                    <badge.icon size={18} />
                    <span className="text-sm font-medium">{badge.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>


      <footer className="px-6 py-12 border-t" style={{ 
        borderColor: 'var(--border)',
        backgroundColor: 'var(--card)'
      }}>
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{
                  background: 'linear-gradient(135deg, var(--primary), var(--accent))'
                }}>
                  <FileText size={20} color="white" />
                </div>
                <span className="text-xl font-bold" style={{
                  fontFamily: 'Playfair Display, var(--font-serif)'
                }}>
                  Shellex
                </span>
              </div>
              <p className="text-sm" style={{ color: 'var(--muted-foreground)' }}>
                Next-generation document automation platform for modern enterprises
              </p>
            </div>
            
            {[
              { title: 'Product', items: ['Features', 'Pricing', 'API Docs', 'Integration'] },
              { title: 'Company', items: ['About', 'Blog', 'Careers', 'Partners'] },
              { title: 'Support', items: ['Help Center', 'Contact', 'Status', 'Security'] }
            ].map((col, i) => (
              <div key={i}>
                <h4 className="font-semibold mb-4">{col.title}</h4>
                <ul className="space-y-2">
                  {col.items.map((item, j) => (
                    <li key={j}>
                      <button className="text-sm hover:opacity-80 transition-opacity" style={{
                        color: 'var(--muted-foreground)'
                      }}>
                        {item}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          
          <div className="pt-8 border-t text-center" style={{ borderColor: 'var(--border)' }}>
            <p className="text-sm" style={{ 
              color: 'var(--muted-foreground)',
              fontFamily: 'Source Code Pro, var(--font-mono)',
              letterSpacing: 'var(--tracking-wide)'
            }}>
              © 2025 Shellex Document Automation. All rights reserved. • {isDark ? 'Dark' : 'Light'} Mode
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;