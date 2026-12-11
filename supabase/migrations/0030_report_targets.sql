-- Allow reporting community posts and comments.
-- The original enum only had listing/review/profile/trick, so reports failed.

ALTER TYPE report_target_type ADD VALUE IF NOT EXISTS 'post';
ALTER TYPE report_target_type ADD VALUE IF NOT EXISTS 'comment';
