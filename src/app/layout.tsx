import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";
import { FirebaseClientProvider } from '@/firebase/client-provider';
import { NetworkStatusBanner } from '@/components/network-status';
import { AppErrorBoundary } from '@/components/error-boundary';

export const metadata: Metadata = {
  title: 'Ikimina App',
  description: 'Manage SCDT Tontine contributions and loans efficiently.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var raw = localStorage.getItem('ikimina_system_settings');
                  if (!raw) return;
                  var s = JSON.parse(raw);
                  var toHsl = function(hex) {
                    if (!hex) return null;
                    var c = hex.replace('#', '').trim();
                    if (!/^[0-9a-fA-F]{6}$/.test(c)) return null;
                    var r = parseInt(c.slice(0,2),16)/255, g = parseInt(c.slice(2,4),16)/255, b = parseInt(c.slice(4,6),16)/255;
                    var max = Math.max(r,g,b), min = Math.min(r,g,b), h = 0, sat = 0, l = (max+min)/2;
                    if (max !== min) {
                      var d = max - min;
                      sat = l > 0.5 ? d / (2 - max - min) : d / (max + min);
                      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
                      else if (max === g) h = (b - r) / d + 2;
                      else h = (r - g) / d + 4;
                      h /= 6;
                    }
                    return Math.round(h*360) + ' ' + Math.round(sat*100) + '% ' + Math.round(l*100) + '%';
                  };
                  var root = document.documentElement;
                  var p = toHsl(s.primaryColor); if (p) { root.style.setProperty('--primary', p); root.style.setProperty('--ring', p); }
                  var a = toHsl(s.accentColor); if (a) { root.style.setProperty('--accent-brand', a); }
                  var bg = toHsl(s.backgroundColor); if (bg) { root.style.setProperty('--background', bg); }
                  var ic = toHsl(s.iconColor); if (ic) { root.style.setProperty('--icon-color', ic); }
                  if (s.borderRadius) root.style.setProperty('--radius', s.borderRadius);
                  if (s.sidebarTheme) root.setAttribute('data-sidebar-theme', s.sidebarTheme);
                } catch (e) {}
              })();
            `,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=PT+Sans:wght@400;700&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body antialiased" suppressHydrationWarning>
        <NetworkStatusBanner />
        <AppErrorBoundary>
          <FirebaseClientProvider>
            {children}
          </FirebaseClientProvider>
        </AppErrorBoundary>
        <Toaster />
      </body>
    </html>
  );
}
