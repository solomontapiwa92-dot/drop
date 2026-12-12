'use client';

import React, { useMemo } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { useDrop } from '@/components/DropProvider';
import { CreatorAvatar } from '@/components/CreatorAvatar';
import { MainTabLink, useNavigationPending } from '@/components/MainTabNavigation';
import { PlatformLogoIcon } from '@/lib/platforms';

export function ForYouView() {
  const pendingNav = useNavigationPending();
  const {
    user,
    creators,
    myFollowedCreatorIds,
    unreadFollowedCreatorIds,
    creatorLatestActivityMs,
    markCreatorSeen,
    openAuthPrompt,
  } = useDrop();

  const sortedFollowedCreators = useMemo(() => {
    return creators
      .filter((c) => myFollowedCreatorIds.has(c.uid) && c.uid !== user?.uid)
      .sort((a, b) => {
        const aUnread = unreadFollowedCreatorIds.has(a.uid) ? 0 : 1;
        const bUnread = unreadFollowedCreatorIds.has(b.uid) ? 0 : 1;
        if (aUnread !== bUnread) return aUnread - bUnread;

        const aLatest = creatorLatestActivityMs[a.uid] ?? 0;
        const bLatest = creatorLatestActivityMs[b.uid] ?? 0;
        if (aLatest !== bLatest) return bLatest - aLatest;

        return a.displayName.localeCompare(b.displayName);
      });
  }, [user?.uid, creators, myFollowedCreatorIds, unreadFollowedCreatorIds, creatorLatestActivityMs]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8 sm:space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DADDE1]">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#1466D8]">For You</p>
          <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#1C1E21]">
            Creators you follow
          </h1>
          <p className="text-sm sm:text-base text-[#65676B]">
            Creators with a new Drop or Poll appear at the top. Click a card to visit their page.
          </p>
        </div>

        {sortedFollowedCreators.length > 0 && (
          <span className="text-xs font-mono tabular-nums text-[#65676B] whitespace-nowrap shrink-0">
            {sortedFollowedCreators.length}{' '}
            {sortedFollowedCreators.length === 1 ? 'creator' : 'creators'}
          </span>
        )}
      </div>

      {!user && sortedFollowedCreators.length === 0 ? (
        <div className="bg-white border border-[#DADDE1] rounded-2xl p-8 sm:p-10 text-center space-y-4">
          <h2 className="font-display text-xl font-bold text-[#1C1E21]">
            Follow creators to keep up with their drops and polls
          </h2>
          <p className="text-sm text-[#65676B] max-w-md mx-auto">
            Visit any creator’s page and click Follow Me. Whenever they publish a new Drop or Poll, their card will move to the top with an update indicator.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() =>
                openAuthPrompt('Sign in with Google to follow creators and track their new drops and polls in For You.')
              }
              className="px-4 py-2.5 text-xs font-semibold text-white bg-[#1877F2] rounded-lg hover:bg-[#166FE5] transition-colors whitespace-nowrap shrink-0"
            >
              Sign in with Google
            </button>
            <MainTabLink
              href="/"
              className="px-4 py-2.5 text-xs font-semibold text-[#1C1E21] bg-white border border-[#CED0D4] rounded-lg hover:border-[#1877F2]/60 hover:bg-[#F0F2F5] transition-colors whitespace-nowrap shrink-0"
            >
              Explore creators
            </MainTabLink>
          </div>
        </div>
      ) : sortedFollowedCreators.length === 0 ? (
        <div className="bg-white border border-[#DADDE1] rounded-2xl p-8 sm:p-10 text-center space-y-4">
          <h2 className="font-display text-xl font-bold text-[#1C1E21]">
            You aren’t following any creators yet
          </h2>
          <p className="text-sm text-[#65676B] max-w-md mx-auto">
            Open any creator page from Discover and click Follow Me to add them here.
          </p>
          <div className="pt-2">
            <MainTabLink
              href="/"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#1877F2] rounded-lg hover:bg-[#166FE5] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Browse Discover</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </MainTabLink>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {sortedFollowedCreators.map((creator) => {
            const hasNewUpdate = unreadFollowedCreatorIds.has(creator.uid);
            const latestMs = creatorLatestActivityMs[creator.uid] ?? 0;
            const creatorHref = `/c/${creator.username}`;
            const isOpening = pendingNav?.href === creatorHref;

            return (
              <MainTabLink
                key={creator.uid}
                href={creatorHref}
                transitionLabel={`Opening @${creator.username}...`}
                onClick={() => {
                  if (hasNewUpdate) {
                    markCreatorSeen(creator, latestMs).catch(() => {});
                  }
                }}
                className={`relative h-full bg-white border rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-[#1877F2]/60 hover:shadow-xs transition-all group ${
                  isOpening ? 'border-[#1877F2]' : 'border-[#DADDE1]'
                }`}
              >
                {hasNewUpdate && (
                  <span
                    aria-label="New Drop or Poll published"
                    title="New Drop or Poll"
                    className="absolute top-4 right-4 w-2.5 h-2.5 rounded-full bg-[#1877F2]"
                  />
                )}

                <div className="space-y-3">
                  <div className="flex items-center gap-3.5 pr-5">
                    <CreatorAvatar
                      src={creator.avatarUrl}
                      name={creator.displayName}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <h3 className="font-display text-lg font-bold text-[#1C1E21] group-hover:text-[#1466D8] group-hover:underline truncate">
                        {creator.displayName}
                      </h3>
                      <p className="text-xs font-mono text-[#65676B] truncate">
                        @{creator.username}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm text-[#65676B] leading-relaxed line-clamp-2">
                    {creator.bio}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E4E6EB]">
                  <div className="flex flex-wrap items-center gap-2">
                    {creator.platforms.slice(0, 6).map((p) => (
                      <PlatformLogoIcon
                        key={p.platformId}
                        platformId={p.platformId}
                        className="w-4 h-4"
                      />
                    ))}
                    {creator.platforms.length > 6 && (
                      <span className="text-xs font-mono text-[#65676B]">
                        +{creator.platforms.length - 6}
                      </span>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1466D8] whitespace-nowrap">
                    {isOpening && (
                      <Loader2 className="w-3.5 h-3.5 text-[#1877F2] animate-spin shrink-0" />
                    )}
                    <span>{isOpening ? 'Opening...' : 'View page'}</span>
                  </span>
                </div>
              </MainTabLink>
            );
          })}
        </div>
      )}
    </div>
  );
}
