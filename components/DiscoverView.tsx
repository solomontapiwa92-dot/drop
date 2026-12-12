'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { useDrop } from '@/components/DropProvider';
import { DropCard } from '@/components/DropCard';
import { PollCard } from '@/components/PollCard';
import { CreatorAvatar } from '@/components/CreatorAvatar';
import { MainTabLink, useNavigationPending } from '@/components/MainTabNavigation';
import { getLivestreamEndMs } from '@/lib/validation';
import type { ContentType, DropItem } from '@/lib/types';

const RECENT_DROP_WINDOW_MS = 5 * 60 * 60 * 1000;

function getDropPhaseBucket(
  drop: DropItem,
  nowMs: number
): 'upcoming_or_live' | 'recent' | 'expired' {
  if (drop.scheduledAtMs > nowMs) {
    return 'upcoming_or_live';
  }

  if (drop.contentType === 'livestream') {
    const endWithGraceMs = getLivestreamEndMs(drop);
    return nowMs <= endWithGraceMs ? 'upcoming_or_live' : 'expired';
  }

  return nowMs - drop.scheduledAtMs <= RECENT_DROP_WINDOW_MS ? 'recent' : 'expired';
}

function getDropReleasedAtMs(drop: DropItem): number {
  return drop.contentType === 'livestream' ? getLivestreamEndMs(drop) : drop.scheduledAtMs;
}

export function DiscoverView() {
  const {
    drops,
    polls,
    creators,
    dataLoading,
    recordSearchInterest,
  } = useDrop();
  const pendingNav = useNavigationPending();

  const [searchQuery, setSearchQuery] = useState('');
  const [contentFilter, setContentFilter] = useState<'all' | 'video' | 'livestream'>('all');
  const [sortMode, setSortMode] = useState<'soonest' | 'hyped'>('soonest');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const currentNow = Date.now();
    let soonestDelayMs = Number.POSITIVE_INFINITY;

    for (const drop of drops) {
      const candidates = [drop.scheduledAtMs];
      if (drop.contentType === 'livestream') {
        const endMs = getLivestreamEndMs(drop);
        candidates.push(endMs, endMs + RECENT_DROP_WINDOW_MS);
      } else {
        candidates.push(drop.scheduledAtMs + RECENT_DROP_WINDOW_MS);
      }

      for (const ts of candidates) {
        const delay = ts - currentNow;
        if (delay > 0 && delay < soonestDelayMs) {
          soonestDelayMs = delay;
        }
      }
    }

    if (!Number.isFinite(soonestDelayMs) || soonestDelayMs > 24 * 60 * 60 * 1000) {
      return;
    }

    const exactTimer = setTimeout(() => {
      setNowMs(Date.now());
    }, Math.max(25, soonestDelayMs + 25));

    return () => clearTimeout(exactTimer);
  }, [drops, nowMs]);

  const onSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      recordSearchInterest(searchQuery.trim());
    }
  };

  const matchingCreators = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return creators.filter(
      (c) =>
        c.displayName.toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q) ||
        c.platforms.some((p) => p.handle.toLowerCase().includes(q))
    );
  }, [creators, searchQuery]);

  const { upcomingDrops, recentDrops } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const upcoming: DropItem[] = [];
    const recent: DropItem[] = [];

    for (const d of drops) {
      if (contentFilter !== 'all' && d.contentType !== contentFilter) continue;
      if (
        q &&
        !d.title.toLowerCase().includes(q) &&
        !d.creatorDisplayName.toLowerCase().includes(q) &&
        !d.creatorUsername.toLowerCase().includes(q) &&
        !d.platformId.toLowerCase().includes(q)
      ) {
        continue;
      }

      const bucket = getDropPhaseBucket(d, nowMs);
      if (bucket === 'upcoming_or_live') {
        upcoming.push(d);
      } else if (bucket === 'recent') {
        recent.push(d);
      }
    }

    upcoming.sort((a, b) => {
      const aLive = a.scheduledAtMs <= nowMs ? 0 : 1;
      const bLive = b.scheduledAtMs <= nowMs ? 0 : 1;
      if (aLive !== bLive) return aLive - bLive;
      if (sortMode === 'hyped') {
        if (b.hypeCount !== a.hypeCount) return b.hypeCount - a.hypeCount;
        return a.scheduledAtMs - b.scheduledAtMs;
      }
      return a.scheduledAtMs - b.scheduledAtMs;
    });

    recent.sort((a, b) => getDropReleasedAtMs(b) - getDropReleasedAtMs(a));

    return { upcomingDrops: upcoming, recentDrops: recent };
  }, [drops, searchQuery, contentFilter, sortMode, nowMs]);

  const ongoingPolls = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return polls.filter((p) => {
      if (p.status !== 'open' || p.closesAtMs <= nowMs) return false;
      if (!q) return true;
      return (
        p.question.toLowerCase().includes(q) ||
        p.creatorDisplayName.toLowerCase().includes(q) ||
        p.creatorUsername.toLowerCase().includes(q)
      );
    });
  }, [polls, searchQuery, nowMs]);

  return (
    <div>
      {/* Search Bar Under Header (sticky on tablet/desktop; static on mobile to maximize vertical feed height) */}
      <div className="md:sticky md:top-16 z-30 bg-white/95 backdrop-blur-md border-b border-[#DADDE1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3">
          <form onSubmit={onSubmitSearch} className="relative max-w-2xl">
            <Search className="w-4 h-4 text-[#65676B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onBlur={() => {
                if (searchQuery.trim().length >= 2) {
                  recordSearchInterest(searchQuery.trim());
                }
              }}
              placeholder="Search for creator's pages"
              aria-label="Search for creator's pages"
              className="w-full pl-10 pr-9 py-2.5 text-sm bg-[#F0F2F5] border border-[#CED0D4] rounded-xl text-[#1C1E21] placeholder:text-[#65676B] focus:outline-none focus:bg-white focus:border-[#1877F2] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#65676B] hover:text-[#1C1E21]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>

          {/* Instant Creator Page Matches Dropdown Strip when searching */}
          {matchingCreators.length > 0 && (
            <div className="mt-2.5 pt-2.5 border-t border-[#E4E6EB] flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#65676B] mr-1">
                Creator pages:
              </span>
              {matchingCreators.slice(0, 6).map((creator) => {
                const creatorHref = `/c/${creator.username}`;
                const isOpening = pendingNav?.href === creatorHref;
                return (
                  <MainTabLink
                    key={creator.uid}
                    href={creatorHref}
                    transitionLabel={`Opening @${creator.username}...`}
                    className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-[#F0F2F5] border border-[#DADDE1] rounded-lg hover:bg-white hover:border-[#1877F2]/60 transition-colors"
                  >
                    <CreatorAvatar
                      src={creator.avatarUrl}
                      name={creator.displayName}
                      size="sm"
                    />
                    <span className="text-[#1C1E21] font-semibold">{creator.displayName}</span>
                    <span className="font-mono text-[#65676B]">@{creator.username}</span>
                    {isOpening && (
                      <Loader2 className="w-3.5 h-3.5 text-[#1877F2] animate-spin shrink-0" />
                    )}
                  </MainTabLink>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-7 sm:space-y-10">
        {/* Sort & Filter Controls */}
        <section className="pb-5 sm:pb-6 border-b border-[#DADDE1]">
          <h1 className="sr-only">Discover</h1>

          <div className="space-y-3">
            {/* Sort by: Dropping Soonest, Most Hyped */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-semibold text-[#65676B] whitespace-nowrap">
                Sort by:
              </span>
              <div className="flex items-center gap-1 p-1 bg-[#E4E6EB] rounded-lg">
                <button
                  type="button"
                  onClick={() => setSortMode('soonest')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    sortMode === 'soonest'
                      ? 'bg-white text-[#1466D8] shadow-xs font-semibold'
                      : 'text-[#65676B] hover:text-[#1C1E21]'
                  }`}
                >
                  Dropping Soonest
                </button>
                <button
                  type="button"
                  onClick={() => setSortMode('hyped')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    sortMode === 'hyped'
                      ? 'bg-white text-[#1466D8] shadow-xs font-semibold'
                      : 'text-[#65676B] hover:text-[#1C1E21]'
                  }`}
                >
                  Most Hyped
                </button>
              </div>
            </div>

            {/* Filter by: All, Videos, Live Streams */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-[#65676B] whitespace-nowrap">
                Filter:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'video', label: 'Videos' },
                    { id: 'livestream', label: 'Live Streams' },
                  ] as { id: 'all' | Extract<ContentType, 'video' | 'livestream'>; label: string }[]
                ).map((ct) => (
                  <button
                    key={ct.id}
                    type="button"
                    onClick={() => setContentFilter(ct.id)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      contentFilter === ct.id
                        ? 'bg-[#1877F2] text-white'
                        : 'bg-white border border-[#CED0D4] text-[#1C1E21] hover:border-[#1877F2]/60 hover:bg-[#E7F3FF]/50'
                    }`}
                  >
                    {ct.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Upcoming and Live Drops */}
        <section id="drops" className="scroll-mt-36 space-y-5">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#1C1E21]">
            Upcoming and Live Drops
          </h2>

          {dataLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-52 bg-white border border-[#DADDE1] rounded-xl p-5 animate-pulse"
                />
              ))}
            </div>
          ) : upcomingDrops.length === 0 ? (
            <div className="bg-white border border-[#DADDE1] rounded-xl p-10 text-center space-y-3">
              <p className="font-display text-lg font-semibold text-[#1C1E21]">
                No upcoming drops match your current filter
              </p>
              <p className="text-sm text-[#65676B]">
                Reset your filters or search another creator page to explore scheduled drops.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setContentFilter('all');
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1877F2] rounded-lg hover:bg-[#166FE5] transition-colors"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {upcomingDrops.map((drop) => (
                <DropCard key={drop.id} drop={drop} />
              ))}
            </div>
          )}
        </section>

        {/* Ongoing Fan Polls Section */}
        <section id="polls" className="scroll-mt-36 space-y-5">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#1C1E21]">
            Fan Polls
          </h2>

          {ongoingPolls.length === 0 ? (
            <div className="bg-white border border-[#DADDE1] rounded-xl p-8 text-center text-sm text-[#65676B]">
              No open polls match your search right now.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {ongoingPolls.map((poll) => (
                <PollCard key={poll.id} poll={poll} />
              ))}
            </div>
          )}
        </section>

        {/* Recent Drops (within 5 hours after dropping) */}
        <section id="recent-drops" className="scroll-mt-36 space-y-5 pt-8 border-t border-[#DADDE1]">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#1C1E21]">
              Recent Drops
            </h2>
            <p className="text-sm text-[#65676B]">
              Drops stay here for 5 hours after release before clearing from Discover.
            </p>
          </div>

          {dataLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="h-52 bg-white border border-[#DADDE1] rounded-xl p-5 animate-pulse"
                />
              ))}
            </div>
          ) : recentDrops.length === 0 ? (
            <div className="bg-white border border-[#DADDE1] rounded-xl p-8 text-center text-sm text-[#65676B]">
              No recent drops within the last 5 hours.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {recentDrops.map((drop) => (
                <DropCard key={drop.id} drop={drop} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
