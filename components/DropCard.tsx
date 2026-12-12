'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  BellRing,
  CalendarPlus,
  Check,
  ExternalLink,
  Flame,
  Loader2,
  Play,
  Radio,
} from 'lucide-react';
import type { DropItem } from '@/lib/types';
import { PLATFORM_MAP, PlatformLogoIcon } from '@/lib/platforms';
import { ALLOWED_CONTENT_TYPES, getLivestreamEndMs } from '@/lib/validation';
import { formatDropDateTime, formatDropTooltip } from '@/lib/timezone';
import { downloadDropIcsFile } from '@/lib/calendar';
import { useDrop } from './DropProvider';
import { navigateWithSpinner, useNavigationPending } from './MainTabNavigation';

function formatHypeCount(count: number): string {
  if (count >= 1000) {
    const k = count / 1000;
    return Number.isInteger(k) ? `${k}K` : `${k.toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(count);
}

function formatTimeAgo(elapsedMs: number): string {
  const totalMinutes = Math.floor(Math.max(0, elapsedMs) / 60000);
  if (totalMinutes < 1) return 'just now';
  if (totalMinutes < 60) {
    return `${totalMinutes} ${totalMinutes === 1 ? 'min' : 'mins'} ago`;
  }

  const totalHours = Math.floor(totalMinutes / 60);
  if (totalHours < 24) {
    return `${totalHours} ${totalHours === 1 ? 'hour' : 'hours'} ago`;
  }

  const totalDays = Math.floor(totalHours / 24);
  if (totalDays < 7) {
    return `${totalDays} ${totalDays === 1 ? 'day' : 'days'} ago`;
  }

  const totalWeeks = Math.floor(totalDays / 7);
  if (totalWeeks < 5) {
    return `${totalWeeks} ${totalWeeks === 1 ? 'week' : 'weeks'} ago`;
  }

  const totalMonths = Math.floor(totalDays / 30);
  if (totalMonths < 12) {
    const m = Math.max(1, totalMonths);
    return `${m} ${m === 1 ? 'month' : 'months'} ago`;
  }

  const totalYears = Math.max(1, Math.floor(totalDays / 365));
  return `${totalYears} ${totalYears === 1 ? 'year' : 'years'} ago`;
}

type DropPhase = 'upcoming' | 'video_out' | 'live_now' | 'live_ended';

interface DropCountdown {
  days: number;
  hours: number;
  mins: number;
  secs: number;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getDropLifecycle(
  drop: DropItem,
  nowMs: number
): {
  phase: DropPhase;
  statusLabel: string;
  exactDate: string;
  countdown: DropCountdown | null;
} {
  const diff = drop.scheduledAtMs - nowMs;

  if (diff > 0) {
    const exactDate = formatDropDateTime(drop.scheduledAtMs, nowMs);
    const totalSeconds = Math.max(0, Math.floor(diff / 1000));
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;

    return {
      phase: 'upcoming',
      statusLabel: '',
      exactDate,
      countdown: { days, hours, mins, secs },
    };
  }

  if (drop.contentType === 'livestream') {
    const endWithGraceMs = getLivestreamEndMs(drop);

    if (nowMs <= endWithGraceMs) {
      return {
        phase: 'live_now',
        statusLabel: 'Live now',
        exactDate: `Started ${formatTimeAgo(nowMs - drop.scheduledAtMs)}`,
        countdown: null,
      };
    }
    return {
      phase: 'live_ended',
      statusLabel: 'Live Ended',
      exactDate: `Ended ${formatTimeAgo(nowMs - endWithGraceMs)}`,
      countdown: null,
    };
  }

  return {
    phase: 'video_out',
    statusLabel: 'Video out',
    exactDate: formatTimeAgo(nowMs - drop.scheduledAtMs),
    countdown: null,
  };
}

export function DropCard({
  drop,
  matchReason,
  showCreator = true,
  showOutIndicatorDot = false,
  reminderMetaText,
  onDismissReminder,
  onEdit,
  onDelete,
}: {
  drop: DropItem;
  matchReason?: string;
  showCreator?: boolean;
  showOutIndicatorDot?: boolean;
  reminderMetaText?: string;
  onDismissReminder?: (drop: DropItem) => void;
  onEdit?: (drop: DropItem) => void;
  onDelete?: (dropId: string) => void;
}) {
  const router = useRouter();
  const nextPathname = usePathname() || '/';
  const pendingNav = useNavigationPending();
  const {
    user,
    creators,
    myHypeDropIds,
    myNotifyDropIds,
    myNotifyClickedAtMs,
    handleHype,
    handleNotify,
    markReminderActionClicked,
  } = useDrop();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [calendarSaved, setCalendarSaved] = useState(false);
  const calendarSavedTimerRef = useRef<number | null>(null);
  const [origin] = useState(() =>
    typeof window !== 'undefined' ? window.location.origin : ''
  );
  const [busyHype, setBusyHype] = useState(false);
  const [busyNotify, setBusyNotify] = useState(false);
  const isOwnDrop = Boolean(user && drop.creatorId === user.uid);
  const creatorHref = `/c/${drop.creatorUsername}`;
  const isOpeningCreator = showCreator && pendingNav?.href === creatorHref;

  const isUpcoming = nowMs < drop.scheduledAtMs;

  useEffect(() => {
    const timer = setInterval(
      () => setNowMs(Date.now()),
      isUpcoming ? 1000 : 30000
    );
    const msUntilRelease = drop.scheduledAtMs - Date.now();
    const releaseTimer =
      msUntilRelease > 0 && msUntilRelease <= 24 * 60 * 60 * 1000
        ? setTimeout(() => setNowMs(Date.now()), msUntilRelease + 25)
        : null;
    return () => {
      clearInterval(timer);
      if (releaseTimer) clearTimeout(releaseTimer);
    };
  }, [drop.scheduledAtMs, isUpcoming]);

  useEffect(() => {
    return () => {
      if (calendarSavedTimerRef.current !== null) {
        window.clearTimeout(calendarSavedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!showCalendarModal) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowCalendarModal(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showCalendarModal]);

  const isHyped = myHypeDropIds.has(drop.id);
  const isNotified = myNotifyDropIds.has(drop.id);
  const platform = PLATFORM_MAP[drop.platformId];
  const brandColor = platform?.brandColor ?? '#18181B';
  const contentTypeLabel =
    ALLOWED_CONTENT_TYPES.find((c) => c.id === drop.contentType)?.label ?? drop.contentType;
  const { phase, statusLabel, exactDate, countdown } = getDropLifecycle(drop, nowMs);
  const isHypeClosed = phase !== 'upcoming';
  const showCornerDot = Boolean(
    showOutIndicatorDot && (phase === 'video_out' || phase === 'live_now')
  );

  const creatorRecord = creators.find(
    (c) => c.uid === drop.creatorId || c.username === drop.creatorUsername
  );
  const creatorPlatform = creatorRecord?.platforms.find(
    (p) => p.platformId === drop.platformId
  );
  const socialHandle = creatorPlatform?.handle ?? `@${drop.creatorUsername}`;
  const channelUrl =
    creatorPlatform?.url?.trim() ||
    drop.directUrl?.trim() ||
    platform?.buildUrl(socialHandle) ||
    `/c/${drop.creatorUsername}`;
  const targetWatchOrJoinUrl = drop.directUrl?.trim() || channelUrl;

  const onHypeClick = async () => {
    if (busyHype) return;
    setBusyHype(true);
    try {
      await handleHype(drop);
    } finally {
      setBusyHype(false);
    }
  };

  const onNotifyClick = async () => {
    if (busyNotify) return;
    setBusyNotify(true);
    try {
      await handleNotify(drop);
    } finally {
      setBusyNotify(false);
    }
  };

  const absoluteWatchUrl =
    targetWatchOrJoinUrl.startsWith('/') && origin
      ? `${origin}${targetWatchOrJoinUrl}`
      : targetWatchOrJoinUrl;

  const calendarPayload = {
    drop,
    platformName: platform?.name ?? drop.platformId,
    socialHandle,
    watchUrl: absoluteWatchUrl,
    contentTypeLabel,
  };

  const onAddToCalendarClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setShowCalendarModal(true);
  };

  const onContinueCalendarDownload = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    downloadDropIcsFile(calendarPayload);
    setShowCalendarModal(false);
    setCalendarSaved(true);
    if (calendarSavedTimerRef.current !== null) {
      window.clearTimeout(calendarSavedTimerRef.current);
    }
    calendarSavedTimerRef.current = window.setTimeout(() => {
      setCalendarSaved(false);
      calendarSavedTimerRef.current = null;
    }, 2500);
  };

  const onCardClick = (e: React.MouseEvent<HTMLElement>) => {
    if (!showCreator) return;
    if (typeof window !== 'undefined' && window.getSelection()?.toString()) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('a, button')) return;
    navigateWithSpinner(router, creatorHref, nextPathname, `Opening @${drop.creatorUsername}...`);
  };

  const onCardKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!showCreator) return;
    if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
      e.preventDefault();
      navigateWithSpinner(router, creatorHref, nextPathname, `Opening @${drop.creatorUsername}...`);
    }
  };

  return (
    <article
      onClick={onCardClick}
      onKeyDown={onCardKeyDown}
      role={showCreator ? 'link' : undefined}
      tabIndex={showCreator ? 0 : undefined}
      aria-label={showCreator ? `${drop.title} — visit @${drop.creatorUsername}` : undefined}
      style={{
        backgroundImage: `linear-gradient(155deg, ${brandColor}0D 0%, #FFFFFF 55%, #FFFFFF 100%)`,
        borderColor: isOpeningCreator ? '#1877F2' : '#DADDE1',
      }}
      className={`relative h-full bg-white border rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all ${
        showCreator
          ? 'cursor-pointer hover:border-[#1877F2]/60 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1877F2]'
          : ''
      }`}
    >
      {showCornerDot && (
        <span
          aria-label="Drop is out — click Watch or Join"
          title="Drop is out"
          className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-[#1877F2] ring-2 ring-white pointer-events-none"
        />
      )}
      <div className="space-y-3">
        {/* Top platform + handle + lifecycle status */}
        <div
          className={`flex items-start justify-between gap-3 text-xs text-[#65676B] ${
            showCornerDot ? 'pr-4' : ''
          }`}
        >
          <div className="flex-1 min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <PlatformLogoIcon platformId={drop.platformId} className="w-6 h-6 shrink-0" />
              <span className="font-medium text-[#1C1E21] whitespace-nowrap truncate">
                {platform?.name ?? drop.platformId}
              </span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">{contentTypeLabel}</span>
            </div>
            <div className="flex items-center gap-1.5 pl-8 min-w-0">
              <p className="text-xs font-mono text-[#65676B] truncate">
                {socialHandle}
              </p>
              {showCreator && isOwnDrop && (
                <>
                  <span aria-hidden="true" className="text-xs text-[#8A8D91] shrink-0">·</span>
                  <span className="text-xs font-semibold text-[#1466D8] shrink-0">You</span>
                </>
              )}
            </div>
          </div>
          {(isOpeningCreator || statusLabel) && (
            <span
              className={`inline-flex items-center gap-1.5 font-mono tabular-nums whitespace-nowrap shrink-0 font-medium pt-0.5 ${
                isOpeningCreator
                  ? 'text-[#1466D8]'
                  : phase === 'live_now'
                  ? 'text-[#1466D8]'
                  : phase === 'video_out'
                  ? 'text-[#1C1E21]'
                  : phase === 'live_ended'
                  ? 'text-[#8A8D91]'
                  : 'text-[#65676B]'
              }`}
            >
              {isOpeningCreator ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 text-[#1877F2] animate-spin" />
                  <span>Opening...</span>
                </>
              ) : (
                statusLabel
              )}
            </span>
          )}
        </div>

        {/* Title */}
        <div className="space-y-2">
          <h3 className="font-display text-base sm:text-lg font-semibold leading-snug text-[#1C1E21] break-words">
            {drop.title}
          </h3>

          {countdown && (
            <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 max-w-full text-xs sm:text-sm bg-[#E7F3FF]/65 border border-[#1877F2]/20 rounded-md px-2.5 sm:px-3 py-1.5 w-fit">
              <span className="font-medium text-[#65676B]">Drops in</span>
              <span className="font-mono tabular-nums text-sm sm:text-[15px] font-semibold text-[#1466D8]">
                {countdown.days}d {pad2(countdown.hours)}h {pad2(countdown.mins)}m{' '}
                {pad2(countdown.secs)}s
              </span>
            </div>
          )}
        </div>

        {matchReason && (
          <p className="text-xs text-[#1466D8] font-medium">
            {matchReason}
          </p>
        )}
      </div>

      <div className="space-y-3 pt-3 border-t border-[#E4E6EB]">
        {/* Formatted Release Date & Time */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <time
            dateTime={new Date(drop.scheduledAtMs).toISOString()}
            title={formatDropTooltip(drop.scheduledAtMs)}
            suppressHydrationWarning
            className="text-xs font-mono tabular-nums text-[#65676B]"
          >
            {exactDate}
            {drop.rescheduled && phase === 'upcoming' && (
              <span className="text-[#1466D8] font-sans font-medium"> (rescheduled)</span>
            )}
          </time>
          {reminderMetaText && (
            <span className="text-xs font-mono tabular-nums text-[#65676B] whitespace-nowrap">
              {reminderMetaText}
            </span>
          )}
        </div>

        {/* Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              disabled={busyHype || isHypeClosed}
              onClick={onHypeClick}
              aria-pressed={isHyped}
              aria-label={
                isHypeClosed
                  ? `Hype period over, ${drop.hypeCount} hypes`
                  : isHyped
                  ? 'Remove hype'
                  : 'Hype drop'
              }
              title={isHypeClosed ? 'Hype period is over' : undefined}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                isHypeClosed
                  ? 'bg-[#F0F2F5] text-[#8A8D91] border-[#E4E6EB] cursor-not-allowed'
                  : isHyped
                  ? 'bg-[#1877F2] text-white border-[#1877F2] hover:bg-[#166FE5]'
                  : 'bg-white text-[#1C1E21] border-[#CED0D4] hover:border-[#1877F2]/60 hover:bg-[#F0F2F5]'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">{formatHypeCount(drop.hypeCount)}</span>
            </button>

            {phase === 'upcoming' && (
              <button
                type="button"
                onClick={onAddToCalendarClick}
                aria-label={`Download calendar event for ${drop.title}`}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  calendarSaved
                    ? 'bg-[#E7F3FF] text-[#1466D8] border-[#1877F2]/50'
                    : 'bg-white text-[#1C1E21] border-[#CED0D4] hover:border-[#1877F2]/60 hover:bg-[#F0F2F5]'
                }`}
              >
                {calendarSaved ? (
                  <Check className="w-3.5 h-3.5 text-[#1466D8]" />
                ) : (
                  <CalendarPlus className="w-3.5 h-3.5 text-[#1877F2]" />
                )}
                <span>{calendarSaved ? 'Saved .ics' : 'Add to calendar'}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 min-w-0">
            {phase === 'upcoming' && drop.directUrl && (
              <a
                href={drop.directUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-[#65676B] hover:text-[#1466D8] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Open</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            {onEdit && phase === 'upcoming' && (
              <button
                type="button"
                onClick={() => onEdit(drop)}
                className="px-2.5 py-2 text-xs font-medium text-[#1466D8] hover:underline transition-colors whitespace-nowrap shrink-0"
              >
                Edit
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(drop.id)}
                className="px-2.5 py-2 text-xs font-medium text-red-600 hover:text-red-700 transition-colors whitespace-nowrap shrink-0"
              >
                Delete
              </button>
            )}

            {phase === 'upcoming' && !isOwnDrop && (
              <button
                type="button"
                disabled={busyNotify}
                onClick={onNotifyClick}
                aria-pressed={isNotified}
                aria-label={
                  isNotified ? 'Turn off notification' : 'Notify me when this drops'
                }
                title={isNotified ? 'Notifying — click to turn off' : 'Notify me'}
                className={`inline-flex items-center justify-center p-2 rounded-lg border transition-colors shrink-0 ${
                  isNotified
                    ? 'bg-[#E7F3FF] text-[#1466D8] border-[#1877F2]/50 hover:bg-[#D8EAFF]'
                    : 'bg-white text-[#1C1E21] border-[#CED0D4] hover:border-[#1877F2]/60 hover:bg-[#F0F2F5]'
                }`}
              >
                {isNotified ? (
                  <BellRing className="w-4 h-4" />
                ) : (
                  <Bell className="w-4 h-4" />
                )}
              </button>
            )}

            {phase === 'video_out' && (
              <a
                href={channelUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  if (isNotified && (myNotifyClickedAtMs[drop.id] ?? 0) === 0) {
                    void markReminderActionClicked(drop.id);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1877F2] text-white border border-[#1877F2] hover:bg-[#166FE5] transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Video out - Watch</span>
              </a>
            )}

            {phase === 'live_now' && (
              <a
                href={targetWatchOrJoinUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  if (isNotified && (myNotifyClickedAtMs[drop.id] ?? 0) === 0) {
                    void markReminderActionClicked(drop.id);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1877F2] text-white border border-[#1877F2] hover:bg-[#166FE5] transition-colors whitespace-nowrap shrink-0"
              >
                <Radio className="w-3.5 h-3.5" />
                <span>Live now - Join</span>
              </a>
            )}

            {phase === 'live_ended' && (
              <span className="inline-flex items-center px-2.5 py-2 text-xs font-medium text-[#65676B] whitespace-nowrap shrink-0">
                Live Ended
              </span>
            )}

            {onDismissReminder && (
              <button
                type="button"
                onClick={() => onDismissReminder(drop)}
                className="px-2.5 py-2 text-xs font-medium text-[#65676B] hover:text-red-600 transition-colors whitespace-nowrap shrink-0"
              >
                Remove
              </button>
            )}
          </div>
        </div>
      </div>

      {isClient &&
        createPortal(
          <AnimatePresence>
            {showCalendarModal && phase === 'upcoming' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (e.target === e.currentTarget) {
                    setShowCalendarModal(false);
                  }
                }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 8 }}
                  transition={{ duration: 0.16 }}
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby={`calendar-modal-title-${drop.id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-sm bg-white border border-[#DADDE1] rounded-2xl shadow-xl p-5 space-y-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#E7F3FF] text-[#1877F2] flex items-center justify-center shrink-0">
                      <CalendarPlus className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h3
                        id={`calendar-modal-title-${drop.id}`}
                        className="font-display text-base font-semibold text-[#1C1E21]"
                      >
                        Add to your calendar
                      </h3>
                      <p className="text-xs font-medium text-[#65676B] truncate">
                        {drop.title} · {exactDate}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm text-[#1C1E21] leading-relaxed">
                    Tap <span className="font-semibold">Continue</span> to download the{' '}
                    <span className="font-mono text-xs bg-[#F0F2F5] px-1.5 py-0.5 rounded">
                      .ics
                    </span>{' '}
                    calendar file. Once downloaded, tap to open it—your calendar will open
                    with the title, creator, platform link, and local time already prefilled.
                    Just tap <span className="font-semibold">Save</span>.
                  </p>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowCalendarModal(false);
                      }}
                      className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#CED0D4] bg-white text-[#1C1E21] hover:bg-[#F0F2F5] transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={onContinueCalendarDownload}
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1877F2] text-white hover:bg-[#166FE5] transition-colors"
                    >
                      Continue
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </article>
  );
}
