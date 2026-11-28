import { PassThrough } from "node:stream";

import type { Request } from "express";
import { describe, expect, it } from "vitest";

import { parseMediaUpload } from "./media.multipart.js";

describe("parseMediaUpload", () => {
  it.each([0, 1])(
    "enforces the 24 MiB page ceiling plus %i byte",
    async (extra) => {
      const boundary = "----fury-chapter-size";
      const contentType = `multipart/form-data; boundary=${boundary}`;
      const stream = new PassThrough();
      const request = Object.assign(stream, {
        headers: { "content-type": contentType },
        get(name: string) {
          if (name.toLowerCase() === "content-type") return contentType;
          if (name.toLowerCase() === "idempotency-key")
            return "11111111-1111-4111-8111-111111111111";
          return undefined;
        },
      }) as unknown as Request;
      const parsed = parseMediaUpload(request, () =>
        Promise.resolve("reservation"),
      );

      stream.write(
        `--${boundary}\r\n` +
          'Content-Disposition: form-data; name="mediaClass"\r\n\r\n' +
          `chapter_page\r\n--${boundary}\r\n` +
          'Content-Disposition: form-data; name="file"; filename="page.png"\r\n' +
          "Content-Type: image/png\r\n\r\n",
      );
      const expectedLength = 24 * 1024 * 1024 + extra;
      stream.write(Buffer.alloc(expectedLength));
      stream.end(`\r\n--${boundary}--\r\n`);

      if (extra === 0)
        expect((await parsed).source.length).toBe(expectedLength);
      else
        await expect(parsed).rejects.toMatchObject({
          statusCode: 413,
          code: "MEDIA_LIMIT_EXCEEDED",
        });
    },
  );

  it("rejects an interrupted file without emitting an unhandled stream error", async () => {
    const boundary = "----fury-interrupted-upload";
    const stream = new PassThrough();
    const request = Object.assign(stream, {
      headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
      get(name: string) {
        return name.toLowerCase() === "content-type"
          ? `multipart/form-data; boundary=${boundary}`
          : name.toLowerCase() === "idempotency-key"
            ? "11111111-1111-4111-8111-111111111111"
            : undefined;
      },
    }) as unknown as Request;
    const parsed = parseMediaUpload(request, () =>
      Promise.resolve("reservation"),
    );

    stream.write(
      Buffer.from(
        `--${boundary}\r\n` +
          'Content-Disposition: form-data; name="mediaClass"\r\n\r\n' +
          `work_cover\r\n--${boundary}\r\n` +
          'Content-Disposition: form-data; name="file"; filename="cover.png"\r\n' +
          "Content-Type: image/png\r\n\r\npartial-image",
      ),
    );
    await new Promise<void>((resolve) => setImmediate(resolve));
    request.emit("aborted");

    await expect(parsed).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      errors: [
        expect.objectContaining({
          field: "body.file",
          message: "Upload was interrupted.",
        }),
      ],
    });
  });
});
