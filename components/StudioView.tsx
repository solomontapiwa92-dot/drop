'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  CalendarPlus,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Layers,
  Loader2,
  Plus,
  Trash2,
  UserCog,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { useDrop } from '@/components/DropProvider';
import { MainTabLink, useNavigationPending } from '@/components/MainTabNavigation';
import { DropCard } from '@/components/DropCard';
import { PollCard } from '@/components/PollCard';
import { PLATFORM_MAP, PlatformLogoIcon } from '@/lib/platforms';
import {
  closePoll,
  createDrop,
  createPoll,
  deleteDrop,
  deletePoll,
  updateDrop,
} from '@/lib/drop-service';
import {
  ALLOWED_CONTENT_TYPES,
  DURATION_MAX_MINUTES,
  DURATION_MIN_MINUTES,
  getLivestreamEndMs,
  isLivestreamEnded,
  POLL_OPTION_MAX,
  POLL_QUESTION_MAX,
  TITLE_MAX,
} from '@/lib/validation';
import { parseLocalDateTimeInput } from '@/lib/timezone';
import type {
  ContentType,
  CreatorProfile,
  DropItem,
  PlatformId,
} from '@/lib/types';

type StudioTab = 'drop' | 'poll' | 'schedule';

function formatDateTimeLocal(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function getDefaultDateTimeLocal(): string {
  return formatDateTimeLocal(Date.now() + 24 * 60 * 60 * 1000);
}

export function StudioView() {
  const { user, authReady, myCreatorProfile, openAuthPrompt } = useDrop();

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-16">
        <div className="h-64 bg-white border border-[#DADDE1] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <div className="bg-white border border-[#DADDE1] rounded-2xl p-6 sm:p-10 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#1466D8]">Creator Studio</p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1E21]">
              Register your creator hub and schedule every drop in one place
            </h1>
            <p className="text-base text-[#65676B] leading-relaxed">
              Sign in with Google to claim your <span className="font-mono text-[#1C1E21]">/c/username</span>{' '}
              page, pick your platforms from our full logo grid, schedule upcoming drops, and run fan polls.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              openAuthPrompt('Sign in with Google to register your creator profile and open Creator Studio.')
            }
            className="px-5 py-3 text-sm font-semibold text-white bg-[#1877F2] rounded-xl hover:bg-[#166FE5] transition-colors"
          >
            Sign in with Google to continue
          </button>
        </div>
      </div>
    );
  }

  const workspaceKey = `${user.uid}_${myCreatorProfile?.username ?? 'unregistered'}`;
  return (
    <StudioWorkspace
      key={workspaceKey}
      user={user}
      myCreatorProfile={myCreatorProfile}
    />
  );
}

function StudioWorkspace({
  user,
  myCreatorProfile,
}: {
  user: User;
  myCreatorProfile: CreatorProfile | null;
}) {
  const { drops, polls, openProfileModal, showToast } = useDrop();
  const pendingNav = useNavigationPending();

  const [activeTab, setActiveTab] = useState<StudioTab>('drop');
  const [sectionMenuOpen, setSectionMenuOpen] = useState(false);
  const sectionMenuRef = useRef<HTMLDivElement | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Create Drop Form State
  const [dropTitle, setDropTitle] = useState('');
  const [dropPlatform, setDropPlatform] = useState<PlatformId>(
    () => myCreatorProfile?.platformIds[0] ?? 'youtube'
  );
  const [dropContentType, setDropContentType] = useState<ContentType>('video');
  const [dropDateTime, setDropDateTime] = useState<string>(getDefaultDateTimeLocal);
  const [dropDirectUrl, setDropDirectUrl] = useState('');
  const [dropDurationMinutes, setDropDurationMinutes] = useState('60');
  const [savingDrop, setSavingDrop] = useState(false);
  const [dropError, setDropError] = useState<string | null>(null);

  // Edit Existing Drop State
  const [editingDropId, setEditingDropId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDateTime, setEditDateTime] = useState('');
  const [editDirectUrl, setEditDirectUrl] = useState('');
  const [editDurationMinutes, setEditDurationMinutes] = useState('60');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Create Poll Form State
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [pollDurationDays, setPollDurationDays] = useState(3);
  const [savingPoll, setSavingPoll] = useState(false);
  const [pollError, setPollError] = useState<string | null>(null);

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!sectionMenuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        sectionMenuRef.current &&
        !sectionMenuRef.current.contains(event.target as Node)
      ) {
        setSectionMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSectionMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [sectionMenuOpen]);

  const myDrops = useMemo(
    () =>
      drops
        .filter((d) => d.creatorId === user.uid)
        .sort((a, b) => a.scheduledAtMs - b.scheduledAtMs),
    [drops, user.uid]
  );

  const { upcomingMyDrops, publishedMyDrops } = useMemo(() => {
    const upcoming: DropItem[] = [];
    const published: DropItem[] = [];

    const isLiveNow = (d: DropItem) =>
      d.contentType === 'livestream' &&
      d.scheduledAtMs <= nowMs &&
      nowMs <= getLivestreamEndMs(d);

    for (const d of myDrops) {
      if (isLivestreamEnded(d, nowMs)) continue;
      if (d.scheduledAtMs > nowMs || isLiveNow(d)) {
        upcoming.push(d);
      } else {
        published.push(d);
      }
    }

    upcoming.sort((a, b) => {
      const aLive = isLiveNow(a) ? 0 : 1;
      const bLive = isLiveNow(b) ? 0 : 1;
      if (aLive !== bLive) return aLive - bLive;
      return a.scheduledAtMs - b.scheduledAtMs;
    });

    published.sort((a, b) => b.scheduledAtMs - a.scheduledAtMs);

    return { upcomingMyDrops: upcoming, publishedMyDrops: published };
  }, [myDrops, nowMs]);

  const myPolls = useMemo(
    () => polls.filter((p) => p.creatorId === user.uid),
    [polls, user.uid]
  );

  const shareUrl = useMemo(() => {
    if (!myCreatorProfile) return '';
    if (typeof window === 'undefined') return `/c/${myCreatorProfile.username}`;
    return `${window.location.origin}/c/${myCreatorProfile.username}`;
  }, [myCreatorProfile]);

  const copyCreatorLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      showToast('Creator page link copied!');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast('Copy the URL from the address bar');
    }
  };

  const effectiveDropPlatform: PlatformId =
    myCreatorProfile && myCreatorProfile.platformIds.includes(dropPlatform)
      ? dropPlatform
      : myCreatorProfile?.platformIds[0] ?? 'youtube';

  const onCreateDrop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myCreatorProfile) return;
    setDropError(null);
    setSavingDrop(true);
    try {
      const parsedMs = parseLocalDateTimeInput(dropDateTime);
      if (!Number.isFinite(parsedMs) || parsedMs <= 0) {
        throw new Error('Pick a valid release date and time.');
      }
      const isLivestream = dropContentType === 'livestream';
      const parsedDuration = Math.round(Number(dropDurationMinutes));
      if (
        isLivestream &&
        (!Number.isFinite(parsedDuration) ||
          parsedDuration < DURATION_MIN_MINUTES ||
          parsedDuration > DURATION_MAX_MINUTES)
      ) {
        throw new Error(
          `Expected duration must be between ${DURATION_MIN_MINUTES} and ${DURATION_MAX_MINUTES} minutes.`
        );
      }

      await createDrop(myCreatorProfile, {
        title: dropTitle,
        description: '',
        platformId: effectiveDropPlatform,
        contentType: dropContentType,
        category: 'Creator Drop',
        scheduledAtMs: parsedMs,
        expectedDurationMinutes: isLivestream ? parsedDuration : undefined,
        directUrl: isLivestream ? dropDirectUrl : '',
      });
      setDropTitle('');
      setDropDirectUrl('');
      setDropDurationMinutes('60');
      showToast('Drop scheduled and published!');
      setActiveTab('schedule');
    } catch (err) {
      setDropError(err instanceof Error ? err.message : 'Failed to schedule drop.');
    } finally {
      setSavingDrop(false);
    }
  };

  const startEditingDrop = (drop: DropItem) => {
    if (Date.now() >= drop.scheduledAtMs) {
      showToast('This drop is already out and can no longer be edited.');
      return;
    }
    setEditingDropId(drop.id);
    setEditTitle(drop.title);
    setEditDateTime(formatDateTimeLocal(drop.scheduledAtMs));
    setEditDirectUrl(drop.contentType === 'livestream' ? drop.directUrl ?? '' : '');
    setEditDurationMinutes(
      drop.contentType === 'livestream' ? String(drop.expectedDurationMinutes ?? 60) : '60'
    );
    setEditError(null);
  };

  const cancelEditingDrop = () => {
    setEditingDropId(null);
    setEditError(null);
  };

  const onSaveEditDrop = async (e: React.FormEvent, dropId: string) => {
    e.preventDefault();
    setEditError(null);
    setSavingEdit(true);
    try {
      const targetDrop = myDrops.find((d) => d.id === dropId);
      const parsedMs = parseLocalDateTimeInput(editDateTime);
      if (!Number.isFinite(parsedMs) || parsedMs <= 0) {
        throw new Error('Pick a valid release date and time.');
      }
      const isLivestream = targetDrop?.contentType === 'livestream';
      const parsedDuration = Math.round(Number(editDurationMinutes));
      if (
        isLivestream &&
        (!Number.isFinite(parsedDuration) ||
          parsedDuration < DURATION_MIN_MINUTES ||
          parsedDuration > DURATION_MAX_MINUTES)
      ) {
        throw new Error(
          `Expected duration must be between ${DURATION_MIN_MINUTES} and ${DURATION_MAX_MINUTES} minutes.`
        );
      }

      await updateDrop(dropId, {
        title: editTitle,
        scheduledAtMs: parsedMs,
        expectedDurationMinutes: isLivestream ? parsedDuration : undefined,
        directUrl: isLivestream ? editDirectUrl : '',
        previousScheduledAtMs: targetDrop?.scheduledAtMs,
      });
      setEditingDropId(null);
      showToast('Drop updated!');
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update drop.');
    } finally {
      setSavingEdit(false);
    }
  };

  const onCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myCreatorProfile) return;
    setPollError(null);
    setSavingPoll(true);
    try {
      const closesAtMs = Date.now() + pollDurationDays * 24 * 60 * 60 * 1000;
      await createPoll(myCreatorProfile, {
        question: pollQuestion,
        options: pollOptions,
        closesAtMs,
      });
      setPollQuestion('');
      setPollOptions(['', '']);
      showToast('Fan poll published!');
    } catch (err) {
      setPollError(err instanceof Error ? err.message : 'Failed to publish poll.');
    } finally {
      setSavingPoll(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6 sm:space-y-8">
      {/* Top Studio Header + Shareable Link Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#DADDE1]">
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-semibold text-[#1466D8]">Creator Studio</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1E21] break-words">
            {myCreatorProfile ? myCreatorProfile.displayName : 'Complete Creator Registration'}
          </h1>
          <p className="text-sm text-[#65676B]">
            {myCreatorProfile
              ? 'Publish scheduled drops, manage your release timeline, and ask fans what to make next.'
              : 'Set up your Profile & Platforms from the top-right menu to unlock Drop scheduling and Fan Polls.'}
          </p>
        </div>

        {myCreatorProfile && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={copyCreatorLink}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#1C1E21] bg-white border border-[#CED0D4] rounded-lg hover:border-[#1877F2]/60 hover:bg-[#F0F2F5] transition-colors"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-[#1877F2]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Copied link' : 'Copy creator link'}</span>
            </button>
            <MainTabLink
              href={`/c/${myCreatorProfile.username}`}
              transitionLabel={`Opening @${myCreatorProfile.username}...`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1877F2] rounded-lg hover:bg-[#166FE5] transition-colors"
            >
              <span>View /c/{myCreatorProfile.username}</span>
              {pendingNav?.href === `/c/${myCreatorProfile.username}` ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ExternalLink className="w-3.5 h-3.5" />
              )}
            </MainTabLink>
          </div>
        )}
      </div>

      {!myCreatorProfile ? (
        <div className="bg-white border border-[#DADDE1] rounded-2xl p-6 sm:p-10 space-y-5">
          <div className="space-y-2 max-w-xl">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1C1E21]">
              Set up Profile &amp; Platforms first
            </h2>
            <p className="text-sm text-[#65676B] leading-relaxed">
              Claim your <span className="font-mono text-[#1C1E21]">/c/username</span> page and choose at least one platform in Profile &amp; Platforms before scheduling drops or creating fan polls.
            </p>
          </div>
          <button
            type="button"
            onClick={openProfileModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1877F2] rounded-xl hover:bg-[#166FE5] transition-colors"
          >
            <UserCog className="w-4 h-4" />
            <span>Open Profile &amp; Platforms</span>
          </button>
        </div>
      ) : (
        <>
          {/* Studio Section Dropdown Menu */}
          {(() => {
            const studioSections: {
              id: StudioTab;
              label: string;
              icon: React.ComponentType<{ className?: string }>;
            }[] = [
              { id: 'drop', label: '1. Schedule a Drop', icon: CalendarPlus },
              { id: 'poll', label: '2. Fan Polls', icon: BarChart3 },
              { id: 'schedule', label: `My Drops (${myDrops.length})`, icon: Layers },
            ];
            const currentSection =
              studioSections.find((s) => s.id === activeTab) ?? studioSections[0];
            const CurrentIcon = currentSection.icon;

            return (
              <div ref={sectionMenuRef} className="relative w-full sm:w-80">
                <button
                  type="button"
                  onClick={() => setSectionMenuOpen((prev) => !prev)}
                  aria-expanded={sectionMenuOpen}
                  aria-haspopup="listbox"
                  aria-label="Select Creator Studio section"
                  className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-sm font-semibold rounded-xl border bg-white transition-colors ${
                    sectionMenuOpen
                      ? 'border-[#1877F2] text-[#1466D8] ring-2 ring-[#1877F2]/15'
                      : 'border-[#DADDE1] text-[#1C1E21] hover:border-[#1877F2]/60'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <CurrentIcon className="w-4 h-4 text-[#1877F2] shrink-0" />
                    <span className="truncate">{currentSection.label}</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#65676B] shrink-0 transition-transform duration-150 ${
                      sectionMenuOpen ? 'rotate-180 text-[#1466D8]' : ''
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {sectionMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -4, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.98 }}
                      transition={{ duration: 0.14 }}
                      role="listbox"
                      aria-label="Creator Studio sections"
                      className="absolute left-0 right-0 top-full mt-2 bg-white border border-[#DADDE1] rounded-xl shadow-lg p-1.5 z-30 space-y-0.5"
                    >
                      {studioSections.map((section) => {
                        const SectionIcon = section.icon;
                        const isSelected = activeTab === section.id;
                        return (
                          <button
                            key={section.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              setActiveTab(section.id);
                              setSectionMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm rounded-lg transition-colors text-left ${
                              isSelected
                                ? 'bg-[#E7F3FF] text-[#1466D8] font-semibold'
                                : 'text-[#1C1E21] font-medium hover:bg-[#F0F2F5]'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <SectionIcon
                                className={`w-4 h-4 shrink-0 ${
                                  isSelected ? 'text-[#1466D8]' : 'text-[#65676B]'
                                }`}
                              />
                              <span className="truncate">{section.label}</span>
                            </span>
                            {isSelected && (
                              <Check className="w-4 h-4 text-[#1466D8] shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })()}

          {/* Tab 1: Create a Drop */}
          {activeTab === 'drop' && (
            <form
              onSubmit={onCreateDrop}
              className="bg-white border border-[#DADDE1] rounded-2xl p-4 sm:p-8 space-y-6"
            >
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-[#1C1E21]">
              Schedule a new Drop
            </h2>
            <p className="text-sm text-[#65676B]">
              Choose one of your registered platforms, pick the format, and set the drop date &amp; time.
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="drop-title" className="block text-sm font-medium text-[#1C1E21]">
              Drop title
            </label>
            <input
              id="drop-title"
              type="text"
              value={dropTitle}
              onChange={(e) => setDropTitle(e.target.value)}
              placeholder="e.g. Recording an Entire Ambient EP Using Only Tape Loops"
              maxLength={TITLE_MAX}
              required
              className="w-full px-3.5 py-2.5 text-sm border border-[#CED0D4] rounded-lg focus:outline-none focus:border-[#1877F2]"
            />
          </div>

          {/* Registered Platform Selector */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-[#1C1E21]">
              Platform (from your registered platforms)
            </p>
            <div className="flex flex-wrap gap-2.5">
              {myCreatorProfile.platforms.map((p) => {
                const meta = PLATFORM_MAP[p.platformId];
                const active = effectiveDropPlatform === p.platformId;
                return (
                  <button
                    key={p.platformId}
                    type="button"
                    onClick={() => setDropPlatform(p.platformId)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg border transition-colors ${
                      active
                        ? 'border-[#1877F2] bg-[#1877F2] text-white'
                        : 'border-[#CED0D4] bg-white text-[#1C1E21] hover:border-[#1877F2]/60 hover:bg-[#E7F3FF]/40'
                    }`}
                  >
                    <PlatformLogoIcon platformId={p.platformId} className="w-4 h-4" />
                    <span>{meta?.name ?? p.platformId}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2 min-w-0">
              <label htmlFor="drop-type" className="block text-sm font-medium text-[#1C1E21]">
                Type of content
              </label>
              <select
                id="drop-type"
                value={dropContentType}
                onChange={(e) => setDropContentType(e.target.value as ContentType)}
                className="w-full min-w-0 px-3.5 py-2.5 text-sm bg-white border border-[#CED0D4] rounded-lg focus:outline-none focus:border-[#1877F2]"
              >
                {ALLOWED_CONTENT_TYPES.filter(
                  (ct) => ct.id === 'video' || ct.id === 'livestream'
                ).map((ct) => (
                  <option key={ct.id} value={ct.id}>
                    {ct.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 min-w-0">
              <label htmlFor="drop-datetime" className="block text-sm font-medium text-[#1C1E21]">
                Date and time of dropping
              </label>
              <input
                id="drop-datetime"
                type="datetime-local"
                value={dropDateTime}
                onChange={(e) => setDropDateTime(e.target.value)}
                required
                className="w-full min-w-0 max-w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#CED0D4] rounded-lg focus:outline-none focus:border-[#1877F2]"
              />
            </div>

            {dropContentType === 'livestream' && (
              <>
                <div className="space-y-2 min-w-0">
                  <label htmlFor="drop-duration" className="block text-sm font-medium text-[#1C1E21]">
                    Expected duration (minutes)
                  </label>
                  <input
                    id="drop-duration"
                    type="number"
                    min={DURATION_MIN_MINUTES}
                    max={DURATION_MAX_MINUTES}
                    step={1}
                    value={dropDurationMinutes}
                    onChange={(e) => setDropDurationMinutes(e.target.value)}
                    placeholder="60"
                    required
                    className="w-full min-w-0 px-3.5 py-2.5 text-sm font-mono bg-white border border-[#CED0D4] rounded-lg focus:outline-none focus:border-[#1877F2]"
                  />
                  <p className="text-xs text-[#65676B]">
                    Stream stays live for this duration plus a 10-minute grace period before auto-removing.
                  </p>
                </div>

                <div className="space-y-2 min-w-0">
                  <label htmlFor="drop-url" className="block text-sm font-medium text-[#1C1E21]">
                    Live stream link (optional)
                  </label>
                  <input
                    id="drop-url"
                    type="url"
                    value={dropDirectUrl}
                    onChange={(e) => setDropDirectUrl(e.target.value)}
                    placeholder="https://twitch.tv/... or https://youtube.com/live/..."
                    maxLength={300}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#CED0D4] rounded-lg focus:outline-none focus:border-[#1877F2]"
                  />
                </div>
              </>
            )}
          </div>

          {dropError && <p className="text-sm text-red-600 font-medium">{dropError}</p>}

          <div className="flex justify-end pt-4 border-t border-[#E4E6EB]">
            <button
              type="submit"
              disabled={savingDrop}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-[#1877F2] rounded-xl hover:bg-[#166FE5] disabled:opacity-60 transition-colors"
            >
              {savingDrop ? 'Publishing Drop...' : 'Publish Drop Card'}
            </button>
          </div>
        </form>
      )}

      {/* Tab 2: Fan Polls */}
      {activeTab === 'poll' && (
        <div className="space-y-8">
          <form
            onSubmit={onCreatePoll}
            className="bg-white border border-[#DADDE1] rounded-2xl p-4 sm:p-8 space-y-6"
          >
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-[#1C1E21]">
                Create a Fan Poll
              </h2>
              <p className="text-sm text-[#65676B]">
                Give fans 2 to 6 choices to vote on what you should create or stream next.
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="poll-question" className="block text-sm font-medium text-[#1C1E21]">
                Poll question
              </label>
              <input
                id="poll-question"
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="e.g. Which topic should I film for next Friday’s deep dive?"
                maxLength={POLL_QUESTION_MAX}
                required
                className="w-full px-3.5 py-2.5 text-sm border border-[#CED0D4] rounded-lg focus:outline-none focus:border-[#1877F2]"
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-[#1C1E21]">Options</p>
                {pollOptions.length < 6 && (
                  <button
                    type="button"
                    onClick={() => setPollOptions([...pollOptions, ''])}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1466D8] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add option</span>
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) =>
                        setPollOptions(
                          pollOptions.map((val, i) => (i === idx ? e.target.value : val))
                        )
                      }
                      placeholder={`Option ${idx + 1}`}
                      maxLength={POLL_OPTION_MAX}
                      required={idx < 2}
                      className="flex-1 min-w-0 px-3.5 py-2 text-sm border border-[#CED0D4] rounded-lg focus:outline-none focus:border-[#1877F2]"
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPollOptions(pollOptions.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove option ${idx + 1}`}
                        className="p-2 text-[#65676B] hover:text-red-600 transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="w-full sm:max-w-xs space-y-2">
              <label htmlFor="poll-duration" className="block text-sm font-medium text-[#1C1E21]">
                Voting window
              </label>
              <select
                id="poll-duration"
                value={pollDurationDays}
                onChange={(e) => setPollDurationDays(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CED0D4] rounded-lg focus:outline-none focus:border-[#1877F2]"
              >
                <option value={1}>24 hours</option>
                <option value={3}>3 days</option>
                <option value={7}>7 days</option>
                <option value={14}>14 days</option>
              </select>
            </div>

            {pollError && <p className="text-sm text-red-600 font-medium">{pollError}</p>}

            <div className="flex justify-end pt-4 border-t border-[#E4E6EB]">
              <button
                type="submit"
                disabled={savingPoll}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-[#1877F2] rounded-xl hover:bg-[#166FE5] disabled:opacity-60 transition-colors"
              >
                {savingPoll ? 'Publishing Poll...' : 'Launch Fan Poll'}
              </button>
            </div>
          </form>

          {myPolls.length > 0 && (
            <div className="space-y-4">
              <h3 className="font-display text-xl font-bold text-[#1C1E21]">
                Your Active &amp; Past Polls
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {myPolls.map((poll) => (
                  <PollCard
                    key={poll.id}
                    poll={poll}
                    showCreator={false}
                    onClosePoll={async (id) => {
                      await closePoll(id);
                      showToast('Poll closed');
                    }}
                    onDeletePoll={async (id) => {
                      await deletePoll(id);
                      showToast('Poll deleted');
                    }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: My Scheduled Drops */}
      {activeTab === 'schedule' && (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-bold text-[#1C1E21]">
              My Drops
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('drop')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1877F2] rounded-lg hover:bg-[#166FE5] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Schedule Drop</span>
            </button>
          </div>

          {myDrops.length === 0 ? (
            <div className="bg-white border border-[#DADDE1] rounded-xl p-10 text-center space-y-3">
              <p className="font-display text-lg font-semibold text-[#1C1E21]">
                No drops scheduled yet
              </p>
              <p className="text-sm text-[#65676B]">
                Publish your first drop so fans can hype it and set reminders on your public page.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('drop')}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1877F2] rounded-lg hover:bg-[#166FE5] transition-colors"
              >
                Schedule your first Drop
              </button>
            </div>
          ) : (
            <div className="space-y-10">
              {/* Upcoming Drops */}
              <section className="space-y-4">
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="font-display text-xl font-bold text-[#1C1E21]">
                    Upcoming
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-[#65676B]">
                    {upcomingMyDrops.length}
                  </span>
                </div>

                {upcomingMyDrops.length === 0 ? (
                  <p className="text-sm text-[#65676B] bg-white border border-[#DADDE1] rounded-xl p-6">
                    No upcoming drops scheduled right now.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {upcomingMyDrops.map((drop) => {
                      if (editingDropId === drop.id) {
                        const platformMeta = PLATFORM_MAP[drop.platformId];
                        return (
                          <form
                            key={drop.id}
                            onSubmit={(e) => onSaveEditDrop(e, drop.id)}
                            className="bg-white border-2 border-[#1877F2] rounded-xl p-5 flex flex-col justify-between gap-4"
                          >
                            <div className="space-y-4">
                              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E4E6EB]">
                                <div className="flex items-center gap-2 text-xs font-medium text-[#1C1E21]">
                                  <PlatformLogoIcon platformId={drop.platformId} className="w-4 h-4 shrink-0" />
                                  <span>{platformMeta?.name ?? drop.platformId}</span>
                                  <span aria-hidden="true" className="text-[#8A8D91]">·</span>
                                  <span className="text-[#1466D8] font-semibold">Editing Drop</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={cancelEditingDrop}
                                  className="text-xs font-medium text-[#65676B] hover:text-[#1C1E21]"
                                >
                                  Cancel
                                </button>
                              </div>

                              <div className="space-y-1.5">
                                <label
                                  htmlFor={`edit-title-${drop.id}`}
                                  className="block text-xs font-medium text-[#1C1E21]"
                                >
                                  Drop title
                                </label>
                                <input
                                  id={`edit-title-${drop.id}`}
                                  type="text"
                                  value={editTitle}
                                  onChange={(e) => setEditTitle(e.target.value)}
                                  maxLength={TITLE_MAX}
                                  required
                                  className="w-full px-3 py-2 text-sm border border-[#CED0D4] rounded-lg focus:outline-none focus:border-[#1877F2]"
                                />
                              </div>

                              <div className="space-y-1.5 min-w-0">
                                <label
                                  htmlFor={`edit-time-${drop.id}`}
                                  className="block text-xs font-medium text-[#1C1E21]"
                                >
                                  Date and time of dropping
                                </label>
                                <input
                                  id={`edit-time-${drop.id}`}
                                  type="datetime-local"
                                  value={editDateTime}
                                  onChange={(e) => setEditDateTime(e.target.value)}
                                  required
                                  className="w-full min-w-0 max-w-full px-3 py-2 text-sm font-mono border border-[#CED0D4] rounded-lg focus:outline-none focus:border-[#1877F2]"
                                />
                              </div>

                              {drop.contentType === 'livestream' && (
                                <>
                                  <div className="space-y-1.5 min-w-0">
                                    <label
                                      htmlFor={`edit-duration-${drop.id}`}
                                      className="block text-xs font-medium text-[#1C1E21]"
                                    >
                                      Expected duration (minutes)
                                    </label>
                                    <input
                                      id={`edit-duration-${drop.id}`}
                                      type="number"
                                      min={DURATION_MIN_MINUTES}
                                      max={DURATION_MAX_MINUTES}
                                      step={1}
                                      value={editDurationMinutes}
                                      onChange={(e) => setEditDurationMinutes(e.target.value)}
                                      placeholder="60"
                                      required
                                      className="w-full min-w-0 px-3 py-2 text-sm font-mono border border-[#CED0D4] rounded-lg focus:outline-none focus:border-[#1877F2]"
                                    />
                                  </div>

                                  <div className="space-y-1.5">
                                    <label
                                      htmlFor={`edit-link-${drop.id}`}
                                      className="block text-xs font-medium text-[#1C1E21]"
                                    >
                                      Live stream link (optional)
                                    </label>
                                    <input
                                      id={`edit-link-${drop.id}`}
                                      type="url"
                                      value={editDirectUrl}
                                      onChange={(e) => setEditDirectUrl(e.target.value)}
                                      placeholder="https://twitch.tv/... or https://youtube.com/live/..."
                                      maxLength={300}
                                      className="w-full px-3 py-2 text-sm border border-[#CED0D4] rounded-lg focus:outline-none focus:border-[#1877F2]"
                                    />
                                  </div>
                                </>
                              )}

                              {editError && (
                                <p className="text-xs font-medium text-red-600">{editError}</p>
                              )}
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E4E6EB]">
                              <button
                                type="button"
                                onClick={cancelEditingDrop}
                                className="px-3.5 py-2 text-xs font-medium text-[#1C1E21] bg-[#E4E6EB] rounded-lg hover:bg-[#D8DADF] transition-colors"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                disabled={savingEdit}
                                className="px-4 py-2 text-xs font-semibold text-white bg-[#1877F2] rounded-lg hover:bg-[#166FE5] disabled:opacity-60 transition-colors"
                              >
                                {savingEdit ? 'Saving...' : 'Save changes'}
                              </button>
                            </div>
                          </form>
                        );
                      }

                      return (
                        <DropCard
                          key={drop.id}
                          drop={drop}
                          showCreator={false}
                          onEdit={startEditingDrop}
                          onDelete={async (id) => {
                            await deleteDrop(id);
                            showToast('Drop deleted');
                          }}
                        />
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Published / Past Drops */}
              {publishedMyDrops.length > 0 && (
                <section className="space-y-4 pt-6 border-t border-[#DADDE1]">
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="font-display text-xl font-bold text-[#1C1E21]">
                      Published Drops
                    </h3>
                    <span className="text-xs font-mono tabular-nums text-[#65676B]">
                      {publishedMyDrops.length}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {publishedMyDrops.map((drop) => (
                      <DropCard
                        key={drop.id}
                        drop={drop}
                        showCreator={false}
                        onDelete={async (id) => {
                          await deleteDrop(id);
                          showToast('Drop deleted');
                        }}
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      )}
        </>
      )}
    </div>
  );
}
