ALTER TABLE grading_candidates
  ADD COLUMN IF NOT EXISTS score_courtesy integer,
  ADD COLUMN IF NOT EXISTS score_integrity integer,
  ADD COLUMN IF NOT EXISTS score_perseverance integer,
  ADD COLUMN IF NOT EXISTS score_self_control integer,
  ADD COLUMN IF NOT EXISTS score_indomitable_spirit integer;
