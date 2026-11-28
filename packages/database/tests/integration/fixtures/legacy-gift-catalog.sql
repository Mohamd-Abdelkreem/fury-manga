-- PostgreSQL 18.4 schema-only snapshot for the disposable legacy rehearsal.
-- Enum labels came from pg_catalog. Table DDL came from pg_dump --schema-only.
-- The original migration SQL is unavailable. This fixture does not represent its bytes.
CREATE TYPE public.gift_type AS ENUM ('avatar_frame', 'comment_decoration');
CREATE TYPE public.gift_status AS ENUM ('active', 'disabled', 'archived');

CREATE TABLE public.gift_designs (
    id uuid NOT NULL,
    slug character varying(80) NOT NULL,
    name character varying(120) NOT NULL,
    description character varying(300) NOT NULL,
    type public.gift_type NOT NULL,
    status public.gift_status DEFAULT 'active'::public.gift_status NOT NULL,
    media_asset_id uuid NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    version integer DEFAULT 0 NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT ck_gift_designs_description_nonblank CHECK (((length(btrim((description)::text)) >= 1) AND (length(btrim((description)::text)) <= 300))),
    CONSTRAINT ck_gift_designs_name_nonblank CHECK (((length(btrim((name)::text)) >= 1) AND (length(btrim((name)::text)) <= 120))),
    CONSTRAINT ck_gift_designs_slug_nonblank CHECK (((length(btrim((slug)::text)) >= 1) AND (length(btrim((slug)::text)) <= 80))),
    CONSTRAINT ck_gift_designs_version_nonnegative CHECK ((version >= 0))
);

CREATE TABLE public.gift_grants (
    id uuid NOT NULL,
    gift_id uuid NOT NULL,
    user_id uuid NOT NULL,
    granted_by_user_id uuid,
    reason character varying(300) NOT NULL,
    granted_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    revoked_at timestamp(6) with time zone,
    revoked_by_user_id uuid,
    CONSTRAINT ck_gift_grants_reason_nonblank CHECK (((length(btrim((reason)::text)) >= 1) AND (length(btrim((reason)::text)) <= 300))),
    CONSTRAINT ck_gift_grants_revoked_order CHECK (((revoked_at IS NULL) OR (revoked_at >= granted_at)))
);

CREATE TABLE public.user_appearance_selections (
    user_id uuid NOT NULL,
    avatar_frame_gift_id uuid,
    comment_decoration_gift_id uuid,
    version integer DEFAULT 0 NOT NULL,
    updated_at timestamp(6) with time zone NOT NULL,
    CONSTRAINT ck_user_appearance_selections_version_nonnegative CHECK ((version >= 0))
);

ALTER TABLE ONLY public.gift_designs
    ADD CONSTRAINT gift_designs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.gift_designs
    ADD CONSTRAINT gift_designs_slug_key UNIQUE (slug);

ALTER TABLE ONLY public.gift_grants
    ADD CONSTRAINT gift_grants_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.user_appearance_selections
    ADD CONSTRAINT user_appearance_selections_pkey PRIMARY KEY (user_id);

CREATE INDEX gift_designs_type_status_order_idx ON public.gift_designs USING btree (type, status, sort_order, created_at DESC, id);

CREATE UNIQUE INDEX gift_grants_active_user_gift_key ON public.gift_grants USING btree (user_id, gift_id) WHERE (revoked_at IS NULL);

CREATE INDEX gift_grants_gift_active_idx ON public.gift_grants USING btree (gift_id, revoked_at);

CREATE INDEX gift_grants_user_active_idx ON public.gift_grants USING btree (user_id, revoked_at, granted_at DESC, id);

ALTER TABLE ONLY public.gift_designs
    ADD CONSTRAINT gift_designs_media_asset_id_fkey FOREIGN KEY (media_asset_id) REFERENCES public.media_assets(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY public.gift_grants
    ADD CONSTRAINT gift_grants_gift_id_fkey FOREIGN KEY (gift_id) REFERENCES public.gift_designs(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY public.gift_grants
    ADD CONSTRAINT gift_grants_granted_by_user_id_fkey FOREIGN KEY (granted_by_user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY public.gift_grants
    ADD CONSTRAINT gift_grants_revoked_by_user_id_fkey FOREIGN KEY (revoked_by_user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY public.gift_grants
    ADD CONSTRAINT gift_grants_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY public.user_appearance_selections
    ADD CONSTRAINT user_appearance_selections_avatar_frame_gift_id_fkey FOREIGN KEY (avatar_frame_gift_id) REFERENCES public.gift_designs(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY public.user_appearance_selections
    ADD CONSTRAINT user_appearance_selections_comment_decoration_gift_id_fkey FOREIGN KEY (comment_decoration_gift_id) REFERENCES public.gift_designs(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY public.user_appearance_selections
    ADD CONSTRAINT user_appearance_selections_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;
