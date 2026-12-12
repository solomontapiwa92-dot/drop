import React from 'react';
import type { PlatformId } from './types';

export interface PlatformMeta {
  id: PlatformId;
  name: string;
  brandColor: string;
  placeholderHandle: string;
  buildUrl: (handle: string) => string;
}

function cleanHandle(handle: string): string {
  return handle.trim().replace(/^@/, '');
}

export const PLATFORMS: PlatformMeta[] = [
  {
    id: 'youtube',
    name: 'YouTube',
    brandColor: '#FF0000',
    placeholderHandle: '@creator',
    buildUrl: (h) => `https://youtube.com/@${cleanHandle(h)}`,
  },
  {
    id: 'twitch',
    name: 'Twitch',
    brandColor: '#9146FF',
    placeholderHandle: 'creator_live',
    buildUrl: (h) => `https://twitch.tv/${cleanHandle(h)}`,
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    brandColor: '#0A0A0A',
    placeholderHandle: '@creator',
    buildUrl: (h) => `https://tiktok.com/@${cleanHandle(h)}`,
  },
  {
    id: 'instagram',
    name: 'Instagram',
    brandColor: '#E4405F',
    placeholderHandle: '@creator',
    buildUrl: (h) => `https://instagram.com/${cleanHandle(h)}`,
  },
  {
    id: 'x',
    name: 'X',
    brandColor: '#0F1419',
    placeholderHandle: '@creator',
    buildUrl: (h) => `https://x.com/${cleanHandle(h)}`,
  },
  {
    id: 'spotify',
    name: 'Spotify',
    brandColor: '#1DB954',
    placeholderHandle: 'Artist Name',
    buildUrl: (h) => `https://open.spotify.com/search/${encodeURIComponent(cleanHandle(h))}`,
  },
  {
    id: 'apple_podcasts',
    name: 'Apple Podcasts',
    brandColor: '#872EC4',
    placeholderHandle: 'Studio Sessions',
    buildUrl: (h) => `https://podcasts.apple.com/search?term=${encodeURIComponent(cleanHandle(h))}`,
  },
  {
    id: 'substack',
    name: 'Substack',
    brandColor: '#FF6719',
    placeholderHandle: 'creator',
    buildUrl: (h) => `https://${cleanHandle(h)}.substack.com`,
  },
  {
    id: 'patreon',
    name: 'Patreon',
    brandColor: '#FF424D',
    placeholderHandle: 'creator',
    buildUrl: (h) => `https://patreon.com/${cleanHandle(h)}`,
  },
  {
    id: 'kick',
    name: 'Kick',
    brandColor: '#53FC18',
    placeholderHandle: 'creator',
    buildUrl: (h) => `https://kick.com/${cleanHandle(h)}`,
  },
  {
    id: 'discord',
    name: 'Discord',
    brandColor: '#5865F2',
    placeholderHandle: 'discord.gg/studio',
    buildUrl: (h) => (h.includes('discord.gg') ? `https://${h.replace(/^https?:\/\//, '')}` : `https://discord.com/invite/${cleanHandle(h)}`),
  },
  {
    id: 'soundcloud',
    name: 'SoundCloud',
    brandColor: '#FF5500',
    placeholderHandle: 'creator',
    buildUrl: (h) => `https://soundcloud.com/${cleanHandle(h)}`,
  },
  {
    id: 'vimeo',
    name: 'Vimeo',
    brandColor: '#1AB7EA',
    placeholderHandle: 'creator',
    buildUrl: (h) => `https://vimeo.com/${cleanHandle(h)}`,
  },
  {
    id: 'threads',
    name: 'Threads',
    brandColor: '#101010',
    placeholderHandle: '@creator',
    buildUrl: (h) => `https://threads.net/@${cleanHandle(h)}`,
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    brandColor: '#0A66C2',
    placeholderHandle: 'in/creator',
    buildUrl: (h) => `https://linkedin.com/in/${cleanHandle(h).replace(/^in\//, '')}`,
  },
  {
    id: 'bluesky',
    name: 'Bluesky',
    brandColor: '#0085FF',
    placeholderHandle: '@creator.bsky.social',
    buildUrl: (h) => `https://bsky.app/profile/${cleanHandle(h)}`,
  },
  {
    id: 'onlyfans',
    name: 'OnlyFans',
    brandColor: '#00AFF0',
    placeholderHandle: 'creator',
    buildUrl: (h) => `https://onlyfans.com/${cleanHandle(h)}`,
  },
  {
    id: 'snapchat',
    name: 'Snapchat',
    brandColor: '#FFFC00',
    placeholderHandle: 'creator',
    buildUrl: (h) => `https://www.snapchat.com/add/${cleanHandle(h)}`,
  },
  {
    id: 'facebook',
    name: 'Facebook',
    brandColor: '#1877F2',
    placeholderHandle: 'creator',
    buildUrl: (h) => `https://www.facebook.com/${cleanHandle(h)}`,
  },
];

export const PLATFORM_MAP: Record<PlatformId, PlatformMeta> = PLATFORMS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<PlatformId, PlatformMeta>
);

export function PlatformLogoIcon({
  platformId,
  className = 'w-5 h-5',
}: {
  platformId: PlatformId;
  className?: string;
}) {
  switch (platformId) {
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            fill="#FF0000"
            d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.54 12 3.54 12 3.54s-7.5 0-9.38.51A3.02 3.02 0 0 0 .5 6.19 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.81 3.02 3.02 0 0 0 2.12 2.14c1.88.51 9.38.51 9.38.51s7.5 0 9.38-.51a3.02 3.02 0 0 0 2.12-2.14A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.81Z"
          />
          <path fill="#FFFFFF" d="m9.6 15.6 6.27-3.6-6.27-3.6v7.2Z" />
        </svg>
      );
    case 'twitch':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            fill="#9146FF"
            d="M4.265 2 2 5.812V20.25h5.25V22h3.188l2.25-1.75h3.562L22 14.5V2H4.265Zm15.985 11.625-3.188 3.187h-4.5l-2.625 2.188v-2.188H5.375V3.75H20.25v9.875Z"
          />
          <path fill="#9146FF" d="M16.5 6.812h-1.75v5.25h1.75v-5.25Zm-4.812 0H9.938v5.25h1.75v-5.25Z" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            fill="#0A0A0A"
            d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.81a8.26 8.26 0 0 0 4.76 1.5v-3.4a4.85 4.85 0 0 1-1-.22Z"
          />
        </svg>
      );
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="ig-grad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FD5949" />
              <stop offset="50%" stopColor="#D6249F" />
              <stop offset="100%" stopColor="#285AEB" />
            </linearGradient>
          </defs>
          <path
            fill="url(#ig-grad)"
            d="M7.5 2h9A5.5 5.5 0 0 1 22 7.5v9a5.5 5.5 0 0 1-5.5 5.5h-9A5.5 5.5 0 0 1 2 16.5v-9A5.5 5.5 0 0 1 7.5 2Zm0 2A3.5 3.5 0 0 0 4 7.5v9A3.5 3.5 0 0 0 7.5 20h9a3.5 3.5 0 0 0 3.5-3.5v-9A3.5 3.5 0 0 0 16.5 4h-9Zm4.5 3.25A4.75 4.75 0 1 1 7.25 12 4.75 4.75 0 0 1 12 7.25Zm0 2A2.75 2.75 0 1 0 14.75 12 2.75 2.75 0 0 0 12 9.25Zm5.13-3.13a1.12 1.12 0 1 1-1.13 1.13 1.12 1.12 0 0 1 1.13-1.13Z"
          />
        </svg>
      );
    case 'x':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            fill="#0F1419"
            d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z"
          />
        </svg>
      );
    case 'spotify':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="10.5" fill="#1DB954" />
          <path
            fill="#FFFFFF"
            d="M16.92 15.72a.78.78 0 0 1-1.08.26c-2.94-1.8-6.65-2.21-11.02-1.21a.78.78 0 1 1-.35-1.52c4.78-1.1 8.87-.62 12.19 1.41.37.22.48.7.26 1.06Zm1.54-3.42a.98.98 0 0 1-1.35.32c-3.37-2.07-8.5-2.67-12.48-1.46a.98.98 0 0 1-.57-1.88c4.55-1.38 10.2-.71 14.08 1.67.46.28.61.89.32 1.35Zm.13-3.56c-4.04-2.4-10.71-2.62-14.56-1.45a1.18 1.18 0 0 1-.69-2.25c4.42-1.34 11.78-1.08 16.43 1.68a1.18 1.18 0 0 1-1.18 2.02Z"
          />
        </svg>
      );
    case 'apple_podcasts':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5" fill="#872EC4" />
          <circle cx="12" cy="10.2" r="2.2" fill="#FFFFFF" />
          <path
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.6"
            strokeLinecap="round"
            d="M8.4 13.7a5 5 0 1 1 7.2 0M6.2 15.8a8 8 0 1 1 11.6 0"
          />
          <path fill="#FFFFFF" d="M10.8 14.2a1.2 1.2 0 0 1 2.4 0l-.4 5a.8.8 0 0 1-1.6 0l-.4-5Z" />
        </svg>
      );
    case 'substack':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path fill="#FF6719" d="M4 3.5h16v2.2H4V3.5Zm0 4.3h16V10H4V7.8Zm0 4.3h16v9.4l-8-4.5-8 4.5v-9.4Z" />
        </svg>
      );
    case 'patreon':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="15" cy="9.5" r="6.5" fill="#FF424D" />
          <rect x="3.5" y="3" width="3.2" height="18" fill="#0F172A" />
        </svg>
      );
    case 'kick':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="4" fill="#0B0E0F" />
          <path
            fill="#53FC18"
            d="M7 5.5h3.4v4.4l3.6-4.4h4.1l-4.4 5.3L18.5 18h-4.2l-3.9-4.7V18H7V5.5Z"
          />
        </svg>
      );
    case 'discord':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            fill="#5865F2"
            d="M19.8 5.4A16.4 16.4 0 0 0 15.7 4c-.2.3-.4.8-.5 1.1a15.2 15.2 0 0 0-4.4 0c-.1-.3-.3-.8-.5-1.1a16.4 16.4 0 0 0-4.1 1.4C3.6 9.3 2.9 13.1 3.2 16.8a16.5 16.5 0 0 0 5 2.5c.4-.5.8-1.1 1.1-1.7-.6-.2-1.2-.5-1.7-.9l.4-.3c3.3 1.5 6.9 1.5 10.2 0l.4.3c-.5.4-1.1.7-1.7.9.3.6.7 1.2 1.1 1.7a16.5 16.5 0 0 0 5-2.5c.4-4.3-.7-8.1-3.2-11.4ZM9.4 14.5c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2Zm5.2 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2Z"
          />
        </svg>
      );
    case 'soundcloud':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            fill="#FF5500"
            d="M11.5 7.4a5.3 5.3 0 0 1 5.1 3.9 3.6 3.6 0 0 1 4.9 3.4A3.6 3.6 0 0 1 17.9 18H11a.6.6 0 0 1-.6-.6V8a.6.6 0 0 1 1.1-.6ZM8.2 9.4a.6.6 0 0 1 .6.6v7.4a.6.6 0 0 1-1.2 0V10a.6.6 0 0 1 .6-.6Zm-2.4 1.8a.6.6 0 0 1 .6.6v5.6a.6.6 0 0 1-1.2 0v-5.6a.6.6 0 0 1 .6-.6Zm-2.4 1.6a.6.6 0 0 1 .6.6v4a.6.6 0 0 1-1.2 0v-4a.6.6 0 0 1 .6-.6Z"
          />
        </svg>
      );
    case 'vimeo':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="4.5" fill="#1AB7EA" />
          <path
            fill="#FFFFFF"
            d="M18.4 8.7c-.1 1.7-1.3 4.1-3.6 7-2.4 3.1-4.4 4.6-6 4.6-1 0-1.9-.9-2.6-2.8l-1.4-5.2c-.5-1.9-1.1-2.8-1.7-2.8-.1 0-.6.3-1.4.8L.9 9.2c.9-.8 1.8-1.6 2.6-2.3 1.2-1 2.1-1.6 2.7-1.6 1.4-.1 2.3.8 2.6 2.9.4 2.2.6 3.6.8 4.1.4 2 .9 3 1.4 3 .4 0 1-.6 1.8-1.9.8-1.3 1.2-2.2 1.3-2.9.1-1.1-.3-1.6-1.3-1.6-.5 0-.9.1-1.4.3.9-3 2.7-4.5 5.3-4.4 1.9.1 2.8 1.3 2.7 3.9Z"
          />
        </svg>
      );
    case 'threads':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            fill="#101010"
            d="M15.8 11.2c-.1-.1-.2-.1-.3-.2-.2-1.8-1.2-2.9-3.1-2.9-1.1 0-2.1.5-2.7 1.3l1.4 1c.3-.5.8-.7 1.3-.7.8 0 1.2.4 1.3 1.1-.6-.1-1.3-.2-2-.1-2 .1-3.3 1.2-3.2 2.8 0 1.6 1.3 2.6 3.1 2.5 1.3-.1 2.2-.7 2.7-1.6.4.4.7.9.6 1.6-.2 1.9-1.5 3.1-3.8 3.1-2.9 0-4.9-2.1-4.9-5.6 0-3.4 2-5.6 4.9-5.6 2.2 0 3.7 1.1 4.2 3.1l1.7-.4C17.4 6.1 15.1 4.3 12 4.3 7.6 4.3 4.8 7.4 4.8 12c0 4.6 2.8 7.7 7.2 7.7 3.7 0 5.9-2.2 6.1-5.4.1-1.4-.5-2.5-1.5-3.1h-.8Zm-4.1 3.3c-.9 0-1.4-.4-1.4-1.1 0-.7.6-1.1 1.7-1.2.5 0 1 0 1.4.1-.2 1.4-.9 2.2-1.7 2.2Z"
          />
        </svg>
      );
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="3.5" fill="#0A66C2" />
          <path
            fill="#FFFFFF"
            d="M7.8 9.8H5.3v8.4h2.5V9.8Zm-1.25-4a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 0 0 0-2.9Zm12.15 7.5c0-2.4-1.3-3.8-3.3-3.8-1.3 0-2.1.7-2.4 1.3v-1h-2.4v8.4h2.5v-4.4c0-1.2.6-1.9 1.6-1.9 1 0 1.4.7 1.4 1.9v4.4h2.6v-4.9Z"
          />
        </svg>
      );
    case 'bluesky':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            fill="#0085FF"
            d="M12 11.4c-1.4-2.7-5.1-7.4-8.1-9.4C1.7.5 1 1.7 1 3.3c0 1.4.8 6.4 1.3 7.5 1 2.2 3.2 2.9 5.5 2.5-3.9.6-5.2 2.8-2.9 5 3.6 3.5 5.9-.9 7.1-3.3 1.2 2.4 3.5 6.8 7.1 3.3 2.3-2.2 1-4.4-2.9-5 2.3.4 4.5-.3 5.5-2.5.5-1.1 1.3-6.1 1.3-7.5 0-1.6-.7-2.8-2.9-1.3-3 2-6.7 6.7-8.1 9.4Z"
          />
        </svg>
      );
    case 'onlyfans':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="10.5" fill="#00AFF0" />
          <circle cx="9.6" cy="12" r="3.6" fill="none" stroke="#FFFFFF" strokeWidth="2.1" />
          <path
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15.4 15.6V8.4h3.5M15.4 11.8h2.6"
          />
        </svg>
      );
    case 'snapchat':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5" fill="#FFFC00" />
          <path
            fill="#FFFFFF"
            stroke="#111111"
            strokeWidth="1.2"
            strokeLinejoin="round"
            strokeLinecap="round"
            d="M12 5.4C9.7 5.4 8.2 6.9 8.2 9.3V10.8C7.8 10.7 7.3 10.7 6.9 11.0C6.6 11.2 6.6 11.6 6.9 11.8C7.4 12.1 8.0 12.3 8.2 12.6C7.9 14.0 6.9 15.0 5.7 15.5C5.4 15.6 5.4 16.1 5.7 16.3C6.5 16.7 7.3 16.8 7.8 16.9C7.9 17.2 8.0 17.6 8.3 17.7C8.7 17.8 9.2 17.5 9.8 17.5C10.5 17.5 11.0 18.1 12.0 18.1C13.0 18.1 13.5 17.5 14.2 17.5C14.8 17.5 15.3 17.8 15.7 17.7C16.0 17.6 16.1 17.2 16.2 16.9C16.7 16.8 17.5 16.7 18.3 16.3C18.6 16.1 18.6 15.6 18.3 15.5C17.1 15.0 16.1 14.0 15.8 12.6C16.0 12.3 16.6 12.1 17.1 11.8C17.4 11.6 17.4 11.2 17.1 11.0C16.7 10.7 16.2 10.7 15.8 10.8V9.3C15.8 6.9 14.3 5.4 12.0 5.4Z"
          />
        </svg>
      );
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="10.5" fill="#1877F2" />
          <path
            fill="#FFFFFF"
            d="M15.4 13.6l.5-2.8h-2.7V8.9c0-.8.4-1.5 1.6-1.5h1.2V5s-1.1-.2-2.2-.2c-2.2 0-3.6 1.3-3.6 3.8v2.2H7.7v2.8h2.5v8.74a10.6 10.6 0 0 0 3 .09V13.6h2.2Z"
          />
        </svg>
      );
  }
}

export function PlatformInlineMark({ platformId }: { platformId: PlatformId }) {
  const meta = PLATFORM_MAP[platformId];
  return (
    <span className="inline-flex items-center gap-1.5 text-zinc-700 font-medium">
      <PlatformLogoIcon platformId={platformId} className="w-4 h-4 shrink-0" />
      <span>{meta?.name ?? platformId}</span>
    </span>
  );
}
