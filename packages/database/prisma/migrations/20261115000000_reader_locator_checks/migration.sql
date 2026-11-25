BEGIN;

-- Keep the original migration and history intact; reject incomplete variants
-- explicitly because PostgreSQL CHECK accepts an unknown (NULL) result.
ALTER TABLE "reading_progress"
  ADD CONSTRAINT "ck_reading_progress_locator_total"
  CHECK (
    jsonb_typeof("locator") = 'object'
    AND CASE "locator" ->> 'kind'
      WHEN 'illustrated' THEN
        "locator" ?& ARRAY['kind', 'pageId', 'assetId', 'offset']
        AND "locator" -> 'pageId' <> 'null'::jsonb
        AND "locator" -> 'assetId' <> 'null'::jsonb
      WHEN 'text' THEN
        "locator" ?& ARRAY['kind', 'documentDigest', 'blockIndex', 'blockDigest', 'offset']
        AND "locator" -> 'documentDigest' <> 'null'::jsonb
        AND "locator" -> 'blockDigest' <> 'null'::jsonb
      ELSE FALSE
    END
  ) NOT VALID;

-- Validation fails closed on existing invalid data. No anchor is fabricated,
-- and no progress or visit row is deleted or rewritten.
ALTER TABLE "reading_progress"
  VALIDATE CONSTRAINT "ck_reading_progress_locator_total";

COMMIT;
