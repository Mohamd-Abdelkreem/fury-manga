import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { performance } from "node:perf_hooks";

import {
  accountAppearanceResponseSchema,
  accountAvatarResponseSchema,
  appearanceSelectionResponseSchema,
  type CommentArtwork,
  giftGrantResponseSchema,
  notificationListResponseSchema,
  discussionResponseSchema,
  ownedAppearanceResponseSchema,
  viewerDiscussionResponseSchema,
} from "@fury/contracts";
import sharp from "sharp";
import { afterEach, beforeEach, expect, it } from "vitest";

import { createMediaConfig } from "./core/config/media.config.js";
import { AppearanceRenditions } from "./infrastructure/media/appearance-rendition.js";
import { ImageProcessor } from "./infrastructure/media/image-processor.js";
import { MediaStorage } from "./infrastructure/media/media-storage.js";
import { GiftGrantService } from "./modules/gifts/gift-grant.service.js";
import { GiftService } from "./modules/gifts/gift.service.js";
import { StarterGiftService } from "./modules/gifts/starter-gift.service.js";
import { MediaService } from "./modules/media/media.service.js";
import {
  api,
  startAdminBackend,
} from "./test-support/admin-backend.test-helper.js";
import { prepareTextDiscussion } from "./test-support/content-publication-fixture.test-helper.js";

import { measureAppearanceInChrome } from "./test-support/appearance-benchmark.test-helper.js";
import { portOf } from "./test-support/http-server.test-helper.js";

const accountPath = `${api}/users/me`;
type Session = Awaited<
  ReturnType<Awaited<ReturnType<typeof startAdminBackend>>["session"]>
>;
let fixture: Awaited<ReturnType<typeof startAdminBackend>>;
beforeEach(async () => {
  fixture = await startAdminBackend();
});
afterEach(async () => fixture.close());

const imageBytes = (body: unknown): Buffer => {
  if (!Buffer.isBuffer(body)) throw new Error("Expected image bytes.");
  return body;
};
const makeMediaServices = () => {
  const storage = new MediaStorage(createMediaConfig(fixture.root));
  const processor = new ImageProcessor();
  const media = new MediaService(fixture.database, storage, processor);
  const gifts = new GiftService(
    fixture.database,
    media,
    new AppearanceRenditions(fixture.database, storage, processor),
  );
  const grants = new GiftGrantService(fixture.database, () => new Date());
  return { media, storage, gifts, grants };
};
const createStarter = async () => {
  const owner = await fixture.createAccount({
    email: "mohamedabdelkreem770@gmail.com",
    role: "ADMIN",
  });
  const services = makeMediaServices();
  const starter = new StarterGiftService(
    fixture.database,
    services.media,
    services.gifts,
    services.grants,
  );
  await starter.importInventory(owner.id, (filename) =>
    readFile(
      new URL(
        `../../../docs/design/appearance-assets/${filename}`,
        import.meta.url,
      ),
    ),
  );
  await starter.provisionOwner();
  const session = await fixture.session(owner.email);
  const response = await session
    .authorize(fixture.http.get(`${accountPath}/appearance/inventory`))
    .expect(200);
  const { items } = ownedAppearanceResponseSchema.parse(response.body).data;
  expect(items.map(({ kind }) => kind)).toEqual([
    "avatar_frame",
    "avatar_frame",
    "avatar_frame",
    "avatar_frame",
    "comment_decoration",
    "comment_decoration",
    "comment_decoration",
    "comment_decoration",
  ]);
  return { ...services, owner, session, items };
};

const choose = (
  session: Session,
  kind: string,
  designId: string | null,
  expectedVersion: number,
) =>
  session
    .write(fixture.http.put(`${accountPath}/appearance/${kind}`))
    .send({ designId, expectedVersion });

const readCommentImage = (artwork: CommentArtwork, session?: Session) => {
  const request = fixture.http
    .get(api + artwork.path)
    .query({ revision: artwork.revision });
  return session ? session.authorize(request) : request;
};

it("serves owned thumbnails and bound avatars per session and denies a cached thumbnail after revocation", async () => {
  const { session: admin, items, media } = await createStarter();
  const [design] = items;
  if (!design?.thumbnail) throw new Error("Expected starter thumbnail.");
  const readerA = await fixture.createAccount();
  const readerB = await fixture.createAccount();
  const grantResponse = await admin
    .write(fixture.http.post(`${api}/admin/gifts/grants`))
    .send({ giftId: design.id, userId: readerA.id, grantId: randomUUID() })
    .expect(200);
  const grant = giftGrantResponseSchema.parse(grantResponse.body).data;
  const a = await fixture.session(readerA.email);
  const b = await fixture.session(readerB.email);
  const inventory = await a
    .authorize(fixture.http.get(`${accountPath}/appearance/inventory`))
    .expect(200);
  expect(
    ownedAppearanceResponseSchema
      .parse(inventory.body)
      .data.items.map(({ id }) => id),
  ).toEqual([design.id]);
  const empty = await b
    .authorize(fixture.http.get(`${accountPath}/appearance/inventory`))
    .expect(200);
  expect(ownedAppearanceResponseSchema.parse(empty.body).data.items).toEqual(
    [],
  );

  const url = `${accountPath}/appearance/inventory/${design.id}/rendition?version=${String(design.version)}`;
  await b.authorize(fixture.http.get(url)).expect(404);
  await fixture.http.get(url).expect(401);
  const thumb = await a
    .authorize(fixture.http.get(url))
    .expect(200)
    .expect("Cache-Control", "private, no-store");
  expect(await sharp(imageBytes(thumb.body)).metadata()).toMatchObject({
    width: design.thumbnail.width,
    height: design.thumbnail.height,
    hasAlpha: true,
  });
  const display = await a
    .authorize(fixture.http.get(url + "&purpose=display"))
    .expect(200);
  expect((await sharp(imageBytes(display.body)).metadata()).width).toBe(104);

  const selected = await choose(a, design.kind, design.id, 0).expect(200);
  expect(
    appearanceSelectionResponseSchema.parse(selected.body).data.version,
  ).toBe(1);
  await choose(a, design.kind, null, 0).expect(409);
  await choose(b, design.kind, design.id, 0).expect(409);
  const mutations = await Promise.allSettled([
    choose(a, design.kind, design.id, 1).expect((response) => {
      expect([200, 409]).toContain(response.status);
    }),
    admin
      .write(
        fixture.http.patch(`${api}/admin/gifts/grants/${grant.id}/revocation`),
      )
      .send({})
      .expect(200),
  ]);
  expect(mutations.map(({ status }) => status)).toEqual([
    "fulfilled",
    "fulfilled",
  ]);
  await a.authorize(fixture.http.get(url)).expect(404);

  const upload = async (background: string) =>
    (
      await media.upload({
        actorUserId: readerA.id,
        mediaClass: "user_avatar",
        attemptId: randomUUID(),
        source: await sharp({
          create: { width: 192, height: 192, channels: 3, background },
        })
          .png()
          .toBuffer(),
        declaredType: "image/png",
        sourceName: "avatar.png",
      })
    ).asset;
  const first = await upload("navy");
  const replacement = await upload("teal");
  const set = (assetId: string, expectedVersion: number) =>
    a
      .write(fixture.http.put(`${accountPath}/avatar`))
      .send({ assetId, expectedVersion });
  await a
    .authorize(fixture.http.put(`${accountPath}/avatar`))
    .send({ assetId: first.id, expectedVersion: 0 })
    .expect(403);
  await set(first.id, 0).expect(200);
  const saved = await set(replacement.id, 1).expect(200);
  expect(accountAvatarResponseSchema.parse(saved.body).data).toEqual({
    assetId: replacement.id,
    version: 2,
  });
  await set(first.id, 1).expect(409);
  const fresh = await fixture.session(readerA.email);
  const state = await fresh
    .authorize(fixture.http.get(`${accountPath}/appearance`))
    .expect(200);
  expect(accountAppearanceResponseSchema.parse(state.body).data).toMatchObject({
    avatar: { assetId: replacement.id, version: 2 },
    avatarRendition: {
      version: 2,
      width: 48,
      height: 48,
      purpose: "thumbnail",
    },
    selections: { avatarFrame: { designId: null, version: 1 } },
  });
  await fresh
    .authorize(fixture.http.get(`${accountPath}/avatar/rendition?version=1`))
    .expect(409);
  await fresh
    .authorize(fixture.http.get(`${accountPath}/avatar/rendition?version=2`))
    .expect(200);
  await b
    .authorize(fixture.http.get(`${accountPath}/avatar/rendition?version=2`))
    .expect(404);
  await fixture.http.get(`${api}/media/assets/${replacement.id}`).expect(401);
});

it("serves the recorded gift thumbnail after revocation without granting new artwork access", async () => {
  const { owner, grants, items } = await createStarter();
  const frame = items.find(({ kind }) => kind === "avatar_frame");
  if (!frame) throw new Error("Missing starter frame.");
  const reader = await fixture.createAccount();
  const stranger = await fixture.createAccount();
  const recipient = await fixture.session(reader.email);
  const other = await fixture.session(stranger.email);
  const grant = await grants.issue(owner.id, {
    giftId: frame.id,
    userId: reader.id,
  });

  const readNotice = async () => {
    const list = await recipient
      .authorize(fixture.http.get(`${accountPath}/notifications`))
      .expect(200);
    const notice = notificationListResponseSchema
      .parse(list.body)
      .data.items.find((item) => item.source === "gift_grant");
    if (!notice) throw new Error("Expected a gift grant notice.");
    return notice;
  };
  const before = await readNotice();
  expect(before.gift.available).toBe(true);
  if (!before.gift.thumbnail)
    throw new Error("Expected an authorized thumbnail.");
  const thumbnailPath = api + before.gift.thumbnail;
  const image = await recipient
    .authorize(fixture.http.get(thumbnailPath))
    .expect(200)
    .expect("Cache-Control", "private, no-store")
    .expect("X-Content-Type-Options", "nosniff");
  expect(await sharp(imageBytes(image.body)).metadata()).toMatchObject({
    width: 48,
    height: 48,
  });
  await fixture.http.get(thumbnailPath).expect(401);
  await other.authorize(fixture.http.get(thumbnailPath)).expect(404);

  await grants.revoke(owner.id, { grantId: grant.id });
  const after = await readNotice();
  expect(after.destination).toBe("/settings?section=avatar-frame");
  expect(after.gift).toEqual({ ...before.gift, available: false });
  const historical = await recipient
    .authorize(fixture.http.get(thumbnailPath))
    .expect(200);
  expect(imageBytes(historical.body)).toEqual(imageBytes(image.body));
  await recipient
    .write(fixture.http.put(`${accountPath}/appearance/avatar_frame`))
    .send({ designId: frame.id, expectedVersion: 0 })
    .expect(409);
});

it.each([
  { kind: "avatar_frame", section: "avatar-frame" },
  { kind: "comment_decoration", section: "comment-decoration" },
] as const)(
  "keeps both $kind notices in sync with the recipient's grant after regrant",
  async ({ kind, section }) => {
    const { session: admin, items } = await createStarter();
    const [design, alternate] = items.filter((item) => item.kind === kind);
    if (!design || !alternate) throw new Error("Expected two starter designs.");
    const reader = await fixture.createAccount();
    const other = await fixture.createAccount();
    const recipient = await fixture.session(reader.email);
    const otherSession = await fixture.session(other.email);
    const listPath = `${accountPath}/notifications`;
    const instance = `${api}/admin/gifts/grants`;

    const grant = async (giftId: string, userId: string, title: string) => {
      const response = await admin
        .write(fixture.http.post(instance))
        .send({
          giftId,
          userId,
          grantId: randomUUID(),
          notificationTitle: title,
        })
        .expect(200);
      return giftGrantResponseSchema.parse(response.body).data;
    };
    const revoke = (id: string) =>
      admin
        .write(fixture.http.patch(`${instance}/${id}/revocation`))
        .send({})
        .expect(200);
    const notices = async (session: Session) => {
      const response = await session
        .authorize(fixture.http.get(listPath))
        .expect(200);
      return notificationListResponseSchema
        .parse(response.body)
        .data.items.flatMap((item) =>
          item.source === "gift_grant" ? [item] : [],
        );
    };
    const readInventory = async (session: Session) => {
      const response = await session
        .authorize(fixture.http.get(`${accountPath}/appearance/inventory`))
        .expect(200);
      return ownedAppearanceResponseSchema
        .parse(response.body)
        .data.items.map(({ id, availability }) => ({ id, availability }));
    };

    const firstGrant = await grant(design.id, reader.id, "Original gift");
    await grant(design.id, other.id, "Independent shared design");
    await grant(alternate.id, other.id, "Independent additional design");
    const [first] = await notices(recipient);
    if (!first?.gift.thumbnail)
      throw new Error("Expected the first thumbnail.");
    expect(first).toMatchObject({
      title: "Original gift",
      readAt: null,
      destination: `/settings?section=${section}`,
      gift: { kind, available: true },
    });
    const thumbnail = (path: string) =>
      recipient.authorize(fixture.http.get(api + path));
    const originalImage = await thumbnail(first.gift.thumbnail).expect(200);
    await recipient
      .write(fixture.http.put(`${listPath}/${first.id}/read`))
      .expect(200);
    const [original] = await notices(recipient);
    if (!original?.readAt)
      throw new Error("Expected the historical read timestamp.");
    expect(original).toEqual({ ...first, readAt: original.readAt });

    await revoke(firstGrant.id);
    const unavailable = {
      ...original,
      gift: { ...original.gift, available: false },
    };
    expect(await notices(recipient)).toEqual([unavailable]);
    expect(await readInventory(recipient)).toEqual([]);

    const nextGrant = await grant(design.id, reader.id, "Gift granted again");
    expect(await readInventory(recipient)).toEqual([
      { id: design.id, availability: "available" },
    ]);
    const current = await notices(recipient);
    expect(current).toHaveLength(2);
    expect(current.find(({ id }) => id === original.id)).toEqual(original);
    const latest = current.find(({ id }) => id !== original.id);
    if (!latest?.gift.thumbnail) throw new Error("Expected the new thumbnail.");
    expect(latest).toMatchObject({
      title: "Gift granted again",
      readAt: null,
      destination: first.destination,
      gift: { kind, available: true },
    });

    await revoke(nextGrant.id);
    expect(await readInventory(recipient)).toEqual([]);
    expect(await notices(recipient)).toEqual(
      expect.arrayContaining([
        unavailable,
        { ...latest, gift: { ...latest.gift, available: false } },
      ]),
    );
    for (const path of [first.gift.thumbnail, latest.gift.thumbnail]) {
      const history = await thumbnail(path).expect(200);
      expect(imageBytes(history.body)).toEqual(imageBytes(originalImage.body));
      await otherSession.authorize(fixture.http.get(api + path)).expect(404);
    }
    expect(await readInventory(otherSession)).toEqual(
      expect.arrayContaining([
        { id: design.id, availability: "available" },
        { id: alternate.id, availability: "available" },
      ]),
    );
    expect(
      (await notices(otherSession)).map(({ title, gift }) => ({
        title,
        available: gift.available,
      })),
    ).toEqual(
      expect.arrayContaining([
        { title: "Independent shared design", available: true },
        { title: "Independent additional design", available: true },
      ]),
    );
  },
);

it("binds work and chapter artwork to live visibility, reader eligibility and the selected version", async () => {
  const { owner, session: admin, items, grants } = await createStarter();
  const decoration = items.find(({ kind }) => kind === "comment_decoration");
  if (!decoration) throw new Error("Expected a starter comment design.");
  const reader = await fixture.createAccount();
  const other = await fixture.createAccount();
  const pending = await fixture.createAccount({
    status: "PENDING_VERIFICATION",
    emailVerifiedAt: null,
  });
  const a = await fixture.session(reader.email);
  const b = await fixture.session(other.email);
  expect((await fixture.login(pending.email)).status).toBeGreaterThanOrEqual(
    400,
  );
  await grants.issue(owner.id, { giftId: decoration.id, userId: reader.id });
  await choose(a, decoration.kind, decoration.id, 0).expect(200);
  const { work, chapter } = await prepareTextDiscussion(fixture.database);
  await admin
    .write(
      fixture.http.put(
        `${api}/content/admin/works/${work.id}/chapters/${chapter.id}/publication`,
      ),
    )
    .send({ expectedVersion: 0, targetState: "published" })
    .expect(200);
  const workPath = `/works/${work.slug}/comments`;
  const chapterPath = `/works/${work.slug}/chapters/${chapter.id}/comments`;
  for (const path of [workPath, chapterPath]) {
    await a
      .write(fixture.http.post(`${api}/community${path}`))
      .send({ commandId: randomUUID(), text: "Appearance on discussion" })
      .expect(201);
  }
  const publicWork = await fixture.http
    .get(`${api}/community${workPath}`)
    .expect(200);
  const viewerChapter = await b
    .authorize(fixture.http.get(`${api}/community/me${chapterPath}`))
    .expect(200);
  const workComment = discussionResponseSchema.parse(publicWork.body).data
    .items[0];
  const chapterComment = viewerDiscussionResponseSchema.parse(
    viewerChapter.body,
  ).data.items[0];
  if (!workComment?.decoration || !chapterComment?.decoration)
    throw new Error("Expected both appearance descriptors.");
  expect(chapterComment.isOwn).toBe(false);
  const workImage = workComment.decoration;
  const chapterImage = chapterComment.decoration;
  const parallel = await Promise.all([
    readCommentImage(workImage).expect(200),
    readCommentImage(chapterImage, b).expect(200),
  ]);
  expect(imageBytes(parallel[0].body)).toEqual(imageBytes(parallel[1].body));
  await readCommentImage(workImage)
    .expect(200)
    .expect("Cache-Control", "private, no-store");
  await readCommentImage(chapterImage).expect(401);
  await readCommentImage(chapterImage, b).expect(200);
  await fixture.database.user.update({
    where: { id: other.id },
    data: { status: "SUSPENDED" },
  });
  await readCommentImage(chapterImage, b).expect(401);
  await b.authorize(fixture.http.get(`${accountPath}/appearance`)).expect(401);
  await admin
    .write(
      fixture.http.put(
        `${api}/community/admin/comments/${workComment.id}/visibility`,
      ),
    )
    .send({ commandId: randomUUID(), expectedVersion: 1, visibility: "hidden" })
    .expect(200);
  await readCommentImage(workImage).expect(404);
  await choose(a, decoration.kind, null, 1).expect(200);
  await readCommentImage(chapterImage, a).expect(404);
  await choose(a, decoration.kind, decoration.id, 2).expect(200);
  const updated = await a
    .authorize(fixture.http.get(`${api}/community/me${chapterPath}`))
    .expect(200);
  const currentImage = viewerDiscussionResponseSchema.parse(updated.body).data
    .items[0]?.decoration;
  if (!currentImage) throw new Error("Expected new chapter appearance.");
  expect(currentImage.revision).not.toBe(chapterImage.revision);
  await readCommentImage(currentImage, a).expect(200);
  await admin
    .write(
      fixture.http.put(`${api}/content/admin/works/${work.id}/publication`),
    )
    .send({ expectedVersion: 1, targetState: "draft" })
    .expect(200);
  await readCommentImage(currentImage, a).expect(404);
});

it("coalesces concurrent authorized requests for cold renditions and checks access on repeat requests", async () => {
  const { owner, session, items, storage } = await createStarter();
  const profile = { density: "2", layout: "compact", purpose: "thumbnail" };
  const encoded: number[] = [];
  const masters: number[] = [];
  const samples: number[] = [];
  const browserEntries: { kind: string; master: string; rendition: string }[] =
    [];
  const existing = (await readdir(fixture.root)).filter((name) =>
    name.startsWith("appearance-"),
  ).length;
  for (const design of items) {
    const path = `${accountPath}/appearance/inventory/${design.id}/rendition`;
    const read = () =>
      session
        .authorize(fixture.http.get(path))
        .query({ ...profile, version: design.version })
        .expect(200);
    const started = performance.now();
    const [first, twin] = await Promise.all([read(), read()]);
    samples.push(performance.now() - started);
    const output = imageBytes(first.body);
    expect(output).toEqual(imageBytes(twin.body));
    const source = await fixture.database.giftDesign.findUniqueOrThrow({
      where: { id: design.id },
      select: { mediaAssetId: true },
    });
    const master = await storage.read(source.mediaAssetId);
    browserEntries.push({
      kind: design.kind,
      master: `${api}/media/assets/${source.mediaAssetId}/content`,
      rendition: `${path}?version=${String(design.version)}&purpose=thumbnail&layout=${design.kind === "avatar_frame" ? "compact" : "standard"}`,
    });
    expect(output.length).toBeLessThan(master.length);
    encoded.push(output.length);
    masters.push(master.length);
    expect(imageBytes((await read()).body)).toEqual(output);
  }
  const derived = (await readdir(fixture.root)).filter((name) =>
    name.startsWith("appearance-"),
  ).length;
  expect(derived - existing).toBe(8);
  if (process.env["FURY_PHASE_TWO_BROWSER_BENCHMARK"] === "1") {
    const browser = await measureAppearanceInChrome({
      origin: `http://127.0.0.1:${String(portOf(fixture.server))}`,
      root: fixture.root,
      bearer: session.accessToken,
      entries: browserEntries,
    });
    process.stderr.write(
      `Phase 2 Chrome rendition benchmark ${JSON.stringify(browser)}\n`,
    );
  }
  await fixture.database.user.update({
    where: { id: owner.id },
    data: { status: "SUSPENDED" },
  });
  const [first] = items;
  if (!first) throw new Error("Expected a starter design.");
  await session
    .authorize(
      fixture.http.get(
        `${accountPath}/appearance/inventory/${first.id}/rendition`,
      ),
    )
    .query({ ...profile, version: first.version })
    .expect(401);
  const result = {
    profile,
    encoded,
    masters,
    samplesMs: samples.map((time) => Math.round(time * 100) / 100),
    derived: derived - existing,
  };
  process.stderr.write(
    `Phase 2 loopback rendition probe ${JSON.stringify(result)}\n`,
  );
});
