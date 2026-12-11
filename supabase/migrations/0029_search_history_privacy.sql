-- Server-side search history privacy control

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS save_search_history boolean NOT NULL DEFAULT true;
