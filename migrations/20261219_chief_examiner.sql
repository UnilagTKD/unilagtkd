ALTER TABLE grading_examiner_invites
  ADD COLUMN IF NOT EXISTS is_chief_examiner boolean NOT NULL DEFAULT false;
