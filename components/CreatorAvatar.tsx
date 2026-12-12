'use client';

import React, { useState } from 'react';
import Image from 'next/image';

export function CreatorAvatar({
  src,
  name,
  size = 'md',
}: {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = Boolean(src && failedSrc === src);

  const sizeClass =
    size === 'sm'
      ? 'w-7 h-7 text-xs'
      : size === 'md'
      ? 'w-9 h-9 text-sm'
      : size === 'lg'
      ? 'w-14 h-14 text-lg'
      : size === 'xl'
      ? 'w-20 h-20 text-2xl'
      : 'w-24 h-24 sm:w-28 sm:h-28 text-3xl';

  const pxSize =
    size === 'sm' ? 28 : size === 'md' ? 36 : size === 'lg' ? 56 : size === 'xl' ? 80 : 112;

  const initials = (name || 'D')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (!src || failed) {
    return (
      <div
        className={`${sizeClass} rounded-full bg-[#E7F3FF] border border-[#D0E2FF] text-[#1466D8] font-display font-semibold flex items-center justify-center shrink-0 select-none`}
        aria-label={name}
      >
        {initials}
      </div>
    );
  }

  return (
    <Image
      key={src}
      src={src}
      alt={name}
      width={pxSize}
      height={pxSize}
      unoptimized
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className={`${sizeClass} rounded-full object-cover border border-[#DADDE1] shrink-0 bg-[#F0F2F5]`}
    />
  );
}
