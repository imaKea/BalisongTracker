-- Multi-platform video support for tricks (additive, backward-compatible)
-- Keeps youtube_url for legacy compatibility and backfills from it.

ALTER TABLE public.tricks
  ADD COLUMN IF NOT EXISTS video_url text,
  ADD COLUMN IF NOT EXISTS video_platform text,
  ADD COLUMN IF NOT EXISTS video_embed_url text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'tricks_video_platform_check'
      AND conrelid = 'public.tricks'::regclass
  ) THEN
    ALTER TABLE public.tricks
      ADD CONSTRAINT tricks_video_platform_check
      CHECK (
        video_platform IS NULL
        OR video_platform IN ('youtube', 'instagram', 'tiktok', 'facebook', 'x')
      );
  END IF;
END $$;

-- Backfill existing YouTube rows.
UPDATE public.tricks
SET
  video_url = COALESCE(video_url, youtube_url),
  video_platform = COALESCE(video_platform, 'youtube'),
  video_embed_url = COALESCE(
    video_embed_url,
    CASE
      WHEN youtube_url ~ '([A-Za-z0-9_-]{11})'
        THEN 'https://www.youtube-nocookie.com/embed/' || substring(youtube_url from '([A-Za-z0-9_-]{11})')
      ELSE NULL
    END
  )
WHERE youtube_url IS NOT NULL
  AND btrim(youtube_url) <> ''
  AND (video_url IS NULL OR video_platform IS NULL);

CREATE INDEX IF NOT EXISTS tricks_video_platform_idx ON public.tricks (video_platform);
