import { NextRequest, NextResponse } from 'next/server';
import { buildDropIcsContent } from '@/lib/calendar';
import type { ContentType, PlatformId } from '@/lib/types';

function clamp(raw: string | null, max: number, fallback: string = ''): string {
  if (!raw) return fallback;
  return raw.trim().slice(0, max);
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;

  const id = clamp(searchParams.get('id'), 128, 'drop_event').replace(/[^a-zA-Z0-9_-]/g, '_');
  const title = clamp(searchParams.get('title'), 160, 'Creator Drop');
  const creatorName = clamp(searchParams.get('creatorName'), 80, 'Creator');
  const creatorUsername = clamp(searchParams.get('creatorUsername'), 40, 'creator');
  const platformId = clamp(searchParams.get('platformId'), 32, 'youtube') as PlatformId;
  const platformName = clamp(searchParams.get('platformName'), 40, 'Platform');
  const handle = clamp(searchParams.get('handle'), 80, `@${creatorUsername}`);
  const contentTypeRaw = clamp(searchParams.get('contentType'), 24, 'video');
  const contentType: ContentType = (
    ['video', 'livestream', 'podcast', 'short', 'article', 'track'].includes(contentTypeRaw)
      ? contentTypeRaw
      : 'video'
  ) as ContentType;
  const contentTypeLabel = clamp(searchParams.get('contentTypeLabel'), 40, 'Drop');
  const watchUrl = clamp(searchParams.get('watchUrl'), 320, req.nextUrl.origin);
  const description = clamp(searchParams.get('description'), 400, '');

  const startMsRaw = Number(searchParams.get('startMs'));
  const startMs =
    Number.isFinite(startMsRaw) && startMsRaw > 0 ? Math.round(startMsRaw) : Date.now();

  const durationRaw = Number(searchParams.get('durationMinutes'));
  const expectedDurationMinutes =
    Number.isFinite(durationRaw) && durationRaw >= 1 && durationRaw <= 2880
      ? Math.round(durationRaw)
      : undefined;

  const icsContent = buildDropIcsContent({
    drop: {
      id,
      title,
      description,
      creatorDisplayName: creatorName,
      creatorUsername,
      platformId,
      contentType,
      scheduledAtMs: startMs,
      expectedDurationMinutes,
    },
    platformName,
    socialHandle: handle,
    watchUrl,
    contentTypeLabel,
  });

  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const filename = `${slug || 'drop-event'}.ics`;

  const userAgent = req.headers.get('user-agent') || '';
  const isIosUa = /iPad|iPhone|iPod/i.test(userAgent);
  const disposition = isIosUa ? 'inline' : 'attachment';

  return new NextResponse(icsContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `${disposition}; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}

