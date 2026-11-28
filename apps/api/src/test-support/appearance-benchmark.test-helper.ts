import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  mkdtemp,
  readFile,
  readdir,
  rm,
  unlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { z } from "zod";
import { vi } from "vitest";

import { ImageProcessor } from "../infrastructure/media/image-processor.js";

const sampleSchema = z.object({
  bytes: z.number(),
  firstDecodeMs: z.number(),
  allDecodeMs: z.number(),
});
const comparisonSchema = z.object({
  master: sampleSchema,
  cold: sampleSchema,
  warm: sampleSchema,
});
const runCommand = promisify(execFile);
const median = (samples: number[]) =>
  samples.toSorted((left, right) => left - right)[1];

export const measureAppearanceInChrome = async (input: {
  origin: string;
  root: string;
  bearer: string;
  entries: { kind: string; master: string; rendition: string }[];
}) => {
  const session = `fury-phase-two-${randomUUID()}`;
  const directory = await mkdtemp(join(tmpdir(), "fury-phase-two-benchmark-"));
  const installedCli = process.env["FURY_PLAYWRIGHT_CLI"];
  const cli = (...args: string[]) =>
    runCommand(
      installedCli ?? "npx",
      [
        ...(installedCli === undefined
          ? ["--yes", "--package=@playwright/cli@0.1.25", "playwright-cli"]
          : []),
        "-s=" + session,
        ...args,
      ],
      { timeout: 30_000, cwd: directory },
    );
  const code = (
    await readFile(
      new URL(
        "../../../../scripts/browser/phase-two/measure-renditions.js",
        import.meta.url,
      ),
      "utf8",
    )
  )
    .trim()
    .replace(/;$/u, "");
  const script = join(directory, "measure.js");
  // Observe the production encoder while retaining its actual behavior.
  const originalResize: unknown = Object.getOwnPropertyDescriptor(
    ImageProcessor.prototype,
    "resizeAppearance",
  )?.value;
  if (typeof originalResize !== "function")
    throw new Error("Missing production appearance encoder.");
  const encode = originalResize as ImageProcessor["resizeAppearance"];
  const processing: number[] = [];
  const observer = vi
    .spyOn(ImageProcessor.prototype, "resizeAppearance")
    .mockImplementation(async function (this: ImageProcessor, source, width) {
      const started = performance.now();
      const bytes = await encode.call(this, source, width);
      processing.push(performance.now() - started);
      return bytes;
    });
  const report = [];
  try {
    await cli(
      "open",
      "--browser=chrome",
      input.origin + "/api/v1/openapi.json",
    );
    let peakRss = process.memoryUsage().rss;
    const rss = setInterval(() => {
      peakRss = Math.max(peakRss, process.memoryUsage().rss);
    }, 10);
    const initialRss = process.memoryUsage().rss;
    try {
      for (const viewport of [
        { width: 1440, height: 900 },
        { width: 390, height: 844 },
      ]) {
        for (const dpr of [1, 2]) {
          const samples: z.infer<typeof comparisonSchema>[] = [];
          const encodes: number[] = [];
          for (let round = 0; round < 3; round += 1) {
            const cached = (await readdir(input.root)).filter((name) =>
              /^appearance-[0-9a-f]{64}\.bin$/u.test(name),
            );
            await Promise.all(
              cached.map((name) => unlink(join(input.root, name))),
            );
            processing.length = 0;
            const payload = {
              origin: input.origin,
              bearer: input.bearer,
              viewport,
              dpr,
              frameBox: viewport.width > 400 ? 44.8 : 44,
              commentBox: 260,
              entries: input.entries.map((entry) => ({
                ...entry,
                rendition: entry.rendition + "&density=" + String(dpr),
              })),
            };
            await writeFile(
              script,
              code.replace(
                '"__FURY_BENCHMARK_INPUT__"',
                JSON.stringify(payload),
              ),
              { mode: 0o600 },
            );
            const execution = await cli("run-code", "--filename", script).catch(
              (error: unknown) => {
                const diagnostic = z
                  .object({ stdout: z.string() })
                  .safeParse(error);
                if (!diagnostic.success) throw error;
                const reason = diagnostic.data.stdout.match(
                  /^### Error\r?\n([^\r\n]+)/mu,
                )?.[1];
                if (!reason) throw error;
                throw new Error(reason.replaceAll(input.bearer, "[redacted]"));
              },
            );
            const { stdout } = execution;
            const result = stdout.match(/^### Result\r?\n([^\r\n]+)/mu)?.[1];
            if (!result)
              throw new Error("Chrome benchmark result was not returned.");
            const comparison = comparisonSchema.parse(JSON.parse(result));
            if (
              processing.length !== input.entries.length ||
              comparison.cold.bytes !== comparison.warm.bytes ||
              comparison.cold.bytes >= comparison.master.bytes
            )
              throw new Error(
                "Chrome benchmark did not reuse the expected derived bytes.",
              );
            samples.push(comparison);
            encodes.push(processing.reduce((sum, time) => sum + time, 0));
          }
          report.push({
            viewport,
            dpr,
            masterBytes: median(samples.map(({ master }) => master.bytes)),
            renditionBytes: median(samples.map(({ cold }) => cold.bytes)),
            masterFirstMs: median(
              samples.map(({ master }) => master.firstDecodeMs),
            ),
            coldFirstMs: median(samples.map(({ cold }) => cold.firstDecodeMs)),
            warmFirstMs: median(samples.map(({ warm }) => warm.firstDecodeMs)),
            masterAllMs: median(
              samples.map(({ master }) => master.allDecodeMs),
            ),
            coldAllMs: median(samples.map(({ cold }) => cold.allDecodeMs)),
            warmAllMs: median(samples.map(({ warm }) => warm.allDecodeMs)),
            encodeMs: median(encodes),
          });
        }
      }
    } finally {
      clearInterval(rss);
    }
    return { report, initialRss, peakRss };
  } finally {
    observer.mockRestore();
    try {
      await cli("close");
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }
};
