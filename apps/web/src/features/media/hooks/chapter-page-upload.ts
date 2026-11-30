import { MEDIA_SOURCE_BYTE_LIMITS, type MediaAssetDto } from "@fury/contracts";

import { mediaApi, SafeMediaError } from "../api/media.api";

export type ChapterPageFailure = Readonly<{
  status: "failed";
  code: string;
  next: "retry" | "verify" | "replace";
  attemptId: string | null;
}>;

type UploadResult =
  ChapterPageFailure | Readonly<{ status: "accepted"; assetId: string }>;

export const pausesChapterUploads = (code: string): boolean =>
  code === "RATE_LIMIT_EXCEEDED" ||
  code === "FORBIDDEN" ||
  code === "UNAUTHORIZED";

const needsReplacement = (code: string): boolean =>
  code === "MEDIA_INVALID_FILE" ||
  code === "MEDIA_UNSUPPORTED_TYPE" ||
  code === "MEDIA_LIMIT_EXCEEDED";

const errorCode = (error: unknown): string =>
  error instanceof SafeMediaError ? error.code : "MEDIA_UNAVAILABLE";

const failed = (
  code: string,
  next: ChapterPageFailure["next"],
  attemptId: string | null,
): ChapterPageFailure => ({ status: "failed", code, next, attemptId });

async function checkUploadAttempt(
  attemptId: string,
  signal: AbortSignal,
): Promise<UploadResult> {
  try {
    const attempt = await mediaApi.getAttempt(attemptId, signal);
    if (attempt.id !== attemptId || attempt.mediaClass !== "chapter_page")
      return failed("MEDIA_UNAVAILABLE", "verify", attemptId);
    if (attempt.state === "accepted" && attempt.assetId !== null)
      return { status: "accepted", assetId: attempt.assetId };
    if (attempt.state === "rejected") {
      const code = attempt.safeFailureCode ?? "UPLOAD_INCOMPLETE";
      return failed(code, needsReplacement(code) ? "replace" : "retry", null);
    }
    return failed("UPLOAD_IN_PROGRESS", "verify", attemptId);
  } catch (error) {
    const code = errorCode(error);
    return failed(code, code === "NOT_FOUND" ? "retry" : "verify", attemptId);
  }
}

type PageUpload = Readonly<{
  file: File;
  attemptId: string;
  mode: "retry" | "verify";
  signal: AbortSignal;
  upload: (
    attemptId: string,
    file: File,
    signal: AbortSignal,
  ) => Promise<MediaAssetDto>;
}>;

async function uploadChapterPageOnce({
  file,
  attemptId,
  mode,
  signal,
  upload,
}: PageUpload): Promise<UploadResult> {
  if (mode === "verify") return checkUploadAttempt(attemptId, signal);
  if (file.size === 0) return failed("MEDIA_INVALID_FILE", "replace", null);
  if (file.size > MEDIA_SOURCE_BYTE_LIMITS.chapter_page)
    return failed("MEDIA_LIMIT_EXCEEDED", "replace", null);

  try {
    const asset = await upload(attemptId, file, signal);
    if (asset.mediaClass === "chapter_page")
      return { status: "accepted", assetId: asset.id };
    return await checkUploadAttempt(attemptId, signal);
  } catch (error) {
    const code = errorCode(error);
    if (needsReplacement(code)) return failed(code, "replace", null);
    if (pausesChapterUploads(code)) return failed(code, "retry", attemptId);
    if (code === "MEDIA_PROCESSING_BUSY") return failed(code, "retry", null);
    if (signal.aborted) return failed(code, "verify", attemptId);
    return checkUploadAttempt(attemptId, signal);
  }
}

export async function uploadChapterPage(
  request: PageUpload,
): Promise<UploadResult> {
  const outcome = await uploadChapterPageOnce(request);
  if (
    request.mode === "verify" ||
    outcome.status !== "failed" ||
    (outcome.code !== "MEDIA_PROCESSING_BUSY" && outcome.code !== "NOT_FOUND")
  )
    return outcome;

  await new Promise<void>((resolve) => {
    window.setTimeout(resolve, 350);
  });
  if (request.signal.aborted) return outcome;
  return uploadChapterPageOnce({
    ...request,
    attemptId: outcome.attemptId ?? crypto.randomUUID(),
  });
}
