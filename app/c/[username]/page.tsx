'use client';

import React, { use, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Copy, ExternalLink, UserCheck, UserPlus } from 'lucide-react';
import { useDrop } from '@/components/DropProvider';
import { CreatorAvatar } from '@/components/CreatorAvatar';
import { DropCard } from '@/components/DropCard';
import { PollCard } from '@/components/PollCard';
import { MainTabLink } from '@/components/MainTabNavigation';
import { PLATFORM_MAP, PlatformLogoIcon } from '@/lib/platforms';
import { getLivestreamEndMs, isLivestreamEnded } from '@/lib/validation';
import type { DropItem } from '@/lib/types';

export default function PublicCreatorPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = use(params);
  const normalized = decodeURIComponent(username).toLowerCase();

  const {
    user,
    creators,
    drops,
    polls,
    myFollowedCreatorIds,
    handleFollow,
    dataLoading,
    showToast,
  } = useDrop();
  const [copied, setCopied] = useState(false);
  const [busyFollow, setBusyFollow] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const creator = useMemo(
    () => creators.find((c) => c.username.toLowerCase() === normalized) ?? null,
    [creators, normalized]
  );
  const isOwnPage = Boolean(user && creator && creator.uid === user.uid);

  const { ongoingDrops, pastDrops } = useMemo(() => {
    if (!creator) return { ongoingDrops: [] as DropItem[], pastDrops: [] as DropItem[] };

    const isLiveNow = (d: DropItem) =>
      d.contentType === 'livestream' &&
      d.scheduledAtMs <= nowMs &&
      nowMs <= getLivestreamEndMs(d);

    const ongoing: DropItem[] = [];
    const past: DropItem[] = [];

    for (const d of drops) {
      if (d.creatorId !== creator.uid && d.creatorUsername !== creator.username) continue;
      if (isLivestreamEnded(d, nowMs)) continue;
      if (d.scheduledAtMs > nowMs || isLiveNow(d)) {
        ongoing.push(d);
      } else {
        past.push(d);
      }
    }

    ongoing.sort((a, b) => {
      const aLive = isLiveNow(a) ? 0 : 1;
      const bLive = isLiveNow(b) ? 0 : 1;
      if (aLive !== bLive) return aLive - bLive;
      return a.scheduledAtMs - b.scheduledAtMs;
    });

    past.sort((a, b) => b.scheduledAtMs - a.scheduledAtMs);

    return { ongoingDrops: ongoing, pastDrops: past };
  }, [drops, creator, nowMs]);

  const { ongoingPolls, pastPolls } = useMemo(() => {
    if (!creator) return { ongoingPolls: [], pastPolls: [] };
    const all = polls.filter(
      (p) => p.creatorId === creator.uid || p.creatorUsername === creator.username
    );
    return {
      ongoingPolls: all.filter((p) => p.status === 'open' && p.closesAtMs > nowMs),
      pastPolls: all.filter((p) => p.status === 'closed' || p.closesAtMs <= nowMs),
    };
  }, [polls, creator, nowMs]);

  const copyShareUrl = async () => {
    if (typeof window === 'undefined') return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      showToast('Creator page link copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Copy the URL from your browser bar');
    }
  };

  if (dataLoading) {
    return (
      <div className="max-w-5xl mx-auto px-6 py-12 space-y-6">
        <div className="h-44 bg-white border border-[#DADDE1] rounded-2xl animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="h-48 bg-white border border-[#DADDE1] rounded-xl animate-pulse" />
          <div className="h-48 bg-white border border-[#DADDE1] rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (!creator) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 sm:py-20 text-center space-y-4">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1E21] break-words">
          Creator @{normalized} not found
        </h1>
        <p className="text-sm text-[#65676B]">
          This creator hasn’t claimed their Drop page yet, or the link may have changed.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <MainTabLink
            href="/"
            className="px-4 py-2 text-xs font-semibold text-white bg-[#1877F2] rounded-lg hover:bg-[#166FE5] transition-colors"
          >
            Back to Discover
          </MainTabLink>
          <MainTabLink
            href="/studio"
            className="px-4 py-2 text-xs font-semibold text-[#1C1E21] bg-white border border-[#CED0D4] rounded-lg hover:border-[#1877F2]/60 transition-colors"
          >
            Claim @{normalized}
          </MainTabLink>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8 sm:space-y-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MainTabLink
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#65676B] hover:text-[#1466D8] transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Discover</span>
        </MainTabLink>

        <button
          type="button"
          onClick={copyShareUrl}
          className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-semibold text-[#1C1E21] bg-white border border-[#CED0D4] rounded-xl hover:border-[#1877F2]/60 hover:bg-[#F0F2F5] transition-colors whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#1877F2]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Link copied' : 'Share creator link'}</span>
        </button>
      </div>

      {/* Creator Header Profile (Top-Center Avatar) */}
      <section className="bg-white border border-[#DADDE1] rounded-2xl p-5 sm:p-10 space-y-6 sm:space-y-8">
        <div className="flex flex-col items-center text-center gap-4">
          <CreatorAvatar src={creator.avatarUrl} name={creator.displayName} size="2xl" />
          <div className="space-y-1.5 max-w-2xl w-full">
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#1C1E21] break-words">
              {creator.displayName}
            </h1>
            <p className="text-sm font-mono text-[#65676B]">
              @{creator.username}
            </p>
            {creator.bio && (
              <p className="text-sm sm:text-base text-[#65676B] leading-relaxed pt-1">
                {creator.bio}
              </p>
            )}
          </div>

          {!isOwnPage && (
            <div className="pt-1">
              {(() => {
                const isFollowing = myFollowedCreatorIds.has(creator.uid);
                return (
                  <button
                    type="button"
                    disabled={busyFollow}
                    aria-pressed={isFollowing}
                    onClick={async () => {
                      if (busyFollow) return;
                      setBusyFollow(true);
                      try {
                        await handleFollow(creator);
                      } finally {
                        setBusyFollow(false);
                      }
                    }}
                    className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
                      isFollowing
                        ? 'bg-[#E7F3FF] text-[#1466D8] border-[#1877F2]/40 hover:bg-[#D8EAFF]'
                        : 'bg-[#1877F2] text-white border-[#1877F2] hover:bg-[#166FE5]'
                    }`}
                  >
                    {isFollowing ? (
                      <UserCheck className="w-4 h-4" />
                    ) : (
                      <UserPlus className="w-4 h-4" />
                    )}
                    <span>{isFollowing ? 'Following' : 'Follow Me'}</span>
                  </button>
                );
              })()}
            </div>
          )}
        </div>

        {/* Registered Platforms & Social Handles */}
        <div className="pt-6 border-t border-[#E4E6EB] space-y-3">
          <p className="text-xs font-medium text-[#65676B] text-center">
            Platforms and handles
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {creator.platforms.map((p) => {
              const meta = PLATFORM_MAP[p.platformId];
              const targetUrl = p.url || meta?.buildUrl(p.handle) || '#';
              return (
                <a
                  key={p.platformId}
                  href={targetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#F0F2F5] border border-[#DADDE1] rounded-xl hover:border-[#1877F2]/60 hover:bg-white transition-colors group min-w-0"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <PlatformLogoIcon platformId={p.platformId} className="w-4 h-4 shrink-0" />
                    <span className="text-sm font-semibold text-[#1C1E21] truncate">
                      {meta?.name ?? p.platformId}
                    </span>
                    <span aria-hidden="true" className="text-[#8A8D91]">
                      ·
                    </span>
                    <span className="text-xs font-mono text-[#65676B] truncate">
                      {p.handle}
                    </span>
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#65676B] group-hover:text-[#1466D8] shrink-0" />
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* 1. Ongoing & Upcoming Drops */}
      <section className="space-y-5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-bold text-[#1C1E21]">
            Upcoming &amp; Live Drops
          </h2>
          <span className="text-xs font-mono tabular-nums text-[#65676B]">
            {ongoingDrops.length} {ongoingDrops.length === 1 ? 'drop' : 'drops'}
          </span>
        </div>

        {ongoingDrops.length === 0 ? (
          <div className="bg-white border border-[#DADDE1] rounded-xl p-8 text-center text-sm text-[#65676B]">
            No upcoming drops or live streams right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {ongoingDrops.map((drop) => (
              <DropCard key={drop.id} drop={drop} showCreator={false} />
            ))}
          </div>
        )}
      </section>

      {/* 2. Ongoing Fan Polls */}
      <section className="space-y-5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-bold text-[#1C1E21]">
            Fan Polls
          </h2>
          <span className="text-xs font-mono tabular-nums text-[#65676B]">
            {ongoingPolls.length} {ongoingPolls.length === 1 ? 'poll' : 'polls'}
          </span>
        </div>

        {ongoingPolls.length === 0 ? (
          <div className="bg-white border border-[#DADDE1] rounded-xl p-8 text-center text-sm text-[#65676B]">
            No active fan polls from @{creator.username} right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {ongoingPolls.map((poll) => (
              <PollCard key={poll.id} poll={poll} showCreator={false} />
            ))}
          </div>
        )}
      </section>

      {/* 3. Past Drops (Released Videos & Ended Live Streams) */}
      {pastDrops.length > 0 && (
        <section className="space-y-5 pt-8 border-t border-[#DADDE1]">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-2xl font-bold text-[#1C1E21]">
              Past Drops
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#65676B]">
              {pastDrops.length} {pastDrops.length === 1 ? 'drop' : 'drops'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {pastDrops.map((drop) => (
              <DropCard key={drop.id} drop={drop} showCreator={false} />
            ))}
          </div>
        </section>
      )}

      {/* 4. Past Polls */}
      {pastPolls.length > 0 && (
        <section className="space-y-5 pt-8 border-t border-[#DADDE1]">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-2xl font-bold text-[#1C1E21]">
              Past Polls
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#65676B]">
              {pastPolls.length} {pastPolls.length === 1 ? 'poll' : 'polls'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {pastPolls.map((poll) => (
              <PollCard key={poll.id} poll={poll} showCreator={false} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
