-- Brings both grading score tables in line with src/db/schema.ts.
-- Additive and safe to re-run, including where
-- 20261219_grading_behavioural_scores.sql has already been applied.
ALTER TABLE grading_examiner_marks
  ADD COLUMN IF NOT EXISTS score_hand_techniques integer,
  ADD COLUMN IF NOT EXISTS score_kicks integer,
  ADD COLUMN IF NOT EXISTS score_stances integer,
  ADD COLUMN IF NOT EXISTS score_combinations integer;

ALTER TABLE grading_candidates
  ADD COLUMN IF NOT EXISTS score_hand_techniques integer,
  ADD COLUMN IF NOT EXISTS score_kicks integer,
  ADD COLUMN IF NOT EXISTS score_stances integer,
  ADD COLUMN IF NOT EXISTS score_combinations integer,
  ADD COLUMN IF NOT EXISTS score_courtesy integer,
  ADD COLUMN IF NOT EXISTS score_conduct integer,
  ADD COLUMN IF NOT EXISTS score_leadership integer,
  ADD COLUMN IF NOT EXISTS score_attitude integer,
  ADD COLUMN IF NOT EXISTS score_attendance integer;
