'use client';

import React, { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import type { FanPoll } from '@/lib/types';
import { useDrop } from './DropProvider';
import { CreatorAvatar } from './CreatorAvatar';
import { MainTabLink, useNavigationPending } from './MainTabNavigation';
import { formatDropTooltip } from '@/lib/timezone';

export function PollCard({
  poll,
  showCreator = true,
  onClosePoll,
  onDeletePoll,
}: {
  poll: FanPoll;
  showCreator?: boolean;
  onClosePoll?: (pollId: string) => void;
  onDeletePoll?: (pollId: string) => void;
}) {
  const { user, creators, myPollVotes, handleVote } = useDrop();
  const pendingNav = useNavigationPending();
  const [nowMs] = useState(() => Date.now());
  const isOwnPoll = Boolean(user && poll.creatorId === user.uid);
  const creatorAvatar =
    creators.find((c) => c.uid === poll.creatorId)?.avatarUrl || poll.creatorAvatarUrl;
  const creatorHref = `/c/${poll.creatorUsername}`;
  const isOpeningCreator = showCreator && pendingNav?.href === creatorHref;

  const selectedOptionId = myPollVotes[poll.id];
  const isClosed = poll.status === 'closed' || nowMs > poll.closesAtMs;
  const isVotingBlocked = isClosed || isOwnPoll;
  const showResults = Boolean(selectedOptionId) || isClosed || isOwnPoll;

  const closesLabel = isClosed
    ? 'Closed'
    : `Closes ${new Date(poll.closesAtMs).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      })}`;

  const onSelectOption = (optionId: string) => {
    if (isVotingBlocked || selectedOptionId === optionId) return;
    void handleVote(poll, optionId);
  };

  return (
    <article className="h-full bg-white border border-[#DADDE1] rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4">
      <div className="space-y-4">
        {/* Header Metadata */}
        <div className="flex items-center justify-between gap-3 text-xs text-[#65676B]">
          {showCreator ? (
            <MainTabLink
              href={creatorHref}
              transitionLabel={`Opening @${poll.creatorUsername}...`}
              className="flex items-center gap-2 min-w-0 group"
            >
              <CreatorAvatar src={creatorAvatar} name={poll.creatorDisplayName} size="sm" />
              <span className="font-medium text-[#1C1E21] group-hover:text-[#1466D8] group-hover:underline truncate">
                {poll.creatorDisplayName}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">@{poll.creatorUsername}</span>
              {isOwnPoll && (
                <>
                  <span aria-hidden="true" className="shrink-0">·</span>
                  <span className="font-semibold text-[#1466D8] shrink-0">You</span>
                </>
              )}
              {isOpeningCreator && (
                <Loader2 className="w-3.5 h-3.5 text-[#1877F2] animate-spin shrink-0" />
              )}
            </MainTabLink>
          ) : (
            <span className="font-medium text-[#1C1E21]">Fan poll</span>
          )}
          <span
            title={isClosed ? undefined : formatDropTooltip(poll.closesAtMs)}
            suppressHydrationWarning
            className={`font-mono tabular-nums whitespace-nowrap shrink-0 ${
              isClosed ? 'text-[#65676B]' : 'text-[#1466D8] font-medium'
            }`}
          >
            {closesLabel}
          </span>
        </div>

        {/* Question */}
        <h3 className="font-display text-base sm:text-lg font-semibold leading-snug text-[#1C1E21] break-words">
          {poll.question}
        </h3>

        {/* Poll Options */}
        <div className="space-y-2">
          {poll.options.map((opt) => {
            const count = poll.voteCounts?.[opt.id] ?? 0;
            const pct =
              poll.totalVotes > 0 ? Math.round((count / poll.totalVotes) * 100) : 0;
            const isChosen = selectedOptionId === opt.id;

            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={isChosen}
                disabled={isVotingBlocked || isChosen}
                onClick={() => onSelectOption(opt.id)}
                className={`relative w-full text-left px-3.5 py-2.5 rounded-lg border overflow-hidden transition-colors ${
                  isChosen
                    ? 'border-[#1877F2] bg-[#E7F3FF]/70 cursor-default'
                    : isVotingBlocked
                    ? 'border-[#E4E6EB] bg-[#F0F2F5]/70 cursor-default'
                    : selectedOptionId
                    ? 'border-[#CED0D4] bg-[#F0F2F5]/70 hover:border-[#1877F2]/60 hover:bg-[#E7F3FF]/35 cursor-pointer'
                    : 'border-[#CED0D4] bg-white hover:border-[#1877F2]/60 hover:bg-[#F0F2F5]/50 cursor-pointer'
                }`}
              >
                {showResults && (
                  <div
                    className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                      isChosen ? 'bg-[#1877F2]/15' : 'bg-[#E4E6EB]'
                    }`}
                    style={{ width: `${pct}%` }}
                    aria-hidden="true"
                  />
                )}
                <div className="relative flex items-center justify-between gap-3 text-sm">
                  <span className="flex items-center gap-2 font-medium text-[#1C1E21] min-w-0">
                    {isChosen && <Check className="w-4 h-4 text-[#1877F2] shrink-0" />}
                    <span className="text-left break-words leading-snug">{opt.label}</span>
                  </span>
                  {showResults && (
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#1C1E21] whitespace-nowrap shrink-0">
                      {pct}%
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 pt-3 border-t border-[#E4E6EB] text-xs text-[#65676B]">
        <span className="font-mono tabular-nums whitespace-nowrap">
          {poll.totalVotes.toLocaleString()} {poll.totalVotes === 1 ? 'vote' : 'votes'}
        </span>
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {!isVotingBlocked && (
            <span>
              {selectedOptionId ? 'Tap another option to change vote' : 'Tap an option to vote'}
            </span>
          )}
          {onClosePoll && !isClosed && (
            <button
              type="button"
              onClick={() => onClosePoll(poll.id)}
              className="font-medium text-[#1466D8] hover:underline transition-colors"
            >
              Close poll
            </button>
          )}
          {onDeletePoll && (
            <button
              type="button"
              onClick={() => onDeletePoll(poll.id)}
              className="font-medium text-red-600 hover:text-red-700 transition-colors"
            >
              Delete
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
