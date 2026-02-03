import Sidebar from '../components/ui/Sidebar';
import Header from '../components/ui/Header';
import { useLanguageContext } from '../context/LanguageContext';
import { useForm, ValidationError } from '@formspree/react';
import { 
  FileText, 
  FolderPlus, 
  Upload, 
  Edit3, 
  Share2, 
  Download,
  BookOpen,
  Zap,
  LifeBuoy
} from 'lucide-react';

export default function HelpPage() {
  const { t } = useLanguageContext();
  const [state, handleSubmit] = useForm("xgozdzyj");

  const getText = (key: string, fallback: string): string => {
    const translated = t(key);
    return translated === key ? fallback : translated;
  };

  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header location={getText('HelpPage.location', 'Help & Walkthrough')} />
        
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-5xl mx-auto p-8">
            {/* Page Header */}
            <div className="mb-8">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <LifeBuoy className="w-6 h-6 text-primary" />
                </div>
                <h1 className="text-3xl font-bold text-foreground">
                  {getText('HelpPage.title', 'Help & User Guide')}
                </h1>
              </div>
              <p className="text-muted-foreground ml-15">
                {getText('HelpPage.subtitle', 'Learn how to use Shellex Document Automation to streamline your document creation process.')}
              </p>
            </div>

            {/* Getting Started Section */}
            <section className="mb-12">
              <div className="flex items-center gap-2 mb-4">
                <Zap className="w-5 h-5 text-primary" />
                <h2 className="text-2xl font-semibold text-foreground">
                  {getText('HelpPage.getting_started.title', 'Getting Started')}
                </h2>
              </div>
              <div className="space-y-6">
                <div className="bg-card border border-border rounded-lg p-6">
                  <h3 className="text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">1</span>
                    {getText('HelpPage.getting_started.step1.title', 'Upload Your Template')}
                  </h3>
                  <p className="text-muted-foreground mb-3">
                    {getText('HelpPage.getting_started.step1.description', 'Start by uploading a Word document template (.docx) with placeholders in the format ${placeholder_name}.')}
                  </p>
                  <div className="bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded p-4 text-sm font-mono text-slate-900 dark:text-slate-100">
                    {getText('HelpPage.getting_started.step1.example', 'Example: "Dear ${client_name}, your project ${project_id} is ready."')}
                  </div>
                </div>

                <div className="bg-card border border-border rounded-lg p-6">
                  <h3 className="text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">2</span>
                    {getText('HelpPage.getting_started.step2.title', 'Create a Document')}
                  </h3>
                  <p className="text-muted-foreground">
                    {getText('HelpPage.getting_started.step2.description', 'Navigate to "My Documents", select a template, and fill in the form with your data. The system will generate your document automatically.')}
                  </p>
                </div>

                <div className="bg-card border border-border rounded-lg p-6">
                  <h3 className="text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">3</span>
                    {getText('HelpPage.getting_started.step3.title', 'Download & Share')}
                  </h3>
                  <p className="text-muted-foreground">
                    {getText('HelpPage.getting_started.step3.description', 'Download your completed document or share it directly with team members through the sharing feature.')}
                  </p>
                </div>
              </div>
            </section>

            {/* Features Overview Section */}
            <section className="mb-12">
              <div className="flex items-center gap-2 mb-4">
                <BookOpen className="w-5 h-5 text-primary" />
                <h2 className="text-2xl font-semibold text-foreground">
                  {getText('HelpPage.features.title', 'Key Features')}
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-card border border-border rounded-lg p-6">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <FileText className="w-5 h-5 text-primary" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground">
                      {getText('HelpPage.features.templates.title', 'Template Management')}
                    </h3>
                  </div>
                  <p className="text-muted-foreground text-sm">
                    {getText('HelpPage.features.templates.description', 'Upload, manage, and organize your document templates. Mark favorites for quick access and categorize by type (quotes, invoices, etc.).')}
                  </p>
                </div>

                <div className="bg-card border border-border rounded-lg p-6">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <FolderPlus className="w-5 h-5 text-primary" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground">
                      {getText('HelpPage.features.projects.title', 'Project Organization')}
                    </h3>
                  </div>
                  <p className="text-muted-foreground text-sm">
                    {getText('HelpPage.features.projects.description', 'Create projects to group related documents together. Keep your documents organized by client, project, or any custom structure.')}
                  </p>
                </div>

                <div className="bg-card border border-border rounded-lg p-6">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Edit3 className="w-5 h-5 text-primary" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground">
                      {getText('HelpPage.features.drafts.title', 'Auto-Save Drafts')}
                    </h3>
                  </div>
                  <p className="text-muted-foreground text-sm">
                    {getText('HelpPage.features.drafts.description', 'Never lose your work! The system automatically saves your progress as you fill in forms. Resume where you left off at any time.')}
                  </p>
                </div>

                <div className="bg-card border border-border rounded-lg p-6">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Share2 className="w-5 h-5 text-primary" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground">
                      {getText('HelpPage.features.sharing.title', 'Document Sharing')}
                    </h3>
                  </div>
                  <p className="text-muted-foreground text-sm">
                    {getText('HelpPage.features.sharing.description', 'Share documents with team members directly from the platform. Control access and collaborate efficiently.')}
                  </p>
                </div>

                <div className="bg-card border border-border rounded-lg p-6">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Upload className="w-5 h-5 text-primary" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground">
                      {getText('HelpPage.features.upload.title', 'File Management')}
                    </h3>
                  </div>
                  <p className="text-muted-foreground text-sm">
                    {getText('HelpPage.features.upload.description', 'Upload supporting files for your documents. Manage attachments and reference materials alongside your documents.')}
                  </p>
                </div>

                <div className="bg-card border border-border rounded-lg p-6">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Download className="w-5 h-5 text-primary" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground">
                      {getText('HelpPage.features.export.title', 'Multiple Export Formats')}
                    </h3>
                  </div>
                  <p className="text-muted-foreground text-sm">
                    {getText('HelpPage.features.export.description', 'Generate documents in various formats including DOCX and PDF. Download or share in the format that works best for your needs.')}
                  </p>
                </div>
              </div>
            </section>

            {/* Tips & Best Practices Section */}
            <section className="mb-12">
              <h2 className="text-2xl font-semibold text-foreground mb-4">
                {getText('HelpPage.tips.title', 'Tips & Best Practices')}
              </h2>
              <div className="bg-card border border-border rounded-lg p-6 space-y-4">
                <div className="flex gap-3">
                  <div className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-primary text-sm font-bold">
                    ✓
                  </div>
                  <div>
                    <h4 className="font-semibold text-foreground mb-1">
                      {getText('HelpPage.tips.tip1.title', 'Use Consistent Placeholder Names')}
                    </h4>
                    <p className="text-muted-foreground text-sm">
                      {getText('HelpPage.tips.tip1.description', 'When creating templates, use clear and consistent placeholder names across all your documents. This makes form filling more intuitive.')}
                    </p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-primary text-sm font-bold">
                    ✓
                  </div>
                  <div>
                    <h4 className="font-semibold text-foreground mb-1">
                      {getText('HelpPage.tips.tip2.title', 'Organize with Projects')}
                    </h4>
                    <p className="text-muted-foreground text-sm">
                      {getText('HelpPage.tips.tip2.description', 'Create projects for different clients or initiatives. This keeps your workspace organized and makes it easier to find related documents.')}
                    </p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-primary text-sm font-bold">
                    ✓
                  </div>
                  <div>
                    <h4 className="font-semibold text-foreground mb-1">
                      {getText('HelpPage.tips.tip3.title', 'Favorite Your Most-Used Templates')}
                    </h4>
                    <p className="text-muted-foreground text-sm">
                      {getText('HelpPage.tips.tip3.description', 'Mark frequently used templates as favorites for quick access from the Templates page.')}
                    </p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-primary text-sm font-bold">
                    ✓
                  </div>
                  <div>
                    <h4 className="font-semibold text-foreground mb-1">
                      {getText('HelpPage.tips.tip4.title', 'Regular Backups')}
                    </h4>
                    <p className="text-muted-foreground text-sm">
                      {getText('HelpPage.tips.tip4.description', 'While the system auto-saves your work, consider downloading important documents periodically as a backup.')}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Troubleshooting Section */}
            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-foreground mb-4">
                {getText('HelpPage.troubleshooting.title', 'Troubleshooting')}
              </h2>
              <div className="space-y-4">
                <details className="bg-card border border-border rounded-lg">
                  <summary className="p-4 cursor-pointer font-semibold text-foreground hover:bg-muted/50 transition-colors rounded-lg">
                    {getText('HelpPage.troubleshooting.q1.question', 'Why are my placeholders not being replaced?')}
                  </summary>
                  <div className="px-4 pb-4 text-muted-foreground text-sm">
                    {getText('HelpPage.troubleshooting.q1.answer', 'Ensure your placeholders in the template use the correct format: {{placeholder_name}} with double curly braces and no spaces. The placeholder names must match exactly with the form fields.')}
                  </div>
                </details>

                <details className="bg-card border border-border rounded-lg">
                  <summary className="p-4 cursor-pointer font-semibold text-foreground hover:bg-muted/50 transition-colors rounded-lg">
                    {getText('HelpPage.troubleshooting.q2.question', 'How do I recover a lost draft?')}
                  </summary>
                  <div className="px-4 pb-4 text-muted-foreground text-sm">
                    {getText('HelpPage.troubleshooting.q2.answer', 'Navigate to the Dashboard and check the "Continue where you left off" section. All your auto-saved drafts are stored there. Click on a draft to resume editing.')}
                  </div>
                </details>

                <details className="bg-card border border-border rounded-lg">
                  <summary className="p-4 cursor-pointer font-semibold text-foreground hover:bg-muted/50 transition-colors rounded-lg">
                    {getText('HelpPage.troubleshooting.q3.question', 'The document generation is taking too long')}
                  </summary>
                  <div className="px-4 pb-4 text-muted-foreground text-sm">
                    {getText('HelpPage.troubleshooting.q3.answer', 'Large templates or complex documents may take a few moments to process. If it takes more than 30 seconds, try refreshing the page and attempting again. Check your internet connection as well.')}
                  </div>
                </details>

                <details className="bg-card border border-border rounded-lg">
                  <summary className="p-4 cursor-pointer font-semibold text-foreground hover:bg-muted/50 transition-colors rounded-lg">
                    {getText('HelpPage.troubleshooting.q4.question', 'How do I delete a document or template?')}
                  </summary>
                  <div className="px-4 pb-4 text-muted-foreground text-sm">
                    {getText('HelpPage.troubleshooting.q4.answer', 'Navigate to "My Documents" or "Templates" page, find the item you want to delete, and click on the delete icon (trash can). Confirm the deletion when prompted. Note: This action cannot be undone.')}
                  </div>
                </details>

                <details className="bg-card border border-border rounded-lg">
                  <summary className="p-4 cursor-pointer font-semibold text-foreground hover:bg-muted/50 transition-colors rounded-lg">
                    {getText('HelpPage.troubleshooting.q5.question', 'Can I use images in my templates?')}
                  </summary>
                  <div className="px-4 pb-4 text-muted-foreground text-sm">
                    {getText('HelpPage.troubleshooting.q5.answer', 'Yes, you can include images in your Word templates. Images embedded in the template will be preserved in the generated documents. However, dynamic image placeholders are not currently supported.')}
                  </div>
                </details>
              </div>
            </section>

            {/* Need More Help Section */}
            <section className="bg-primary/5 border border-primary/20 rounded-lg p-6">
              <div className="flex items-center justify-center gap-3 mb-3">
                <LifeBuoy className="w-12 h-12 text-primary" />
                <h3 className="text-xl font-semibold text-foreground">
                  {getText('HelpPage.support.title', 'Need More Help?')}
                </h3>
              </div>
              <p className="text-muted-foreground mb-6 text-center">
                {getText('HelpPage.support.description', 'If you couldn\'t find the answer to your question, our support team is here to help.')}
              </p>

              {state.succeeded ? (
                <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4 text-center">
                  <p className="text-green-700 dark:text-green-300 font-medium">
                    {getText('HelpPage.support.contact_form.success_message', 'Thank you for contacting us! We\'ll get back to you soon.')}
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="max-w-2xl mx-auto space-y-4">
                  {/* Name Field */}
                  <div>
                    <label htmlFor="name" className="block text-sm font-medium text-foreground mb-1">
                      {getText('HelpPage.support.contact_form.name_label', 'Your Name')}
                    </label>
                    <input
                      id="name"
                      type="text"
                      name="name"
                      required
                      placeholder={getText('HelpPage.support.contact_form.name_placeholder', 'John Doe')}
                      className="w-full px-4 py-2 border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                    />
                    <ValidationError 
                      prefix="Name" 
                      field="name"
                      errors={state.errors}
                      className="text-red-500 text-sm mt-1"
                    />
                  </div>

                  {/* Email Field */}
                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-foreground mb-1">
                      {getText('HelpPage.support.contact_form.email_label', 'Email Address')}
                    </label>
                    <input
                      id="email"
                      type="email" 
                      name="email"
                      required
                      placeholder={getText('HelpPage.support.contact_form.email_placeholder', 'your.email@example.com')}
                      className="w-full px-4 py-2 border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                    />
                    <ValidationError 
                      prefix="Email" 
                      field="email"
                      errors={state.errors}
                      className="text-red-500 text-sm mt-1"
                    />
                  </div>

                  {/* Message Field */}
                  <div>
                    <label htmlFor="message" className="block text-sm font-medium text-foreground mb-1">
                      {getText('HelpPage.support.contact_form.message_label', 'Message')}
                    </label>
                    <textarea
                      id="message"
                      name="message"
                      required
                      rows={5}
                      placeholder={getText('HelpPage.support.contact_form.message_placeholder', 'Describe your issue or question...')}
                      className="w-full px-4 py-2 border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all resize-none"
                    />
                    <ValidationError 
                      prefix="Message" 
                      field="message"
                      errors={state.errors}
                      className="text-red-500 text-sm mt-1"
                    />
                  </div>

                  {/* Submit Button */}
                  <button 
                    type="submit" 
                    disabled={state.submitting}
                    className="w-full bg-primary text-primary-foreground font-medium py-3 px-6 rounded-lg hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {state.submitting 
                      ? getText('HelpPage.support.contact_form.submitting_button', 'Sending...') 
                      : getText('HelpPage.support.contact_form.submit_button', 'Send Message')}
                  </button>
                </form>
              )}
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
