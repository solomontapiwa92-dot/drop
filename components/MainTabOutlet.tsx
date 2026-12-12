'use client';

import React from 'react';
import { DiscoverView } from '@/components/DiscoverView';
import { ForYouView } from '@/components/ForYouView';
import { StudioView } from '@/components/StudioView';
import { RemindersView } from '@/components/RemindersView';
import { useCurrentRoutePath } from '@/components/MainTabNavigation';

export function MainTabOutlet({ children }: { children: React.ReactNode }) {
  const path = useCurrentRoutePath();

  if (path === '/') {
    return <DiscoverView />;
  }
  if (path === '/for-you') {
    return <ForYouView />;
  }
  if (path === '/studio') {
    return <StudioView />;
  }
  if (path === '/reminders') {
    return <RemindersView />;
  }

  return <>{children}</>;
}
