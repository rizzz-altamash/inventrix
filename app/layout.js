import ThemeProvider from '@/components/theme/ThemeProvider';
import { themeScript } from '@/components/theme/theme';
import AuthSessionProvider from '@/components/auth/SessionProvider';
import InventoryProvider from '@/context/InventoryProvider';
import { publicUrl } from '@/lib/seo';
import { Toaster } from 'react-hot-toast';
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport = { themeColor: '#103bd9' };

export const metadata = {
  manifest: '/manifest.webmanifest',
  metadataBase: new URL(publicUrl),
  robots: { index: false },
  title: { default: 'Inventrix', template: '%s | Inventrix' },
  description: "Track products, stock movements and inventory reports with Inventrix.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ThemeProvider>
          <AuthSessionProvider landing={children}>
            <InventoryProvider>{children}</InventoryProvider>
            <Toaster position="top-center" containerStyle={{ zIndex: 'var(--layer-toast)' }}
              toastOptions={{
                className: 'ui-toast',
                style: {
                  color: 'var(--content)', background: 'var(--elevated)', boxShadow: 'var(--shadow-floating)',
                  borderRadius: 'var(--radius-panel)', fontSize: '0.875rem', maxWidth: 'min(26rem, 100%)'
                },
                success: { iconTheme: { primary: 'var(--success)', secondary: 'var(--success-soft)' } },
                error: { iconTheme: { primary: 'var(--danger)', secondary: 'var(--danger-soft)' } }
              }} />
          </AuthSessionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
