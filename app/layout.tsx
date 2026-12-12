import type { Metadata } from 'next';
import '@fontsource/bricolage-grotesque/latin-500.css';
import '@fontsource/bricolage-grotesque/latin-600.css';
import '@fontsource/bricolage-grotesque/latin-700.css';
import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-600.css';
import './globals.css';
import { DropProvider } from '@/components/DropProvider';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { TopBar } from '@/components/TopBar';
import { Footer } from '@/components/Footer';
import { AuthPromptModal } from '@/components/AuthPromptModal';
import { ProfilePlatformsModal } from '@/components/ProfilePlatformsModal';
import { MainTabOutlet } from '@/components/MainTabOutlet';
import { NavigationIndicator } from '@/components/MainTabNavigation';

export const metadata: Metadata = {
  title: 'DropCalendar — Creator Release Schedule, Hype Board & Fan Polls',
  description:
    'One unified schedule for every creator drop across YouTube, Twitch, TikTok, Spotify, and beyond. Hype upcoming releases, vote in fan polls, and get notified.',
  openGraph: {
    title: 'DropCalendar — Creator Release Schedule, Hype Board & Fan Polls',
    description:
      'One unified schedule for every creator drop across YouTube, Twitch, TikTok, Spotify, and beyond.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DropCalendar — Creator Release Schedule, Hype Board & Fan Polls',
    description:
      'One unified schedule for every creator drop across YouTube, Twitch, TikTok, Spotify, and beyond.',
  },
  icons: {
    icon: '/assets/drop-logo.png',
    apple: '/assets/drop-logo.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#F0F2F5] text-[#1C1E21] font-sans antialiased selection:bg-[#1877F2]/15 selection:text-[#1466D8]"
      >
        <ErrorBoundary>
          <DropProvider>
            <div className="min-h-screen flex flex-col">
              <NavigationIndicator />
              <TopBar />
              <main className="flex-1">
                <MainTabOutlet>{children}</MainTabOutlet>
              </main>
              <Footer />
            </div>
            <AuthPromptModal />
            <ProfilePlatformsModal />
          </DropProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
