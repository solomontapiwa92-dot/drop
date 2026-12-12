'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { useDrop } from './DropProvider';
import { CreatorAvatar } from './CreatorAvatar';
import { PlatformGridPicker } from './PlatformGridPicker';
import { processProfileImageFile } from '@/lib/image-upload';
import { isUsernameAvailable, saveCreatorProfile } from '@/lib/drop-service';
import {
  BIO_MAX,
  DISPLAY_NAME_MAX,
  normalizeUsername,
  validateUsername,
} from '@/lib/validation';
import type { CreatorPlatform, CreatorProfile } from '@/lib/types';

export function ProfilePlatformsModal() {
  const { user, myCreatorProfile, profileModalOpen, closeProfileModal } = useDrop();

  useEffect(() => {
    if (!profileModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeProfileModal();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileModalOpen, closeProfileModal]);

  return (
    <AnimatePresence>
      {profileModalOpen && user && (
        <ProfilePlatformsModalContent
          key={user.uid}
          user={user}
          myCreatorProfile={myCreatorProfile}
          onClose={closeProfileModal}
        />
      )}
    </AnimatePresence>
  );
}

function ProfilePlatformsModalContent({
  user,
  myCreatorProfile,
  onClose,
}: {
  user: User;
  myCreatorProfile: CreatorProfile | null;
  onClose: () => void;
}) {
  const { showToast } = useDrop();

  const [username, setUsername] = useState(
    () => myCreatorProfile?.username ?? normalizeUsername(user.displayName ?? '')
  );
  const [displayName, setDisplayName] = useState(
    () => myCreatorProfile?.displayName ?? user.displayName ?? ''
  );
  const [bio, setBio] = useState(() => myCreatorProfile?.bio ?? '');
  const [avatarUrl, setAvatarUrl] = useState(
    () => myCreatorProfile?.avatarUrl ?? user.photoURL ?? ''
  );
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedPlatforms, setSelectedPlatforms] = useState<CreatorPlatform[]>(
    () => myCreatorProfile?.platforms ?? []
  );
  const [usernameCheckMsg, setUsernameCheckMsg] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const handleUsernameBlur = async () => {
    const clean = normalizeUsername(username);
    setUsername(clean);
    const err = validateUsername(clean);
    if (err) {
      setUsernameCheckMsg(err);
      return;
    }
    const ok = await isUsernameAvailable(clean, user.uid);
    setUsernameCheckMsg(ok ? `@${clean} is available` : `@${clean} is already taken`);
  };

  const onAvatarFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setAvatarError(null);
    setUploadingAvatar(true);
    try {
      const processed = await processProfileImageFile(file);
      setAvatarUrl(processed);
      showToast(
        myCreatorProfile
          ? 'Photo ready — click Save changes to update your page.'
          : 'Profile photo ready!'
      );
    } catch (err) {
      setAvatarError(
        err instanceof Error ? err.message : 'Could not process the selected image.'
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const onSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setSavingProfile(true);
    try {
      await saveCreatorProfile(
        user.uid,
        {
          username,
          displayName,
          bio,
          avatarUrl,
          platforms: selectedPlatforms,
        },
        myCreatorProfile?.username
      );
      showToast('Profile & platforms saved!');
      onClose();
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Failed to save creator profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 w-full flex flex-col bg-[#F0F2F5]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-platforms-modal-title"
    >
      {/* Full-width Header */}
      <header className="w-full bg-white border-b border-[#DADDE1] shrink-0">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-start justify-between gap-4">
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs font-semibold text-[#1466D8]">Account</p>
            <h2
              id="profile-platforms-modal-title"
              className="font-display text-xl sm:text-2xl font-bold text-[#1C1E21]"
            >
              Profile &amp; Platforms
            </h2>
            <p className="text-xs sm:text-sm text-[#65676B]">
              {myCreatorProfile
                ? 'Update your creator page, avatar, bio, and connected platforms.'
                : 'Claim your @username, bio, and platforms to start scheduling drops and fan polls.'}
            </p>
          </div>
          <button
            type="button"
            disabled={savingProfile}
            onClick={onClose}
            aria-label="Close Profile & Platforms"
            className="p-2 text-[#65676B] hover:text-[#1C1E21] hover:bg-[#F0F2F5] rounded-lg transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Scrollable Full-Screen Form Body */}
      <form onSubmit={onSaveProfile} className="flex flex-col flex-1 min-h-0">
        <div className="flex-1 overflow-y-auto overscroll-contain">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-8">
            <div className="bg-white border border-[#DADDE1] rounded-2xl p-4 sm:p-8 space-y-6 sm:space-y-8">
              {/* Profile Picture Upload */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[#E4E6EB]">
                <CreatorAvatar
                  src={avatarUrl}
                  name={displayName || username || 'Creator'}
                  size="xl"
                />
                <div className="space-y-2.5 flex-1">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[#1C1E21]">Profile picture</p>
                    <p className="text-xs text-[#65676B]">
                      Shown top center on your public creator page · PNG, JPG, or WebP
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={onAvatarFileSelected}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#1C1E21] bg-[#F0F2F5] border border-[#CED0D4] rounded-lg hover:border-[#1877F2]/60 hover:bg-white disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>
                        {uploadingAvatar
                          ? 'Processing photo...'
                          : avatarUrl
                          ? 'Change photo'
                          : 'Upload photo'}
                      </span>
                    </button>
                    {user.photoURL && avatarUrl !== user.photoURL && (
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarError(null);
                          setAvatarUrl(user.photoURL ?? '');
                        }}
                        className="px-3 py-2 text-xs font-medium text-[#1466D8] hover:underline transition-colors whitespace-nowrap shrink-0"
                      >
                        Use Google photo
                      </button>
                    )}
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarError(null);
                          setAvatarUrl('');
                        }}
                        className="px-3 py-2 text-xs font-medium text-[#65676B] hover:text-red-600 transition-colors whitespace-nowrap shrink-0"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  {avatarError && (
                    <p className="text-xs font-medium text-red-600">{avatarError}</p>
                  )}
                  {!avatarError && myCreatorProfile && avatarUrl !== myCreatorProfile.avatarUrl && (
                    <p className="text-xs font-medium text-[#1466D8]">
                      New photo selected — click Save changes below to update your creator page.
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
                <div className="space-y-2 min-w-0">
                  <label
                    htmlFor="modal-creator-username"
                    className="block text-sm font-medium text-[#1C1E21]"
                  >
                    Creator username (your shareable link)
                  </label>
                  <div className="flex items-center border border-[#CED0D4] rounded-lg overflow-hidden focus-within:border-[#1877F2] bg-white">
                    <span className="px-3 py-2.5 text-sm font-mono text-[#65676B] bg-[#F0F2F5] border-r border-[#CED0D4] select-none shrink-0">
                      /c/
                    </span>
                    <input
                      id="modal-creator-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                      onBlur={handleUsernameBlur}
                      placeholder="your_username"
                      maxLength={30}
                      required
                      className="flex-1 min-w-0 px-3 py-2.5 text-sm font-mono focus:outline-none"
                    />
                  </div>
                  {usernameCheckMsg && (
                    <p
                      className={`text-xs ${
                        usernameCheckMsg.includes('available')
                          ? 'text-emerald-700'
                          : 'text-[#1466D8]'
                      }`}
                    >
                      {usernameCheckMsg}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="modal-creator-display-name"
                    className="block text-sm font-medium text-[#1C1E21]"
                  >
                    Display name
                  </label>
                  <input
                    id="modal-creator-display-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Maya Chen"
                    maxLength={DISPLAY_NAME_MAX}
                    required
                    className="w-full px-3.5 py-2.5 text-sm border border-[#CED0D4] rounded-lg focus:outline-none focus:border-[#1877F2]"
                  />
                </div>

                <div className="md:col-span-2 space-y-2">
                  <label
                    htmlFor="modal-creator-bio"
                    className="block text-sm font-medium text-[#1C1E21]"
                  >
                    Bio
                  </label>
                  <textarea
                    id="modal-creator-bio"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Tell fans what you create and what drops they can expect..."
                    rows={3}
                    maxLength={BIO_MAX}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#CED0D4] rounded-lg focus:outline-none focus:border-[#1877F2] resize-none"
                  />
                  <p className="text-xs text-[#65676B] text-right font-mono tabular-nums">
                    {bio.length}/{BIO_MAX}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E4E6EB]">
                <PlatformGridPicker
                  selected={selectedPlatforms}
                  onChange={setSelectedPlatforms}
                />
              </div>

              {profileError && (
                <p className="text-sm text-red-600 font-medium">{profileError}</p>
              )}
            </div>
          </div>
        </div>

        {/* Sticky Full-Width Footer */}
        <footer className="w-full bg-white border-t border-[#DADDE1] shrink-0">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={savingProfile}
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#1C1E21] bg-[#F0F2F5] border border-[#CED0D4] rounded-xl hover:bg-[#E4E6EB] disabled:opacity-60 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-6 py-2 text-sm font-semibold text-white bg-[#1877F2] rounded-xl hover:bg-[#166FE5] disabled:opacity-60 transition-colors"
            >
              {savingProfile
                ? 'Saving profile...'
                : myCreatorProfile
                ? 'Save changes'
                : 'Complete registration'}
            </button>
          </div>
        </footer>
      </form>
    </motion.div>
  );
}
