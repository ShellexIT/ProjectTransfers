import { defineConfig, PluginOption, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Microsoft Clarity Analytics Plugin
function clarityPlugin(projectId: string | undefined): PluginOption {
  return {
    name: 'vite-plugin-clarity',
    transformIndexHtml(html) {
      if (!projectId) {
        console.warn('⚠️  VITE_CLARITY_PROJECT_ID is not set. Clarity analytics will not be loaded.');
        return html;
      }
      const clarityScript = `
    <script type="text/javascript">
      (function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
      })(window, document, "clarity", "script", "${projectId}");
    </script>`;
      return html.replace('</head>', `${clarityScript}\n  </head>`);
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const isDev = command === 'serve' // "serve" = vite dev, "build" = vite build
  const env = loadEnv(mode, process.cwd(), '');
  const clarityProjectId = env.VITE_CLARITY_PROJECT_ID;

  return {
    plugins: [react(), tailwindcss(), clarityPlugin(clarityProjectId)],
    server: {
      host: '0.0.0.0',
      port: 7000,
      cors: true,
      strictPort: true,
      hmr: {
        clientPort: 7000,
      },
      allowedHosts: [
        'sda-front-end',
        'sda-testing',
        'localhost',
        '.localhost',
        'shellex.sda-cloud.tech',
        'staging.sda-cloud.tech',
      ],
      proxy: isDev
        ? {
          '/api': {
            target: 'http://sda-back-end:3000',
            changeOrigin: true,
            secure: false,
            ws: true,
          },
        }
        : undefined,
    },

    preview: {
      port: 7000,
      host: '0.0.0.0',
    },
  }
})