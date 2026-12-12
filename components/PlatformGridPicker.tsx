'use client';

import React from 'react';
import { Check } from 'lucide-react';
import type { CreatorPlatform, PlatformId } from '@/lib/types';
import { PLATFORMS, PlatformLogoIcon } from '@/lib/platforms';

export function PlatformGridPicker({
  selected,
  onChange,
}: {
  selected: CreatorPlatform[];
  onChange: (next: CreatorPlatform[]) => void;
}) {
  const selectedMap = new Map(selected.map((p) => [p.platformId, p]));

  const togglePlatform = (platformId: PlatformId) => {
    if (selectedMap.has(platformId)) {
      onChange(selected.filter((p) => p.platformId !== platformId));
    } else {
      const meta = PLATFORMS.find((m) => m.id === platformId);
      onChange([
        ...selected,
        {
          platformId,
          handle: '',
          url: meta ? '' : '',
        },
      ]);
    }
  };

  const updateHandle = (platformId: PlatformId, handle: string) => {
    const meta = PLATFORMS.find((m) => m.id === platformId);
    const autoUrl = handle.trim() && meta ? meta.buildUrl(handle) : '';
    onChange(
      selected.map((item) =>
        item.platformId === platformId ? { ...item, handle, url: autoUrl } : item
      )
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-[#1C1E21]">
          1. Select all platforms where you publish drops
        </p>
        <p className="text-xs text-[#65676B] mt-1">
          Only the platforms you select here will be available when scheduling a Drop.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3 mt-4">
          {PLATFORMS.map((platform) => {
            const isSelected = selectedMap.has(platform.id);
            return (
              <button
                key={platform.id}
                type="button"
                onClick={() => togglePlatform(platform.id)}
                aria-pressed={isSelected}
                className={`flex items-center justify-between gap-2 p-2.5 sm:p-3 rounded-xl border text-left transition-colors min-w-0 ${
                  isSelected
                    ? 'border-[#1877F2] bg-[#E7F3FF]/60 text-[#1C1E21]'
                    : 'border-[#DADDE1] bg-white text-[#1C1E21] hover:border-[#1877F2]/60'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <PlatformLogoIcon platformId={platform.id} className="w-5 h-5 shrink-0" />
                  <span className="text-xs sm:text-sm font-medium truncate">{platform.name}</span>
                </span>
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                    isSelected
                      ? 'bg-[#1877F2] text-white'
                      : 'border border-[#CED0D4] bg-white'
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {selected.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-[#E4E6EB]">
          <p className="text-sm font-medium text-[#1C1E21]">
            2. Add your handles for each selected platform
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {selected.map((item) => {
              const meta = PLATFORMS.find((m) => m.id === item.platformId);
              if (!meta) return null;
              const previewUrl = item.handle.trim() ? meta.buildUrl(item.handle) : '';
              return (
                <div
                  key={item.platformId}
                  className="p-3.5 bg-[#F0F2F5] border border-[#DADDE1] rounded-xl space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#1C1E21]">
                      <PlatformLogoIcon platformId={item.platformId} className="w-4 h-4" />
                      <span>{meta.name}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => togglePlatform(item.platformId)}
                      className="text-xs text-[#65676B] hover:text-[#1C1E21] transition-colors"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="space-y-2">
                    <input
                      type="text"
                      value={item.handle}
                      onChange={(e) => updateHandle(item.platformId, e.target.value)}
                      placeholder={`Handle (e.g. ${meta.placeholderHandle})`}
                      maxLength={80}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#CED0D4] rounded-lg focus:outline-none focus:border-[#1877F2]"
                      required
                    />
                    <div
                      aria-label={`${meta.name} profile URL`}
                      className={`w-full px-3 py-1.5 text-xs font-mono bg-[#F7F8FA] border border-[#E4E6EB] rounded-lg truncate select-all ${
                        previewUrl ? 'text-[#1C1E21]' : 'text-[#8A8D91]'
                      }`}
                    >
                      {previewUrl || meta.buildUrl(meta.placeholderHandle)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
