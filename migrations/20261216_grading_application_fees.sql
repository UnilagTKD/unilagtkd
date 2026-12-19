ALTER TABLE dues
  ADD COLUMN IF NOT EXISTS grading_request_id uuid
  REFERENCES grading_requests(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS dues_grading_request_id_unique
  ON dues (grading_request_id)
  WHERE grading_request_id IS NOT NULL;
