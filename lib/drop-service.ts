import {
  collection,
  deleteDoc,
  doc,
  type DocumentReference,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  ContentType,
  CreatorPlatform,
  CreatorProfile,
  DropItem,
  FanPoll,
  PlatformId,
  UserPreferences,
} from './types';
import {
  AVATAR_URL_MAX,
  BIO_MAX,
  CATEGORY_MAX,
  clampString,
  DESCRIPTION_MAX,
  DISPLAY_NAME_MAX,
  DURATION_MAX_MINUTES,
  DURATION_MIN_MINUTES,
  HANDLE_MAX,
  normalizeUsername,
  POLL_OPTION_MAX,
  POLL_QUESTION_MAX,
  sanitizeCreatorAvatar,
  sanitizeHttpUrl,
  TITLE_MAX,
  validateUsername,
} from './validation';
import { PLATFORMS } from './platforms';

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function isUsernameAvailable(username: string, currentUid?: string): Promise<boolean> {
  const clean = normalizeUsername(username);
  if (validateUsername(clean)) return false;
  try {
    const snap = await getDoc(doc(db, 'usernames', clean));
    if (!snap.exists()) return true;
    const data = snap.data();
    return Boolean(currentUid && data?.uid === currentUid);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `usernames/${clean}`);
  }
}

export async function saveCreatorProfile(
  uid: string,
  input: {
    username: string;
    displayName: string;
    bio: string;
    avatarUrl: string;
    platforms: CreatorPlatform[];
  },
  previousUsername?: string
): Promise<CreatorProfile> {
  const cleanUsername = normalizeUsername(input.username);
  const usernameErr = validateUsername(cleanUsername);
  if (usernameErr) throw new Error(usernameErr);

  const available = await isUsernameAvailable(cleanUsername, uid);
  if (!available) {
    throw new Error(`Username @${cleanUsername} is already claimed.`);
  }

  const sanitizedPlatforms = input.platforms.slice(0, 19).map((p) => {
    const meta = PLATFORMS.find((m) => m.id === p.platformId);
    const cleanHandle = clampString(p.handle, HANDLE_MAX) || meta?.placeholderHandle || cleanUsername;
    const builtUrl = meta ? meta.buildUrl(cleanHandle) : sanitizeHttpUrl(p.url);
    return {
      platformId: p.platformId,
      handle: cleanHandle,
      url: builtUrl.slice(0, 300),
    };
  });

  if (sanitizedPlatforms.length === 0) {
    throw new Error('Select at least one content platform.');
  }

  const platformIds = Array.from(new Set(sanitizedPlatforms.map((p) => p.platformId)));
  const creatorRef = doc(db, 'creators', uid);
  const usernameRef = doc(db, 'usernames', cleanUsername);

  try {
    const existingCreator = await getDoc(creatorRef);
    const batch = writeBatch(db);

    const payload = {
      uid,
      username: cleanUsername,
      displayName: clampString(input.displayName, DISPLAY_NAME_MAX) || cleanUsername,
      bio: clampString(input.bio, BIO_MAX),
      avatarUrl: sanitizeCreatorAvatar(input.avatarUrl),
      platforms: sanitizedPlatforms,
      platformIds,
      updatedAt: serverTimestamp(),
      ...(existingCreator.exists()
        ? { createdAt: existingCreator.data().createdAt }
        : { createdAt: serverTimestamp() }),
    };

    if (existingCreator.exists()) {
      batch.update(creatorRef, payload);
    } else {
      batch.set(creatorRef, payload);
    }

    if (previousUsername && previousUsername !== cleanUsername) {
      batch.delete(doc(db, 'usernames', previousUsername));
    }

    if (!previousUsername || previousUsername !== cleanUsername) {
      batch.set(usernameRef, {
        uid,
        username: cleanUsername,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();

    return {
      uid,
      username: payload.username,
      displayName: payload.displayName,
      bio: payload.bio,
      avatarUrl: payload.avatarUrl,
      platforms: payload.platforms,
      platformIds,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `creators/${uid}`);
  }
}

export async function createDrop(
  creator: CreatorProfile,
  input: {
    title: string;
    description: string;
    platformId: PlatformId;
    contentType: ContentType;
    category: string;
    scheduledAtMs: number;
    expectedDurationMinutes?: number;
    directUrl: string;
  }
): Promise<string> {
  if (!creator.platformIds.includes(input.platformId)) {
    throw new Error('Choose one of your registered platforms.');
  }

  const dropId = generateId('drop');
  const title = clampString(input.title, TITLE_MAX);
  if (title.length < 2) {
    throw new Error('Drop title must be at least 2 characters.');
  }

  const isLivestream = input.contentType === 'livestream';
  const expectedDurationMinutes =
    isLivestream && input.expectedDurationMinutes !== undefined
      ? Math.min(
          DURATION_MAX_MINUTES,
          Math.max(
            DURATION_MIN_MINUTES,
            Number.isFinite(Math.round(input.expectedDurationMinutes))
              ? Math.round(input.expectedDurationMinutes)
              : 60
          )
        )
      : undefined;

  try {
    await setDoc(doc(db, 'drops', dropId), {
      creatorId: creator.uid,
      creatorUsername: creator.username,
      creatorDisplayName: clampString(creator.displayName, DISPLAY_NAME_MAX),
      creatorAvatarUrl: creator.avatarUrl.startsWith('data:')
        ? ''
        : clampString(creator.avatarUrl, AVATAR_URL_MAX),
      title,
      description: clampString(input.description, DESCRIPTION_MAX),
      platformId: input.platformId,
      contentType: input.contentType,
      category: clampString(input.category, CATEGORY_MAX) || 'Music & Audio',
      scheduledAtMs: Math.round(input.scheduledAtMs),
      ...(expectedDurationMinutes !== undefined ? { expectedDurationMinutes } : {}),
      directUrl: input.directUrl.trim() ? sanitizeHttpUrl(input.directUrl) : '',
      hypeCount: 0,
      notifyCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return dropId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `drops/${dropId}`);
  }
}

export async function updateDrop(
  dropId: string,
  input: {
    title: string;
    scheduledAtMs: number;
    expectedDurationMinutes?: number;
    directUrl: string;
    previousScheduledAtMs?: number;
  }
): Promise<void> {
  if (input.previousScheduledAtMs !== undefined && Date.now() >= input.previousScheduledAtMs) {
    throw new Error('This drop is already out and can no longer be edited.');
  }
  const title = clampString(input.title, TITLE_MAX);
  if (title.length < 2) {
    throw new Error('Drop title must be at least 2 characters.');
  }
  if (!Number.isFinite(input.scheduledAtMs) || input.scheduledAtMs <= 0) {
    throw new Error('Pick a valid release date and time.');
  }

  const nextScheduledAtMs = Math.round(input.scheduledAtMs);
  const wasTimeChanged =
    input.previousScheduledAtMs !== undefined &&
    Math.floor(nextScheduledAtMs / 60000) !==
      Math.floor(Math.round(input.previousScheduledAtMs) / 60000);

  const payload: {
    title: string;
    scheduledAtMs: number;
    rescheduled?: boolean;
    directUrl: string;
    updatedAt: ReturnType<typeof serverTimestamp>;
    expectedDurationMinutes?: number;
  } = {
    title,
    scheduledAtMs: nextScheduledAtMs,
    ...(wasTimeChanged ? { rescheduled: true } : {}),
    directUrl: input.directUrl.trim() ? sanitizeHttpUrl(input.directUrl) : '',
    updatedAt: serverTimestamp(),
  };

  if (input.expectedDurationMinutes !== undefined) {
    const rawDuration = Math.round(input.expectedDurationMinutes);
    payload.expectedDurationMinutes = Math.min(
      DURATION_MAX_MINUTES,
      Math.max(DURATION_MIN_MINUTES, Number.isFinite(rawDuration) ? rawDuration : 15)
    );
  }

  try {
    await updateDoc(doc(db, 'drops', dropId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `drops/${dropId}`);
  }
}

export async function deleteDrop(dropId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'drops', dropId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `drops/${dropId}`);
  }
}

export async function toggleDropHype(
  drop: DropItem,
  userId: string,
  currentlyHyped: boolean
): Promise<void> {
  const hypeId = `${drop.id}_${userId}`;
  const dropRef = doc(db, 'drops', drop.id);
  const hypeRef = doc(db, 'dropHypes', hypeId);

  try {
    const batch = writeBatch(db);
    if (currentlyHyped) {
      batch.delete(hypeRef);
      batch.update(dropRef, {
        hypeCount: Math.max(0, drop.hypeCount - 1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(hypeRef, {
        dropId: drop.id,
        userId,
        creatorId: drop.creatorId,
        createdAt: serverTimestamp(),
      });
      batch.update(dropRef, {
        hypeCount: drop.hypeCount + 1,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `dropHypes/${hypeId}`);
  }
}

export async function toggleDropNotification(
  drop: DropItem,
  userId: string,
  currentlyNotified: boolean
): Promise<void> {
  if (!currentlyNotified && drop.creatorId === userId) {
    throw new Error("You can't set a reminder on your own drop.");
  }
  const notifId = `${drop.id}_${userId}`;
  const dropRef = doc(db, 'drops', drop.id);
  const notifRef = doc(db, 'dropNotifications', notifId);

  try {
    const batch = writeBatch(db);
    if (currentlyNotified) {
      batch.delete(notifRef);
      if (drop.notifyCount > 0) {
        batch.update(dropRef, {
          notifyCount: drop.notifyCount - 1,
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      batch.set(notifRef, {
        dropId: drop.id,
        userId,
        creatorId: drop.creatorId,
        preNotifiedAtMs: 0,
        notifiedAtMs: 0,
        clickedAtMs: 0,
        createdAt: serverTimestamp(),
      });
      batch.update(dropRef, {
        notifyCount: drop.notifyCount + 1,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `dropNotifications/${notifId}`);
  }
}

export async function markDropPreNotificationTriggered(
  dropId: string,
  userId: string,
  preNotifiedAtMs: number
): Promise<void> {
  const notifId = `${dropId}_${userId}`;
  const notifRef = doc(db, 'dropNotifications', notifId);
  const safePreNotifiedAtMs = Math.max(1, Math.round(preNotifiedAtMs));

  try {
    await updateDoc(notifRef, {
      preNotifiedAtMs: safePreNotifiedAtMs,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `dropNotifications/${notifId}`);
  }
}

export async function markDropNotificationTriggered(
  dropId: string,
  userId: string,
  notifiedAtMs: number
): Promise<void> {
  const notifId = `${dropId}_${userId}`;
  const notifRef = doc(db, 'dropNotifications', notifId);
  const safeNotifiedAtMs = Math.max(1, Math.round(notifiedAtMs));

  try {
    await updateDoc(notifRef, {
      notifiedAtMs: safeNotifiedAtMs,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `dropNotifications/${notifId}`);
  }
}

export async function markDropNotificationClicked(
  dropId: string,
  userId: string,
  clickedAtMs: number
): Promise<void> {
  const notifId = `${dropId}_${userId}`;
  const notifRef = doc(db, 'dropNotifications', notifId);
  const safeClickedAtMs = Math.max(1, Math.round(clickedAtMs));

  try {
    await updateDoc(notifRef, {
      clickedAtMs: safeClickedAtMs,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `dropNotifications/${notifId}`);
  }
}

export async function deleteOrphanDropNotification(
  dropId: string,
  userId: string
): Promise<void> {
  const notifId = `${dropId}_${userId}`;
  const notifRef = doc(db, 'dropNotifications', notifId);

  try {
    await deleteDoc(notifRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `dropNotifications/${notifId}`);
  }
}

export async function cleanupDropNotificationSafe(
  dropId: string,
  userId: string
): Promise<void> {
  const notifId = `${dropId}_${userId}`;
  const notifRef = doc(db, 'dropNotifications', notifId);
  const dropRef = doc(db, 'drops', dropId);

  try {
    await runTransaction(db, async (tx) => {
      const [notifSnap, dropSnap] = await Promise.all([tx.get(notifRef), tx.get(dropRef)]);
      if (!notifSnap.exists()) return;
      tx.delete(notifRef);
      if (dropSnap.exists()) {
        const currentCount = dropSnap.data()?.notifyCount;
        if (typeof currentCount === 'number' && currentCount > 0) {
          tx.update(dropRef, {
            notifyCount: currentCount - 1,
            updatedAt: serverTimestamp(),
          });
        }
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `dropNotifications/${notifId}`);
  }
}

export async function deleteEndedLivestreamDrop(dropId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'drops', dropId));
  } catch {
    // Non-fatal if already deleted by creator or minor client/server clock skew
  }
}

export async function toggleCreatorFollow(
  creatorId: string,
  userId: string,
  currentlyFollowing: boolean
): Promise<void> {
  if (!currentlyFollowing && creatorId === userId) {
    throw new Error("You can't follow yourself.");
  }
  const followId = `${creatorId}_${userId}`;
  const followRef = doc(db, 'creatorFollows', followId);

  try {
    if (currentlyFollowing) {
      await deleteDoc(followRef);
    } else {
      await setDoc(followRef, {
        creatorId,
        userId,
        lastSeenAtMs: 0,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      currentlyFollowing ? OperationType.DELETE : OperationType.CREATE,
      `creatorFollows/${followId}`
    );
  }
}

export async function markCreatorUpdatesSeen(
  creatorId: string,
  userId: string,
  seenAtMs: number
): Promise<void> {
  const followId = `${creatorId}_${userId}`;
  const followRef = doc(db, 'creatorFollows', followId);
  const safeSeenAtMs = Math.max(0, Math.round(seenAtMs));

  try {
    await updateDoc(followRef, {
      lastSeenAtMs: safeSeenAtMs,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `creatorFollows/${followId}`);
  }
}

export async function createPoll(
  creator: CreatorProfile,
  input: {
    question: string;
    options: string[];
    closesAtMs: number;
  }
): Promise<string> {
  const question = clampString(input.question, POLL_QUESTION_MAX);
  if (question.length < 3) {
    throw new Error('Poll question must be at least 3 characters.');
  }

  const cleanedOptions = input.options
    .map((label) => clampString(label, POLL_OPTION_MAX))
    .filter((label) => label.length > 0)
    .slice(0, 6);

  if (cleanedOptions.length < 2) {
    throw new Error('Provide at least 2 poll options.');
  }

  const options = cleanedOptions.map((label, idx) => ({
    id: `opt_${idx}`,
    label,
  }));

  const voteCounts: Record<string, number> = {};
  for (const opt of options) {
    voteCounts[opt.id] = 0;
  }

  const pollId = generateId('poll');
  try {
    await setDoc(doc(db, 'polls', pollId), {
      creatorId: creator.uid,
      creatorUsername: creator.username,
      creatorDisplayName: clampString(creator.displayName, DISPLAY_NAME_MAX),
      creatorAvatarUrl: creator.avatarUrl.startsWith('data:')
        ? ''
        : clampString(creator.avatarUrl, AVATAR_URL_MAX),
      question,
      options,
      voteCounts,
      totalVotes: 0,
      status: 'open',
      closesAtMs: Math.round(input.closesAtMs),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return pollId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `polls/${pollId}`);
  }
}

export async function closePoll(pollId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'polls', pollId), {
      status: 'closed',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `polls/${pollId}`);
  }
}

export async function deletePoll(pollId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'polls', pollId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `polls/${pollId}`);
  }
}

export async function voteOnPoll(
  poll: FanPoll,
  userId: string,
  optionId: string
): Promise<'created' | 'changed' | 'unchanged'> {
  if (poll.creatorId === userId) {
    throw new Error("Creators can't vote on their own polls.");
  }
  if (poll.status !== 'open' || Date.now() > poll.closesAtMs) {
    throw new Error('This poll is closed.');
  }
  const voteId = `${poll.id}_${userId}`;
  const pollRef = doc(db, 'polls', poll.id);
  const voteRef = doc(db, 'pollVotes', voteId);

  try {
    return await runTransaction(db, async (tx) => {
      const [pollSnap, voteSnap] = await Promise.all([tx.get(pollRef), tx.get(voteRef)]);
      if (!pollSnap.exists()) {
        throw new Error('This poll no longer exists.');
      }
      const livePoll = pollSnap.data() as Omit<FanPoll, 'id'>;
      if (livePoll.creatorId === userId) {
        throw new Error("Creators can't vote on their own polls.");
      }
      if (livePoll.status !== 'open' || Date.now() > livePoll.closesAtMs) {
        throw new Error('This poll is closed.');
      }
      const liveCounts = livePoll.voteCounts ?? {};
      if (!(optionId in liveCounts)) {
        throw new Error('Invalid poll option.');
      }

      if (voteSnap.exists()) {
        const previousOptionId = voteSnap.data()?.optionId;
        if (typeof previousOptionId === 'string' && previousOptionId === optionId) {
          return 'unchanged';
        }
        const nextVoteCounts = { ...liveCounts };
        if (typeof previousOptionId === 'string' && previousOptionId in nextVoteCounts) {
          nextVoteCounts[previousOptionId] = Math.max(
            0,
            (nextVoteCounts[previousOptionId] ?? 1) - 1
          );
        }
        nextVoteCounts[optionId] = (nextVoteCounts[optionId] ?? 0) + 1;

        tx.update(voteRef, { optionId });
        tx.update(pollRef, {
          voteCounts: nextVoteCounts,
          updatedAt: serverTimestamp(),
        });
        return 'changed';
      }

      const nextVoteCounts = {
        ...liveCounts,
        [optionId]: (liveCounts[optionId] ?? 0) + 1,
      };
      tx.set(voteRef, {
        pollId: poll.id,
        userId,
        optionId,
        createdAt: serverTimestamp(),
      });
      tx.update(pollRef, {
        voteCounts: nextVoteCounts,
        totalVotes: (livePoll.totalVotes ?? 0) + 1,
        updatedAt: serverTimestamp(),
      });
      return 'created';
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `pollVotes/${voteId}`);
  }
}

export async function saveUserPreferences(
  uid: string,
  prefs: Omit<UserPreferences, 'uid' | 'updatedAt'>
): Promise<void> {
  const prefRef = doc(db, 'userPreferences', uid);
  try {
    const existing = await getDoc(prefRef);
    const payload = {
      uid,
      recentSearches: prefs.recentSearches.slice(0, 20),
      preferredPlatforms: prefs.preferredPlatforms.slice(0, 19),
      preferredCategories: prefs.preferredCategories.slice(0, 12),
      browserPushEnabled: Boolean(prefs.browserPushEnabled),
      remindersLastSeenAtMs: Math.max(0, Math.round(prefs.remindersLastSeenAtMs ?? 0)),
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(prefRef, payload);
    } else {
      await setDoc(prefRef, payload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `userPreferences/${uid}`);
  }
}

const MOCK_USERNAMES = ['maya_chen', 'marcus_vale', 'elena_rostova'];

let showcaseCleanupAttempted = false;

export async function cleanupShowcaseMockDataIfAdmin(
  userEmail?: string | null
): Promise<boolean> {
  if (showcaseCleanupAttempted) return false;
  if (userEmail !== 'solomontapiwa92@gmail.com') return false;
  showcaseCleanupAttempted = true;

  try {
    const [creatorsSnap, dropsSnap, pollsSnap, ...usernameSnaps] = await Promise.all([
      getDocs(collection(db, 'creators')),
      getDocs(collection(db, 'drops')),
      getDocs(collection(db, 'polls')),
      ...MOCK_USERNAMES.map((uname) => getDoc(doc(db, 'usernames', uname))),
    ]);

    const refsToDelete = [];

    for (const d of creatorsSnap.docs) {
      if (d.id.startsWith('showcase_')) {
        refsToDelete.push(d.ref);
      }
    }
    for (const d of dropsSnap.docs) {
      const data = d.data();
      if (
        d.id.startsWith('showcase_') ||
        (typeof data.creatorId === 'string' && data.creatorId.startsWith('showcase_'))
      ) {
        refsToDelete.push(d.ref);
      }
    }
    for (const d of pollsSnap.docs) {
      const data = d.data();
      if (
        d.id.startsWith('showcase_') ||
        (typeof data.creatorId === 'string' && data.creatorId.startsWith('showcase_'))
      ) {
        refsToDelete.push(d.ref);
      }
    }
    for (const snap of usernameSnaps) {
      if (snap.exists()) {
        const data = snap.data();
        if (typeof data?.uid === 'string' && data.uid.startsWith('showcase_')) {
          refsToDelete.push(snap.ref);
        }
      }
    }

    if (refsToDelete.length === 0) return false;

    for (let i = 0; i < refsToDelete.length; i += 400) {
      const batch = writeBatch(db);
      for (const ref of refsToDelete.slice(i, i + 400)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
    return true;
  } catch {
    showcaseCleanupAttempted = false;
    return false;
  }
}

export async function deleteUserAccountData(
  uid: string,
  knownUsername?: string
): Promise<void> {
  try {
    const [
      creatorSnap,
      prefSnap,
      myDropsSnap,
      myPollsSnap,
      myHypesSnap,
      myNotifsSnap,
      myFollowsSnap,
      myVotesSnap,
    ] = await Promise.all([
      getDoc(doc(db, 'creators', uid)),
      getDoc(doc(db, 'userPreferences', uid)),
      getDocs(query(collection(db, 'drops'), where('creatorId', '==', uid))),
      getDocs(query(collection(db, 'polls'), where('creatorId', '==', uid))),
      getDocs(query(collection(db, 'dropHypes'), where('userId', '==', uid))),
      getDocs(query(collection(db, 'dropNotifications'), where('userId', '==', uid))),
      getDocs(query(collection(db, 'creatorFollows'), where('userId', '==', uid))),
      getDocs(query(collection(db, 'pollVotes'), where('userId', '==', uid))),
    ]);

    const myDropIds = new Set(myDropsSnap.docs.map((d) => d.id));
    const myPollIds = new Set(myPollsSnap.docs.map((d) => d.id));

    const foreignHypes = myHypesSnap.docs.filter((d) => {
      const dropId = d.data()?.dropId;
      return typeof dropId === 'string' && !myDropIds.has(dropId);
    });
    const ownDropHypes = myHypesSnap.docs.filter((d) => {
      const dropId = d.data()?.dropId;
      return typeof dropId !== 'string' || myDropIds.has(dropId);
    });

    const foreignNotifs = myNotifsSnap.docs.filter((d) => {
      const dropId = d.data()?.dropId;
      return typeof dropId === 'string' && !myDropIds.has(dropId);
    });
    const ownDropNotifs = myNotifsSnap.docs.filter((d) => {
      const dropId = d.data()?.dropId;
      return typeof dropId !== 'string' || myDropIds.has(dropId);
    });

    const foreignVotes = myVotesSnap.docs.filter((d) => {
      const pollId = d.data()?.pollId;
      return typeof pollId === 'string' && !myPollIds.has(pollId);
    });
    const ownPollVotes = myVotesSnap.docs.filter((d) => {
      const pollId = d.data()?.pollId;
      return typeof pollId !== 'string' || myPollIds.has(pollId);
    });

    for (const hypeDoc of foreignHypes) {
      const dropId = hypeDoc.data().dropId as string;
      const dropRef = doc(db, 'drops', dropId);
      const runHypeCleanup = async (forceSkipDropUpdate: boolean, forceDropUpdate: boolean) => {
        await runTransaction(db, async (tx) => {
          const [hSnap, dSnap] = await Promise.all([tx.get(hypeDoc.ref), tx.get(dropRef)]);
          if (!hSnap.exists()) return;
          tx.delete(hypeDoc.ref);
          if (forceSkipDropUpdate || !dSnap.exists()) return;
          const dData = dSnap.data();
          const count = dData?.hypeCount;
          const scheduledAtMs = dData?.scheduledAtMs;
          const shouldDecrement =
            forceDropUpdate ||
            (typeof scheduledAtMs === 'number' && scheduledAtMs > Date.now());
          if (shouldDecrement && typeof count === 'number' && count > 0) {
            tx.update(dropRef, {
              hypeCount: count - 1,
              updatedAt: serverTimestamp(),
            });
          }
        });
      };

      try {
        await runHypeCleanup(false, false);
      } catch {
        // Handle tight clock-skew around scheduledAtMs boundary by trying alternate branch
        try {
          await runHypeCleanup(true, false);
        } catch {
          await runHypeCleanup(false, true);
        }
      }
    }

    for (const notifDoc of foreignNotifs) {
      const dropId = notifDoc.data().dropId as string;
      await cleanupDropNotificationSafe(dropId, uid);
    }

    for (const voteDoc of foreignVotes) {
      const pollId = voteDoc.data().pollId as string;
      const pollRef = doc(db, 'polls', pollId);
      await runTransaction(db, async (tx) => {
        const [vSnap, pSnap] = await Promise.all([tx.get(voteDoc.ref), tx.get(pollRef)]);
        if (!vSnap.exists()) return;
        tx.delete(voteDoc.ref);
        if (!pSnap.exists()) return;
        const pData = pSnap.data();
        const optionId = vSnap.data()?.optionId;
        const totalVotes = pData?.totalVotes;
        const voteCounts = pData?.voteCounts as Record<string, number> | undefined;
        if (
          pData?.status === 'open' &&
          typeof totalVotes === 'number' &&
          totalVotes > 0 &&
          typeof optionId === 'string' &&
          voteCounts &&
          optionId in voteCounts &&
          typeof voteCounts[optionId] === 'number' &&
          voteCounts[optionId] > 0
        ) {
          tx.update(pollRef, {
            voteCounts: {
              ...voteCounts,
              [optionId]: voteCounts[optionId] - 1,
            },
            totalVotes: totalVotes - 1,
            updatedAt: serverTimestamp(),
          });
        }
      });
    }

    const refsToDelete: DocumentReference[] = [
      ...myDropsSnap.docs.map((d) => d.ref),
      ...myPollsSnap.docs.map((d) => d.ref),
      ...ownDropHypes.map((d) => d.ref),
      ...ownDropNotifs.map((d) => d.ref),
      ...ownPollVotes.map((d) => d.ref),
      ...myFollowsSnap.docs.map((d) => d.ref),
    ];

    const usernameFromDoc = creatorSnap.exists()
      ? (creatorSnap.data()?.username as string | undefined)
      : undefined;
    const usernamesToCheck = Array.from(
      new Set([knownUsername, usernameFromDoc].filter((u): u is string => Boolean(u)))
    );

    for (const uname of usernamesToCheck) {
      const uSnap = await getDoc(doc(db, 'usernames', uname));
      if (uSnap.exists() && uSnap.data()?.uid === uid) {
        refsToDelete.push(uSnap.ref);
      }
    }

    if (creatorSnap.exists()) {
      refsToDelete.push(creatorSnap.ref);
    }
    if (prefSnap.exists()) {
      refsToDelete.push(prefSnap.ref);
    }

    for (let i = 0; i < refsToDelete.length; i += 400) {
      const batch = writeBatch(db);
      for (const ref of refsToDelete.slice(i, i + 400)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}
