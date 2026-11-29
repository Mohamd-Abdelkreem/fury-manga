BEGIN;

-- Existing locators retain their original offset semantics.
ALTER TABLE "reading_progress"
  ADD CONSTRAINT "ck_reading_progress_viewport_anchor"
  CHECK (
    CASE
      WHEN NOT ("locator" ? 'anchorOffset') THEN TRUE
      WHEN jsonb_typeof("locator" -> 'anchorOffset') = 'number'
        THEN ("locator" ->> 'anchorOffset')::NUMERIC BETWEEN 0 AND 1
      ELSE FALSE
    END
  );

COMMIT;
