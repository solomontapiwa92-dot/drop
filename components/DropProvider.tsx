'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '@/lib/firebase';
import type {
  CreatorProfile,
  DropItem,
  FanPoll,
  PlatformId,
  UserPreferences,
} from '@/lib/types';
import {
  cleanupDropNotificationSafe,
  cleanupShowcaseMockDataIfAdmin,
  deleteEndedLivestreamDrop,
  deleteUserAccountData,
  markCreatorUpdatesSeen,
  markDropNotificationClicked,
  markDropNotificationTriggered,
  markDropPreNotificationTriggered,
  saveUserPreferences,
  toggleCreatorFollow,
  toggleDropHype,
  toggleDropNotification,
  voteOnPoll,
} from '@/lib/drop-service';
import { getLivestreamEndMs, isLivestreamEnded } from '@/lib/validation';
import { playHypeSound, playReminderDing, unlockNotificationAudio } from '@/lib/notification-sound';

function getItemCreatedMs(createdAt: unknown): number {
  if (createdAt && typeof (createdAt as { toMillis?: () => number }).toMillis === 'function') {
    return (createdAt as { toMillis: () => number }).toMillis();
  }
  if (typeof createdAt === 'number' && Number.isFinite(createdAt)) {
    return createdAt;
  }
  if (createdAt instanceof Date) {
    return createdAt.getTime();
  }
  return 0;
}

interface AuthPromptState {
  open: boolean;
  reason: string;
}

interface DropContextValue {
  user: User | null;
  authReady: boolean;
  dataLoading: boolean;
  creators: CreatorProfile[];
  myCreatorProfile: CreatorProfile | null;
  drops: DropItem[];
  polls: FanPoll[];
  myHypeDropIds: Set<string>;
  myNotifyDropIds: Set<string>;
  myNotifyPreNotifiedAtMs: Record<string, number>;
  myNotifyNotifiedAtMs: Record<string, number>;
  myNotifyClickedAtMs: Record<string, number>;
  unreadReminderCount: number;
  myFollowedCreatorIds: Set<string>;
  myFollowedSeenAtMs: Record<string, number>;
  unreadFollowedCreatorIds: Set<string>;
  creatorLatestActivityMs: Record<string, number>;
  myPollVotes: Record<string, string>;
  preferences: UserPreferences;
  localSearchHistory: string[];
  authPrompt: AuthPromptState;
  openAuthPrompt: (reason: string) => void;
  closeAuthPrompt: () => void;
  profileModalOpen: boolean;
  openProfileModal: () => void;
  closeProfileModal: () => void;
  signInWithGoogle: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
  deleteAccount: () => Promise<boolean>;
  handleHype: (drop: DropItem) => Promise<void>;
  handleNotify: (drop: DropItem) => Promise<void>;
  removeReminder: (drop: DropItem) => Promise<void>;
  markReminderActionClicked: (dropId: string) => Promise<void>;
  markRemindersSeen: () => Promise<void>;
  handleFollow: (creator: CreatorProfile) => Promise<void>;
  markCreatorSeen: (creator: CreatorProfile, latestActivityMs?: number) => Promise<void>;
  handleVote: (poll: FanPoll, optionId: string) => Promise<void>;
  recordSearchInterest: (
    term: string,
    platformId?: PlatformId,
    category?: string
  ) => Promise<void>;
  removeSearchInterest: (term: string) => Promise<void>;
  clearSearchInterests: () => Promise<void>;
  setBrowserPushEnabled: (enabled: boolean) => Promise<void>;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const LOCAL_SEARCH_KEY = 'drop_guest_searches_v1';
export const PRE_REMINDER_LEAD_MS = 5 * 60 * 1000;
export const REMINDER_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

const DropContext = createContext<DropContextValue | null>(null);

export function DropProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [firestoreCreators, setFirestoreCreators] = useState<CreatorProfile[]>([]);
  const [firestoreDrops, setFirestoreDrops] = useState<DropItem[]>([]);
  const [firestorePolls, setFirestorePolls] = useState<FanPoll[]>([]);
  const [creatorsLoaded, setCreatorsLoaded] = useState(false);
  const [dropsLoaded, setDropsLoaded] = useState(false);
  const [pollsLoaded, setPollsLoaded] = useState(false);
  const dataLoading = !(creatorsLoaded && dropsLoaded && pollsLoaded);

  const [myHypeDropIds, setMyHypeDropIds] = useState<Set<string>>(new Set());
  const [myNotifyDropIds, setMyNotifyDropIds] = useState<Set<string>>(new Set());
  const [myNotifyPreNotifiedAtMs, setMyNotifyPreNotifiedAtMs] = useState<Record<string, number>>({});
  const [myNotifyNotifiedAtMs, setMyNotifyNotifiedAtMs] = useState<Record<string, number>>({});
  const [myNotifyClickedAtMs, setMyNotifyClickedAtMs] = useState<Record<string, number>>({});
  const [myFollowedCreatorIds, setMyFollowedCreatorIds] = useState<Set<string>>(new Set());
  const [myFollowedSeenAtMs, setMyFollowedSeenAtMs] = useState<Record<string, number>>({});
  const [myPollVotes, setMyPollVotes] = useState<Record<string, string>>({});
  const [pendingPollVotes, setPendingPollVotes] = useState<Record<string, string>>({});

  const [nowTickMs, setNowTickMs] = useState(() => Date.now());
  const preNotifyingDropIdsRef = useRef<Set<string>>(new Set());
  const notifyingDropIdsRef = useRef<Set<string>>(new Set());
  const clickingReminderIdsRef = useRef<Set<string>>(new Set());
  const deletingReminderIdsRef = useRef<Set<string>>(new Set());
  const deletingEndedLiveIdsRef = useRef<Set<string>>(new Set());
  const desiredPollVotesRef = useRef<Record<string, string>>({});
  const activePollSyncIdsRef = useRef<Set<string>>(new Set());
  const latestPollsRef = useRef<FanPoll[]>([]);

  const [preferences, setPreferences] = useState<UserPreferences>({
    uid: '',
    recentSearches: [],
    preferredPlatforms: [],
    preferredCategories: [],
    browserPushEnabled: false,
    remindersLastSeenAtMs: 0,
  });
  const [localSearchHistory, setLocalSearchHistory] = useState<string[]>([]);
  const [authPrompt, setAuthPrompt] = useState<AuthPromptState>({
    open: false,
    reason: '',
  });
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [suspendingUserListeners, setSuspendingUserListeners] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    testConnection();
    Promise.resolve().then(() => {
      try {
        const saved = window.localStorage.getItem(LOCAL_SEARCH_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            setLocalSearchHistory(parsed.filter((s) => typeof s === 'string').slice(0, 20));
          }
        }
      } catch {
        // ignore localStorage read errors
      }
    });
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNowTickMs(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleGesture = () => {
      if (unlockNotificationAudio()) {
        window.removeEventListener('pointerdown', handleGesture);
        window.removeEventListener('keydown', handleGesture);
      }
    };
    window.addEventListener('pointerdown', handleGesture, { passive: true });
    window.addEventListener('keydown', handleGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleGesture);
      window.removeEventListener('keydown', handleGesture);
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        if (nextUser.emailVerified) {
          cleanupShowcaseMockDataIfAdmin(nextUser.email).catch(() => {
            // non-fatal background cleanup attempt
          });
        }
      } else {
        setMyHypeDropIds(new Set());
        setMyNotifyDropIds(new Set());
        setMyNotifyPreNotifiedAtMs({});
        setMyNotifyNotifiedAtMs({});
        setMyNotifyClickedAtMs({});
        setMyFollowedCreatorIds(new Set());
        setMyFollowedSeenAtMs({});
        setMyPollVotes({});
        setPendingPollVotes({});
        desiredPollVotesRef.current = {};
        setPreferences({
          uid: '',
          recentSearches: [],
          preferredPlatforms: [],
          preferredCategories: [],
          browserPushEnabled: false,
          remindersLastSeenAtMs: 0,
        });
      }
    });
    return () => unsub();
  }, []);

  // Public real-time listeners (available before and after signup)
  useEffect(() => {
    const unsubCreators = onSnapshot(
      collection(db, 'creators'),
      (snap) => {
        const list: CreatorProfile[] = snap.docs.map((d) => d.data() as CreatorProfile);
        setFirestoreCreators(list);
        setCreatorsLoaded(true);
      },
      (err) => {
        setCreatorsLoaded(true);
        handleFirestoreError(err, OperationType.LIST, 'creators');
      }
    );

    const unsubDrops = onSnapshot(
      query(collection(db, 'drops'), orderBy('hypeCount', 'desc')),
      (snap) => {
        const list: DropItem[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DropItem, 'id'>),
        }));
        setFirestoreDrops(list);
        setDropsLoaded(true);
      },
      (err) => {
        setDropsLoaded(true);
        handleFirestoreError(err, OperationType.LIST, 'drops');
      }
    );

    const unsubPolls = onSnapshot(
      query(collection(db, 'polls'), orderBy('createdAt', 'desc')),
      (snap) => {
        const list: FanPoll[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FanPoll, 'id'>),
        }));
        setFirestorePolls(list);
        setPollsLoaded(true);
      },
      (err) => {
        setPollsLoaded(true);
        handleFirestoreError(err, OperationType.LIST, 'polls');
      }
    );

    return () => {
      unsubCreators();
      unsubDrops();
      unsubPolls();
    };
  }, []);

  // Authenticated user-scoped listeners
  useEffect(() => {
    if (!authReady || !user || suspendingUserListeners) {
      return;
    }

    const uid = user.uid;

    const unsubHypes = onSnapshot(
      query(collection(db, 'dropHypes'), where('userId', '==', uid)),
      (snap) => {
        const next = new Set<string>();
        snap.docs.forEach((d) => {
          const dropId = d.data().dropId;
          if (typeof dropId === 'string') next.add(dropId);
        });
        setMyHypeDropIds(next);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'dropHypes')
    );

    const unsubNotifies = onSnapshot(
      query(collection(db, 'dropNotifications'), where('userId', '==', uid)),
      (snap) => {
        const next = new Set<string>();
        const nextPreNotifiedAt: Record<string, number> = {};
        const nextNotifiedAt: Record<string, number> = {};
        const nextClickedAt: Record<string, number> = {};
        snap.docs.forEach((d) => {
          const data = d.data();
          const dropId = data.dropId;
          if (typeof dropId === 'string') {
            next.add(dropId);
            nextPreNotifiedAt[dropId] =
              typeof data.preNotifiedAtMs === 'number' && Number.isFinite(data.preNotifiedAtMs)
                ? data.preNotifiedAtMs
                : 0;
            nextNotifiedAt[dropId] =
              typeof data.notifiedAtMs === 'number' && Number.isFinite(data.notifiedAtMs)
                ? data.notifiedAtMs
                : 0;
            nextClickedAt[dropId] =
              typeof data.clickedAtMs === 'number' && Number.isFinite(data.clickedAtMs)
                ? data.clickedAtMs
                : 0;
          }
        });
        setMyNotifyDropIds(next);
        setMyNotifyPreNotifiedAtMs(nextPreNotifiedAt);
        setMyNotifyNotifiedAtMs(nextNotifiedAt);
        setMyNotifyClickedAtMs(nextClickedAt);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'dropNotifications')
    );

    const unsubVotes = onSnapshot(
      query(collection(db, 'pollVotes'), where('userId', '==', uid)),
      (snap) => {
        const next: Record<string, string> = {};
        snap.docs.forEach((d) => {
          const data = d.data();
          if (typeof data.pollId === 'string' && typeof data.optionId === 'string') {
            next[data.pollId] = data.optionId;
          }
        });
        setMyPollVotes(next);
        setPendingPollVotes((prev) => {
          let changed = false;
          const copy = { ...prev };
          for (const [pid, opt] of Object.entries(copy)) {
            if (next[pid] === opt && !activePollSyncIdsRef.current.has(pid)) {
              delete copy[pid];
              changed = true;
            }
          }
          return changed ? copy : prev;
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'pollVotes')
    );

    const unsubPrefs = onSnapshot(
      doc(db, 'userPreferences', uid),
      (snap) => {
        if (snap.exists()) {
          setPreferences(snap.data() as UserPreferences);
        } else {
          setPreferences({
            uid,
            recentSearches: [],
            preferredPlatforms: [],
            preferredCategories: [],
            browserPushEnabled: false,
            remindersLastSeenAtMs: 0,
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `userPreferences/${uid}`)
    );

    const unsubFollows = onSnapshot(
      query(collection(db, 'creatorFollows'), where('userId', '==', uid)),
      (snap) => {
        const nextIds = new Set<string>();
        const nextSeen: Record<string, number> = {};
        snap.docs.forEach((d) => {
          const data = d.data();
          const creatorId = data.creatorId;
          if (typeof creatorId === 'string') {
            nextIds.add(creatorId);
            nextSeen[creatorId] =
              typeof data.lastSeenAtMs === 'number' && Number.isFinite(data.lastSeenAtMs)
                ? data.lastSeenAtMs
                : 0;
          }
        });
        setMyFollowedCreatorIds(nextIds);
        setMyFollowedSeenAtMs(nextSeen);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'creatorFollows')
    );

    return () => {
      unsubHypes();
      unsubNotifies();
      unsubVotes();
      unsubPrefs();
      unsubFollows();
    };
  }, [authReady, user, suspendingUserListeners]);

  const creators = useMemo(
    () => firestoreCreators.filter((c) => !c.uid.startsWith('showcase_')),
    [firestoreCreators]
  );

  const rawDrops = useMemo(
    () =>
      firestoreDrops.filter(
        (d) => !d.id.startsWith('showcase_') && !d.creatorId.startsWith('showcase_')
      ),
    [firestoreDrops]
  );

  const drops = useMemo(
    () => rawDrops.filter((d) => !isLivestreamEnded(d, nowTickMs)),
    [rawDrops, nowTickMs]
  );

  const polls = useMemo(() => {
    return firestorePolls
      .filter((p) => !p.id.startsWith('showcase_') && !p.creatorId.startsWith('showcase_'))
      .map((p) => {
        const pendingOpt = pendingPollVotes[p.id];
        const committedOpt = myPollVotes[p.id];
        if (!pendingOpt || pendingOpt === committedOpt) return p;

        const nextCounts = { ...p.voteCounts };
        if (committedOpt && committedOpt in nextCounts) {
          nextCounts[committedOpt] = Math.max(0, (nextCounts[committedOpt] ?? 1) - 1);
        }
        if (pendingOpt in nextCounts) {
          nextCounts[pendingOpt] = (nextCounts[pendingOpt] ?? 0) + 1;
        }

        return {
          ...p,
          totalVotes: committedOpt ? p.totalVotes : p.totalVotes + 1,
          voteCounts: nextCounts,
        };
      });
  }, [firestorePolls, pendingPollVotes, myPollVotes]);

  useEffect(() => {
    latestPollsRef.current = firestorePolls;
  }, [firestorePolls]);

  const creatorLatestActivityMs = useMemo(() => {
    const map: Record<string, number> = {};
    for (const d of drops) {
      const ts = getItemCreatedMs(d.createdAt);
      if (ts > (map[d.creatorId] ?? 0)) {
        map[d.creatorId] = ts;
      }
    }
    for (const p of polls) {
      const ts = getItemCreatedMs(p.createdAt);
      if (ts > (map[p.creatorId] ?? 0)) {
        map[p.creatorId] = ts;
      }
    }
    return map;
  }, [drops, polls]);

  const unreadFollowedCreatorIds = useMemo(() => {
    const next = new Set<string>();
    for (const creatorId of myFollowedCreatorIds) {
      if (user && creatorId === user.uid) continue;
      const latestMs = creatorLatestActivityMs[creatorId] ?? 0;
      const seenMs = myFollowedSeenAtMs[creatorId] ?? 0;
      if (latestMs > seenMs) {
        next.add(creatorId);
      }
    }
    return next;
  }, [user, myFollowedCreatorIds, creatorLatestActivityMs, myFollowedSeenAtMs]);

  const unreadReminderCount = useMemo(() => {
    if (!user) return 0;
    const seenAt = preferences.remindersLastSeenAtMs ?? 0;
    const activeDropIds = new Set(drops.map((d) => d.id));
    let count = 0;
    for (const dropId of myNotifyDropIds) {
      if (!activeDropIds.has(dropId)) continue;
      const preAt = myNotifyPreNotifiedAtMs[dropId] ?? 0;
      const finalAt = myNotifyNotifiedAtMs[dropId] ?? 0;
      if (preAt > seenAt) count += 1;
      if (finalAt > seenAt) count += 1;
    }
    return count;
  }, [
    user,
    drops,
    preferences.remindersLastSeenAtMs,
    myNotifyDropIds,
    myNotifyPreNotifiedAtMs,
    myNotifyNotifiedAtMs,
  ]);

  const effectivePollVotes = useMemo(
    () => ({ ...myPollVotes, ...pendingPollVotes }),
    [myPollVotes, pendingPollVotes]
  );

  const myCreatorProfile = useMemo(() => {
    if (!user) return null;
    return firestoreCreators.find((c) => c.uid === user.uid) ?? null;
  }, [user, firestoreCreators]);

  const openAuthPrompt = useCallback((reason: string) => {
    setAuthPrompt({ open: true, reason });
  }, []);

  const closeAuthPrompt = useCallback(() => {
    setAuthPrompt({ open: false, reason: '' });
  }, []);

  const openProfileModal = useCallback(() => {
    setProfileModalOpen(true);
  }, []);

  const closeProfileModal = useCallback(() => {
    setProfileModalOpen(false);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      setAuthPrompt({ open: false, reason: '' });
      // Merge guest local searches into Firestore preferences on login
      if (result.user && localSearchHistory.length > 0) {
        saveUserPreferences(result.user.uid, {
          recentSearches: localSearchHistory.slice(0, 20),
          preferredPlatforms: preferences.preferredPlatforms,
          preferredCategories: preferences.preferredCategories,
          browserPushEnabled: preferences.browserPushEnabled,
          remindersLastSeenAtMs: preferences.remindersLastSeenAtMs ?? 0,
        }).catch(() => {});
      }
      showToast(`Signed in as ${result.user.displayName || 'Creator'}`);
      return result.user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Could not complete Google sign-in.');
      }
      return null;
    }
  }, [localSearchHistory, preferences, showToast]);

  const signOutUser = useCallback(async () => {
    setProfileModalOpen(false);
    await signOut(auth);
    showToast('Signed out.');
  }, [showToast]);

  const deleteAccount = useCallback(async (): Promise<boolean> => {
    const currentUser = auth.currentUser;
    if (!currentUser) return false;

    const lastSignInMs = currentUser.metadata?.lastSignInTime
      ? new Date(currentUser.metadata.lastSignInTime).getTime()
      : 0;
    const needsRecentSignIn = !lastSignInMs || Date.now() - lastSignInMs > 4 * 60 * 1000;

    try {
      if (needsRecentSignIn) {
        await reauthenticateWithPopup(currentUser, googleProvider);
      }

      setSuspendingUserListeners(true);
      await deleteUserAccountData(currentUser.uid, myCreatorProfile?.username);

      try {
        await deleteUser(currentUser);
      } catch (err) {
        const authErr = err as { code?: string };
        if (authErr?.code === 'auth/requires-recent-login') {
          await reauthenticateWithPopup(currentUser, googleProvider);
          await deleteUser(currentUser);
        } else {
          throw err;
        }
      }

      setProfileModalOpen(false);
      setMyHypeDropIds(new Set());
      setMyNotifyDropIds(new Set());
      setMyNotifyPreNotifiedAtMs({});
      setMyNotifyNotifiedAtMs({});
      setMyNotifyClickedAtMs({});
      setMyFollowedCreatorIds(new Set());
      setMyFollowedSeenAtMs({});
      setMyPollVotes({});
      setPendingPollVotes({});
      desiredPollVotesRef.current = {};
      setPreferences({
        uid: '',
        recentSearches: [],
        preferredPlatforms: [],
        preferredCategories: [],
        browserPushEnabled: false,
        remindersLastSeenAtMs: 0,
      });
      setSuspendingUserListeners(false);
      showToast('Your account has been permanently deleted.');
      return true;
    } catch (err) {
      setSuspendingUserListeners(false);
      const authErr = err as { code?: string; message?: string };
      if (
        authErr?.code === 'auth/popup-closed-by-user' ||
        authErr?.code === 'auth/cancelled-popup-request'
      ) {
        showToast('Account deletion cancelled — Google verification is required.');
        return false;
      }
      throw err;
    }
  }, [myCreatorProfile, showToast]);

  const handleHype = useCallback(
    async (drop: DropItem) => {
      if (Date.now() >= drop.scheduledAtMs) {
        showToast('Hype period is over for this drop.');
        return;
      }
      if (!user) {
        openAuthPrompt('Sign in with Google to hype upcoming drops and boost them on Discover.');
        return;
      }
      const isHyped = myHypeDropIds.has(drop.id);
      playHypeSound(!isHyped);
      await toggleDropHype(drop, user.uid, isHyped);
      showToast(isHyped ? 'Hype removed' : 'Hyped!');
    },
    [user, myHypeDropIds, openAuthPrompt, showToast]
  );

  // Schedule exact wakeups for ended livestreams, 5-minute pre-drop alerts, and exact-time final notifications
  useEffect(() => {
    if (dataLoading) return;

    const currentNowMs = Date.now();
    let soonestDelayMs = Number.POSITIVE_INFINITY;

    for (const drop of rawDrops) {
      if (drop.contentType === 'livestream') {
        const endDelay = getLivestreamEndMs(drop) - currentNowMs;
        if (endDelay > 0 && endDelay < soonestDelayMs) {
          soonestDelayMs = endDelay;
        }
      }
    }

    if (user && myNotifyDropIds.size > 0) {
      for (const dropId of myNotifyDropIds) {
        const drop = rawDrops.find((d) => d.id === dropId);
        if (!drop || isLivestreamEnded(drop, currentNowMs)) continue;

        const preNotifiedAt = myNotifyPreNotifiedAtMs[dropId] ?? 0;
        const notifiedAt = myNotifyNotifiedAtMs[dropId] ?? 0;

        if (preNotifiedAt === 0 && notifiedAt === 0) {
          const preTriggerAt = drop.scheduledAtMs - PRE_REMINDER_LEAD_MS;
          const preDelay = preTriggerAt - currentNowMs;
          if (preDelay > 0 && preDelay < soonestDelayMs) {
            soonestDelayMs = preDelay;
          }
        }

        if (notifiedAt === 0) {
          const finalDelay = drop.scheduledAtMs - currentNowMs;
          if (finalDelay > 0 && finalDelay < soonestDelayMs) {
            soonestDelayMs = finalDelay;
          }
        }
      }
    }

    if (!Number.isFinite(soonestDelayMs) || soonestDelayMs > 24 * 60 * 60 * 1000) {
      return;
    }

    const timer = setTimeout(() => {
      setNowTickMs(Date.now());
    }, Math.max(25, soonestDelayMs + 25));

    return () => clearTimeout(timer);
  }, [
    dataLoading,
    user,
    rawDrops,
    myNotifyDropIds,
    myNotifyPreNotifiedAtMs,
    myNotifyNotifiedAtMs,
    nowTickMs,
  ]);

  // Instantly delete ended livestream drops from Firestore
  useEffect(() => {
    if (dataLoading || !user || !user.emailVerified || suspendingUserListeners) return;

    const currentNowMs = Date.now();
    const isAdminUser = user.email === 'solomontapiwa92@gmail.com';

    for (const drop of rawDrops) {
      if (!isLivestreamEnded(drop, currentNowMs)) continue;
      if (deletingEndedLiveIdsRef.current.has(drop.id)) continue;

      const isOwnerOrAdmin = drop.creatorId === user.uid || isAdminUser;
      const pastViewerBuffer = currentNowMs > getLivestreamEndMs(drop) + 60_000;
      if (!isOwnerOrAdmin && !pastViewerBuffer) continue;

      deletingEndedLiveIdsRef.current.add(drop.id);
      void deleteEndedLivestreamDrop(drop.id).finally(() => {
        deletingEndedLiveIdsRef.current.delete(drop.id);
      });
    }
  }, [dataLoading, user, rawDrops, nowTickMs, suspendingUserListeners]);

  useEffect(() => {
    if (dataLoading || !user || suspendingUserListeners || myNotifyDropIds.size === 0) return;

    let cancelled = false;
    void (async () => {
      const currentNowMs = Date.now();
      const newlyPreTriggered: DropItem[] = [];
      const newlyFinalTriggered: DropItem[] = [];

      for (const dropId of myNotifyDropIds) {
        const drop = rawDrops.find((d) => d.id === dropId);
        const preNotifiedAt = myNotifyPreNotifiedAtMs[dropId] ?? 0;
        const notifiedAt = myNotifyNotifiedAtMs[dropId] ?? 0;
        const isExpiredRetention =
          notifiedAt > 0 && currentNowMs - notifiedAt >= REMINDER_RETENTION_MS;
        const isEndedLive = Boolean(drop && isLivestreamEnded(drop, currentNowMs));
        const isOrphanedDrop = !drop;

        if (isExpiredRetention || isEndedLive || isOrphanedDrop) {
          if (deletingReminderIdsRef.current.has(dropId)) continue;
          deletingReminderIdsRef.current.add(dropId);

          try {
            await cleanupDropNotificationSafe(dropId, user.uid);
          } catch {
            // ignore transient cleanup failure; will retry next tick
          } finally {
            deletingReminderIdsRef.current.delete(dropId);
          }
          continue;
        }

        if (drop && drop.scheduledAtMs <= currentNowMs && notifiedAt === 0) {
          if (notifyingDropIdsRef.current.has(dropId)) continue;
          notifyingDropIdsRef.current.add(dropId);
          newlyFinalTriggered.push(drop);
        } else if (
          drop &&
          drop.scheduledAtMs > currentNowMs &&
          drop.scheduledAtMs - currentNowMs <= PRE_REMINDER_LEAD_MS &&
          preNotifiedAt === 0
        ) {
          if (preNotifyingDropIdsRef.current.has(dropId)) continue;
          preNotifyingDropIdsRef.current.add(dropId);
          newlyPreTriggered.push(drop);
        }
      }

      if (cancelled || (newlyPreTriggered.length === 0 && newlyFinalTriggered.length === 0)) {
        return;
      }

      const triggeredAt = currentNowMs;
      const toastParts: string[] = [];

      if (newlyFinalTriggered.length === 1) {
        const d = newlyFinalTriggered[0];
        toastParts.push(
          d.contentType === 'livestream'
            ? `${d.creatorDisplayName} is live now: ${d.title}`
            : `${d.creatorDisplayName}'s drop is out now: ${d.title}`
        );
      } else if (newlyFinalTriggered.length > 1) {
        toastParts.push(`${newlyFinalTriggered.length} reminded drops are out now`);
      }

      if (newlyPreTriggered.length === 1) {
        const d = newlyPreTriggered[0];
        const minsLeft = Math.max(
          1,
          Math.min(5, Math.ceil((d.scheduledAtMs - triggeredAt) / 60000))
        );
        toastParts.push(
          `${d.creatorDisplayName}'s drop in ${minsLeft} ${minsLeft === 1 ? 'min' : 'mins'}: ${d.title}`
        );
      } else if (newlyPreTriggered.length > 1) {
        toastParts.push(`${newlyPreTriggered.length} reminded drops coming in ~5 mins`);
      }

      if (toastParts.length > 0) {
        showToast(toastParts.join(' · '));
      }

      if (newlyFinalTriggered.length > 0) {
        void playReminderDing('final');
      } else if (newlyPreTriggered.length > 0) {
        void playReminderDing('pre');
      }

      if (
        preferences.browserPushEnabled &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        newlyFinalTriggered.slice(0, 3).forEach((d) => {
          try {
            new Notification(
              d.contentType === 'livestream'
                ? `${d.creatorDisplayName} is live now!`
                : `${d.creatorDisplayName} just dropped!`,
              { body: d.title }
            );
          } catch {
            // ignore Notification construction errors
          }
        });

        newlyPreTriggered.slice(0, 3).forEach((d) => {
          try {
            const minsLeft = Math.max(
              1,
              Math.min(5, Math.ceil((d.scheduledAtMs - triggeredAt) / 60000))
            );
            new Notification(
              `${d.creatorDisplayName} drops in ${minsLeft} ${minsLeft === 1 ? 'min' : 'mins'}`,
              { body: `${d.title} — final alert at release time.` }
            );
          } catch {
            // ignore Notification construction errors
          }
        });
      }

      for (const d of newlyPreTriggered) {
        setMyNotifyPreNotifiedAtMs((prev) => ({ ...prev, [d.id]: triggeredAt }));
        markDropPreNotificationTriggered(d.id, user.uid, triggeredAt)
          .catch(() => {
            // ignore transient update failure; will retry next tick
          })
          .finally(() => {
            preNotifyingDropIdsRef.current.delete(d.id);
          });
      }

      for (const d of newlyFinalTriggered) {
        setMyNotifyNotifiedAtMs((prev) => ({ ...prev, [d.id]: triggeredAt }));
        markDropNotificationTriggered(d.id, user.uid, triggeredAt)
          .catch(() => {
            // ignore transient update failure; will retry next tick
          })
          .finally(() => {
            notifyingDropIdsRef.current.delete(d.id);
          });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    dataLoading,
    user,
    suspendingUserListeners,
    rawDrops,
    myNotifyDropIds,
    myNotifyPreNotifiedAtMs,
    myNotifyNotifiedAtMs,
    preferences.browserPushEnabled,
    nowTickMs,
    showToast,
  ]);

  const handleNotify = useCallback(
    async (drop: DropItem) => {
      unlockNotificationAudio();
      if (!user) {
        openAuthPrompt('Sign in with Google to get notified when this drop goes live.');
        return;
      }
      const isNotified = myNotifyDropIds.has(drop.id);
      if (drop.creatorId === user.uid && !isNotified) {
        showToast("You can't set a reminder on your own drop.");
        return;
      }
      await toggleDropNotification(drop, user.uid, isNotified);
      if (isNotified) {
        setMyNotifyPreNotifiedAtMs((prev) => {
          const next = { ...prev };
          delete next[drop.id];
          return next;
        });
        setMyNotifyNotifiedAtMs((prev) => {
          const next = { ...prev };
          delete next[drop.id];
          return next;
        });
        setMyNotifyClickedAtMs((prev) => {
          const next = { ...prev };
          delete next[drop.id];
          return next;
        });
      }
      showToast(isNotified ? 'Reminder removed' : 'Reminder saved to your watchlist');
    },
    [user, myNotifyDropIds, openAuthPrompt, showToast]
  );

  const removeReminder = useCallback(
    async (drop: DropItem) => {
      if (!user || !myNotifyDropIds.has(drop.id)) return;
      await toggleDropNotification(drop, user.uid, true);
      setMyNotifyPreNotifiedAtMs((prev) => {
        const next = { ...prev };
        delete next[drop.id];
        return next;
      });
      setMyNotifyNotifiedAtMs((prev) => {
        const next = { ...prev };
        delete next[drop.id];
        return next;
      });
      setMyNotifyClickedAtMs((prev) => {
        const next = { ...prev };
        delete next[drop.id];
        return next;
      });
      showToast('Reminder removed');
    },
    [user, myNotifyDropIds, showToast]
  );

  const markReminderActionClicked = useCallback(
    async (dropId: string) => {
      if (!user || !myNotifyDropIds.has(dropId)) return;
      if ((myNotifyClickedAtMs[dropId] ?? 0) > 0) return;
      if (clickingReminderIdsRef.current.has(dropId)) return;

      const clickedAt = Date.now();
      clickingReminderIdsRef.current.add(dropId);

      setMyNotifyClickedAtMs((prev) => ({ ...prev, [dropId]: clickedAt }));
      try {
        await markDropNotificationClicked(dropId, user.uid, clickedAt);
      } catch {
        // ignore transient update failure; dot remains cleared in session and retries on next click
      } finally {
        clickingReminderIdsRef.current.delete(dropId);
      }
    },
    [user, myNotifyDropIds, myNotifyClickedAtMs]
  );

  const markRemindersSeen = useCallback(async () => {
    if (!user) return;
    let latestAlertAt = 0;
    for (const dropId of myNotifyDropIds) {
      const preAt = myNotifyPreNotifiedAtMs[dropId] ?? 0;
      const finalAt = myNotifyNotifiedAtMs[dropId] ?? 0;
      if (preAt > latestAlertAt) latestAlertAt = preAt;
      if (finalAt > latestAlertAt) latestAlertAt = finalAt;
    }
    const seenAt = Math.max(Date.now(), latestAlertAt);
    setPreferences((prev) => ({
      ...prev,
      uid: user.uid,
      remindersLastSeenAtMs: seenAt,
    }));
    await saveUserPreferences(user.uid, {
      recentSearches: preferences.recentSearches,
      preferredPlatforms: preferences.preferredPlatforms,
      preferredCategories: preferences.preferredCategories,
      browserPushEnabled: preferences.browserPushEnabled,
      remindersLastSeenAtMs: seenAt,
    });
  }, [
    user,
    myNotifyDropIds,
    myNotifyPreNotifiedAtMs,
    myNotifyNotifiedAtMs,
    preferences,
  ]);

  const handleFollow = useCallback(
    async (creator: CreatorProfile) => {
      if (!user) {
        openAuthPrompt(
          `Sign in with Google to follow ${creator.displayName} and get their new drops and polls in For You.`
        );
        return;
      }
      const isFollowing = myFollowedCreatorIds.has(creator.uid);
      if (!isFollowing && creator.uid === user.uid) {
        showToast("You can't follow yourself.");
        return;
      }
      await toggleCreatorFollow(creator.uid, user.uid, isFollowing);
      showToast(
        isFollowing ? `Unfollowed ${creator.displayName}` : `Following ${creator.displayName}`
      );
    },
    [user, myFollowedCreatorIds, openAuthPrompt, showToast]
  );

  const markCreatorSeen = useCallback(
    async (creator: CreatorProfile, latestActivityMs?: number) => {
      if (!user) return;
      const seenAt = Math.max(Date.now(), latestActivityMs ?? 0);
      setMyFollowedSeenAtMs((prev) => ({ ...prev, [creator.uid]: seenAt }));
      await markCreatorUpdatesSeen(creator.uid, user.uid, seenAt);
    },
    [user]
  );

  const handleVote = useCallback(
    async (poll: FanPoll, optionId: string) => {
      if (!user) {
        openAuthPrompt('Sign in with Google to cast your vote on this fan poll.');
        return;
      }
      if (poll.creatorId === user.uid) {
        return;
      }
      if (poll.status !== 'open' || Date.now() > poll.closesAtMs) {
        showToast('This poll is closed.');
        return;
      }
      const previousOptionId = effectivePollVotes[poll.id];
      if (previousOptionId === optionId) {
        return;
      }

      // Optimistic 0ms UI update
      desiredPollVotesRef.current[poll.id] = optionId;
      setPendingPollVotes((prev) => ({ ...prev, [poll.id]: optionId }));
      showToast(previousOptionId ? 'Vote updated!' : 'Vote recorded!');

      if (activePollSyncIdsRef.current.has(poll.id)) {
        return;
      }
      activePollSyncIdsRef.current.add(poll.id);

      try {
        while (true) {
          const targetOptionId = desiredPollVotesRef.current[poll.id];
          if (!targetOptionId) break;
          const livePoll = latestPollsRef.current.find((p) => p.id === poll.id) ?? poll;
          await voteOnPoll(livePoll, user.uid, targetOptionId);
          if (desiredPollVotesRef.current[poll.id] === targetOptionId) {
            break;
          }
        }
      } catch (err) {
        delete desiredPollVotesRef.current[poll.id];
        setPendingPollVotes((prev) => {
          const next = { ...prev };
          delete next[poll.id];
          return next;
        });
        const msg = err instanceof Error ? err.message : '';
        showToast(
          msg.includes('This poll is closed')
            ? 'This poll is closed.'
            : 'Could not update vote. Please try again.'
        );
      } finally {
        activePollSyncIdsRef.current.delete(poll.id);
        setTimeout(() => {
          if (activePollSyncIdsRef.current.has(poll.id)) return;
          setPendingPollVotes((prev) => {
            if (!(poll.id in prev)) return prev;
            const next = { ...prev };
            delete next[poll.id];
            return next;
          });
        }, 4000);
      }
    },
    [user, effectivePollVotes, openAuthPrompt, showToast]
  );

  const recordSearchInterest = useCallback(
    async (term: string, platformId?: PlatformId, category?: string) => {
      const clean = term.trim().toLowerCase().slice(0, 80);
      if (!clean && !platformId && !category) return;

      if (!user) {
        if (!clean) return;
        setLocalSearchHistory((prev) => {
          const next = [clean, ...prev.filter((t) => t !== clean)].slice(0, 20);
          try {
            window.localStorage.setItem(LOCAL_SEARCH_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
        return;
      }

      const nextSearches = clean
        ? [clean, ...preferences.recentSearches.filter((t) => t !== clean)].slice(0, 20)
        : preferences.recentSearches;
      const nextPlatforms = platformId
          ? [platformId, ...preferences.preferredPlatforms.filter((p) => p !== platformId)].slice(
              0,
              19
            )
        : preferences.preferredPlatforms;
      const nextCategories = category
        ? [category, ...preferences.preferredCategories.filter((c) => c !== category)].slice(0, 12)
        : preferences.preferredCategories;

      await saveUserPreferences(user.uid, {
        recentSearches: nextSearches,
        preferredPlatforms: nextPlatforms,
        preferredCategories: nextCategories,
        browserPushEnabled: preferences.browserPushEnabled,
        remindersLastSeenAtMs: preferences.remindersLastSeenAtMs ?? 0,
      });
    },
    [user, preferences]
  );

  const removeSearchInterest = useCallback(
    async (term: string) => {
      if (!user) return;
      const nextSearches = preferences.recentSearches.filter((t) => t !== term);
      await saveUserPreferences(user.uid, {
        recentSearches: nextSearches,
        preferredPlatforms: preferences.preferredPlatforms,
        preferredCategories: preferences.preferredCategories,
        browserPushEnabled: preferences.browserPushEnabled,
        remindersLastSeenAtMs: preferences.remindersLastSeenAtMs ?? 0,
      });
    },
    [user, preferences]
  );

  const clearSearchInterests = useCallback(async () => {
    if (!user) return;
    await saveUserPreferences(user.uid, {
      recentSearches: [],
      preferredPlatforms: [],
      preferredCategories: [],
      browserPushEnabled: preferences.browserPushEnabled,
      remindersLastSeenAtMs: preferences.remindersLastSeenAtMs ?? 0,
    });
    showToast('Cleared personalized search history.');
  }, [user, preferences, showToast]);

  const setBrowserPushEnabled = useCallback(
    async (enabled: boolean) => {
      if (!user) return;
      await saveUserPreferences(user.uid, {
        recentSearches: preferences.recentSearches,
        preferredPlatforms: preferences.preferredPlatforms,
        preferredCategories: preferences.preferredCategories,
        browserPushEnabled: enabled,
        remindersLastSeenAtMs: preferences.remindersLastSeenAtMs ?? 0,
      });
      showToast(enabled ? 'Browser notifications enabled' : 'Browser notifications paused');
    },
    [user, preferences, showToast]
  );

  return (
    <DropContext.Provider
      value={{
        user,
        authReady,
        dataLoading,
        creators,
        myCreatorProfile,
        drops,
        polls,
        myHypeDropIds,
        myNotifyDropIds,
        myNotifyPreNotifiedAtMs,
        myNotifyNotifiedAtMs,
        myNotifyClickedAtMs,
        unreadReminderCount,
        myFollowedCreatorIds,
        myFollowedSeenAtMs,
        unreadFollowedCreatorIds,
        creatorLatestActivityMs,
        myPollVotes: effectivePollVotes,
        preferences,
        localSearchHistory,
        authPrompt,
        openAuthPrompt,
        closeAuthPrompt,
        profileModalOpen,
        openProfileModal,
        closeProfileModal,
        signInWithGoogle,
        signOutUser,
        deleteAccount,
        handleHype,
        handleNotify,
        removeReminder,
        markReminderActionClicked,
        markRemindersSeen,
        handleFollow,
        markCreatorSeen,
        handleVote,
        recordSearchInterest,
        removeSearchInterest,
        clearSearchInterests,
        setBrowserPushEnabled,
        toastMessage,
        showToast,
      }}
    >
      {children}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 sm:max-w-sm z-50 bg-[#1877F2] text-white text-sm font-medium px-4 py-2.5 rounded-lg shadow-lg border border-[#1466D8] text-center sm:text-left"
        >
          {toastMessage}
        </div>
      )}
    </DropContext.Provider>
  );
}

export function useDrop() {
  const ctx = useContext(DropContext);
  if (!ctx) {
    throw new Error('useDrop must be used inside DropProvider');
  }
  return ctx;
}
