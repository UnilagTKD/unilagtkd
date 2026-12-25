-- Grading results, approval, report cards and history.
-- Additive and safe to re-run.
ALTER TABLE grading_events
  ADD COLUMN IF NOT EXISTS submitted_by uuid REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS submitted_at timestamptz;

ALTER TABLE grading_examiner_invites
  ADD COLUMN IF NOT EXISTS removed_at timestamptz,
  ADD COLUMN IF NOT EXISTS removed_reason text;

ALTER TABLE grading_candidates
  ADD COLUMN IF NOT EXISTS not_examined jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS decision varchar(10),
  ADD COLUMN IF NOT EXISTS celebrated_rank varchar(30),
  ADD COLUMN IF NOT EXISTS fee_note text,
  ADD COLUMN IF NOT EXISTS result_sheet jsonb,
  ADD COLUMN IF NOT EXISTS previous_belt_grade varchar(50),
  ADD COLUMN IF NOT EXISTS previous_rank_attained_at date,
  ADD COLUMN IF NOT EXISTS promotion_applied_at timestamptz,
  ADD COLUMN IF NOT EXISTS external_certificate_no varchar(100);

ALTER TABLE grading_examiner_marks
  ADD COLUMN IF NOT EXISTS locked boolean NOT NULL DEFAULT true;

ALTER TABLE grading_requests
  ADD COLUMN IF NOT EXISTS grading_id uuid REFERENCES grading_events(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS grading_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  grading_id uuid NOT NULL REFERENCES grading_events(id) ON DELETE CASCADE,
  candidate_id uuid,
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  actor_name varchar(255) NOT NULL,
  action varchar(60) NOT NULL,
  summary text NOT NULL,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS grading_history_grading_id_idx
  ON grading_history (grading_id, created_at);

ALTER TABLE grading_history ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY server_only ON grading_history AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Before this release, taking an examiner off a grading only revoked the link.
-- Publishing never revoked links on an unpublished grading, so these are all
-- removals. The submitted_at/history checks keep a re-run from touching a
-- grading that has since been published and reopened.
UPDATE grading_examiner_invites i
SET removed_at = i.revoked_at
FROM grading_events e
WHERE e.id = i.grading_id
  AND i.revoked_at IS NOT NULL
  AND i.removed_at IS NULL
  AND e.status IN ('scheduled', 'in_progress')
  AND NOT EXISTS (SELECT 1 FROM grading_history h WHERE h.grading_id = e.id);

-- A pass the coach or admin gave although the marks fell short.
ALTER TYPE grading_outcome ADD VALUE IF NOT EXISTS 'trial_pass' AFTER 'pass';
