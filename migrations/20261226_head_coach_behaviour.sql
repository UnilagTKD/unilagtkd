-- Coaches mark behaviour; the head coach's marks are the ones that must be in.
-- Additive and safe to re-run, apart from removing five columns that were never used.
ALTER TABLE grading_examiner_marks
  DROP COLUMN IF EXISTS score_attendance,
  DROP COLUMN IF EXISTS score_leadership,
  DROP COLUMN IF EXISTS score_courtesy,
  DROP COLUMN IF EXISTS score_attitude,
  DROP COLUMN IF EXISTS score_conduct;

ALTER TABLE grading_events
  ADD COLUMN IF NOT EXISTS head_coach_id uuid REFERENCES users(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS grading_behaviour_marks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES grading_candidates(id) ON DELETE CASCADE,
  coach_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score_attendance integer,
  score_leadership integer,
  score_courtesy integer,
  score_attitude integer,
  score_conduct integer,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT grading_behaviour_marks_candidate_coach_unique UNIQUE (candidate_id, coach_id)
);
CREATE INDEX IF NOT EXISTS grading_behaviour_marks_candidate_idx ON grading_behaviour_marks (candidate_id);
ALTER TABLE grading_behaviour_marks ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY server_only ON grading_behaviour_marks AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
