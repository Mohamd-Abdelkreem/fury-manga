ALTER TABLE "gift_designs"
    ADD COLUMN "accent_color" VARCHAR(7),
    ADD CONSTRAINT "gift_designs_accent_color_check"
        CHECK ("accent_color" IS NULL OR "accent_color" ~* '^#[0-9a-f]{6}$');
