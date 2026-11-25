import { describe, expect, it } from "vitest";

import { resolvePostLoginPath, sanitizeReturnPath } from "./safe-return-path";

describe("safe return paths", () => {
  it.each(["/dashboard", "/settings"])("allows %s", (path) => {
    expect(sanitizeReturnPath(path)).toBe(path);
  });

  it.each([
    "https://attacker.example/dashboard",
    "//attacker.example/dashboard",
    "/auth/login",
    "/dashboard?token=secret",
    "/dashboard%00",
    "/user@example.com",
    "/dashboard\\redirect",
    "%E0%A4%A",
  ])("rejects unsafe value %s", (path) => {
    expect(sanitizeReturnPath(path)).toBeNull();
  });

  it("uses the dashboard only when resolving a missing or unsafe path", () => {
    expect(resolvePostLoginPath(null)).toBe("/dashboard");
    expect(resolvePostLoginPath("//attacker.example")).toBe("/dashboard");
  });
});

describe("reader chapter return paths", () => {
  it.each([
    "/story/example-work/chapter/03",
    "/story/example-work/chapter/3",
    "/story/another-work/chapter/12",
  ])("allows the local chapter destination %s", (path) => {
    expect(sanitizeReturnPath(path)).toBe(path);
    expect(resolvePostLoginPath(path)).toBe(path);
  });

  it.each([
    "/story/example-work",
    "/story/example-work/chapter",
    "/story/example-work/chapter/",
    "/story/example-work/chapter/03/extra",
    "/story/example-work/chapters/03",
    "/story/Example-Work/chapter/03",
    "/story/example_work/chapter/03",
    "https://attacker.example/story/example-work/chapter/03",
    "//attacker.example/story/example-work/chapter/03",
    "/story/example-work/chapter/03?token=secret",
    "/story/../attacker.example/chapter/03",
    "/story/../../etc/passwd",
  ])("rejects the mismatched destination %s", (path) => {
    expect(sanitizeReturnPath(path)).toBeNull();
    expect(resolvePostLoginPath(path)).toBe("/dashboard");
  });

  it("keeps a traversal out of the chapter destination", () => {
    expect(sanitizeReturnPath("/story/../dashboard/chapter/03")).not.toBe(
      "/story/../dashboard/chapter/03",
    );
  });
});
