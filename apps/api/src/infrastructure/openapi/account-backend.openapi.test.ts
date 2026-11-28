import { expect, it } from "vitest";

import { buildOpenApiDocument } from "./openapi.js";

it("documents exact Phase 2 transport authority, response media and read cutoff", () => {
  const paths = buildOpenApiDocument().paths ?? {};
  const account = "/users/me";
  const owned =
    paths[`${account}/appearance/inventory/{designId}/rendition`]?.get;
  const avatar = paths[`${account}/avatar`]?.put;
  const selection = paths[`${account}/appearance/{kind}`]?.put;
  const all = paths[`${account}/notifications/read-all`]?.put;
  const one = paths[`${account}/notifications/{id}/read`]?.put;
  const csrf = [{ BearerAuth: [], CsrfCookie: [], CsrfHeader: [] }];
  expect(avatar?.security).toEqual(csrf);
  expect(selection?.security).toEqual(csrf);
  expect(one?.security).toEqual(csrf);
  expect(one?.requestBody).toBeUndefined();
  expect(all?.security).toEqual(csrf);
  expect(all?.requestBody).toMatchObject({
    required: true,
    content: { "application/json": { schema: { required: ["cutoff"] } } },
  });
  expect(owned?.security).toEqual([{ BearerAuth: [] }]);
  expect(owned?.responses?.["200"]).toMatchObject({
    headers: { "Cache-Control": { schema: { const: "private, no-store" } } },
    content: {
      "image/png": { schema: { type: "string", format: "binary" } },
      "image/webp": { schema: { type: "string", format: "binary" } },
    },
  });
  expect(paths[`${account}/notifications`]?.get?.security).toEqual([
    { BearerAuth: [] },
  ]);
  expect(paths[`${account}/notifications/unread-count`]?.get?.security).toEqual(
    [{ BearerAuth: [] }],
  );
  const historicalThumbnail =
    paths[`${account}/notifications/{id}/gift-thumbnail`]?.get;
  expect(historicalThumbnail?.security).toEqual([{ BearerAuth: [] }]);
  expect(historicalThumbnail?.responses?.["200"]).toMatchObject({
    headers: { "Cache-Control": { schema: { const: "private, no-store" } } },
    content: {
      "image/png": { schema: { type: "string", format: "binary" } },
      "image/webp": { schema: { type: "string", format: "binary" } },
    },
  });
  const work =
    paths[
      "/community/works/{workSlug}/comments/{commentId}/appearance/{kindSlot}"
    ]?.get;
  const chapter =
    paths[
      "/community/me/works/{workSlug}/chapters/{chapterId}/comments/{commentId}/appearance/{kindSlot}"
    ]?.get;
  expect(work?.security).toEqual([]);
  expect(chapter?.security).toEqual([{ BearerAuth: [] }]);
  expect(work?.parameters).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        name: "revision",
        in: "query",
        required: true,
      }),
    ]),
  );
});
