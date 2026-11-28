import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { CommentArtwork } from "@fury/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";

import { rotateAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import {
  personalTestClient,
  testTime,
} from "@/features/auth/hooks/personal-scope.test-helper";
import { communityApi } from "@/features/community/api/community.api";
import { mediaApi } from "@/features/media/api/media.api";
import { composeIdentity } from "@/features/media/model/compose-identity";

import { CommunityDiscussion } from "./CommunityDiscussion";

vi.mock("next/navigation", () => ({
  usePathname: () => "/story/mountain-road",
}));
vi.mock("@/features/media/model/compose-identity", () => ({
  composeIdentity: vi.fn(),
}));

const workId = "48a38332-6e32-49c4-b762-439691ae84f1";
const chapterId = "48a38332-6e32-49c4-b762-439691ae84f2";
const commentId = "48a38332-6e32-49c4-b762-439691ae84f3";
const pagination = {
  page: 1,
  limit: 25 as const,
  total: 1,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("public and protected discussion identity artwork", () => {
  it.each(["work", "chapter"] as const)(
    "renders the author photo and frame in the existing %s identity slot and recovers on image failure",
    async (kind) => {
      rotateAuthGeneration();
      const { wrapper } = personalTestClient("reader-a");
      const path =
        kind === "work"
          ? "/community/works/mountain-road/comments/"
          : `/community/me/works/mountain-road/chapters/${chapterId}/comments/`;
      const rendition = (slot: string): CommentArtwork => ({
        width: 112,
        height: 112,
        purpose: "display",
        path: path + commentId + "/appearance/" + slot,
        revision: "a".repeat(64),
      });
      const target =
        kind === "work"
          ? { kind, workId, workSlug: "mountain-road" }
          : { kind, workId, workSlug: "mountain-road", chapterId };
      const comment = {
        id: commentId,
        body: "تستحق هذه الشخصيات العودة إلى الفصل وقراءته مرة أخرى.",
        authorName: "ريم القارئة",
        createdAt: testTime,
        likeCount: 0,
        avatar: rendition("user_avatar"),
        frame: rendition("avatar_frame"),
        decoration: null,
      };
      vi.spyOn(communityApi, "listDiscussion").mockResolvedValue({
        target,
        items: [comment],
        pagination,
      });
      vi.spyOn(communityApi, "listViewerDiscussion").mockResolvedValue({
        target,
        items: [
          {
            ...comment,
            version: 1,
            isOwn: false,
            liked: false,
            likeVersion: 0,
            hasActiveReport: false,
          },
        ],
        pagination,
      });
      const read = vi
        .spyOn(mediaApi, "readAppearance")
        .mockResolvedValue(new Blob(["image"], { type: "image/png" }));
      vi.mocked(composeIdentity).mockResolvedValue(
        new Blob(["composed"], { type: "image/png" }),
      );
      const urls = ["blob:avatar", "blob:frame", "blob:composed"];
      URL.createObjectURL = vi.fn(() => urls.shift() ?? "blob:composed");
      URL.revokeObjectURL = vi.fn();
      const { container } = render(
        <CommunityDiscussion target={target} text={kind === "chapter"} />,
        { wrapper },
      );

      expect(await screen.findByText(comment.body)).toBeVisible();
      expect(
        await screen.findByRole("button", { name: /إعجاب/ }),
      ).toBeEnabled();
      const image = await screen.findByAltText("");
      expect(image).toHaveAttribute("src", "blob:composed");
      expect(read).toHaveBeenCalledWith(
        expect.stringContaining("/appearance/user_avatar"),
        kind === "chapter",
        expect.any(AbortSignal),
      );
      expect(read).toHaveBeenCalledWith(
        expect.stringContaining("/appearance/avatar_frame"),
        kind === "chapter",
        expect.any(AbortSignal),
      );

      fireEvent.error(image);
      expect(container.querySelector('img[src="blob:composed"]')).toBeNull();
      expect(screen.getByText("ر")).toBeVisible();
      expect(screen.getByRole("button", { name: /إعجاب/ })).toBeEnabled();
    },
  );
  it("paints one author's perimeter and preserves the other author's frame and actions when decoration is unavailable", async () => {
    rotateAuthGeneration();
    const { wrapper } = personalTestClient("reader-a");
    const target = { kind: "work", workId, workSlug: "mountain-road" } as const;
    const rendition = (id: string, slot: string): CommentArtwork => ({
      width: 320,
      height: 180,
      purpose: "display",
      path: `/community/works/mountain-road/comments/${id}/appearance/${slot}`,
      revision: "b".repeat(64),
    });
    const otherId = "48a38332-6e32-49c4-b762-439691ae84f4";
    const comments = [
      {
        id: commentId,
        body: "خاتمة جميلة",
        authorName: "ليلى",
        createdAt: testTime,
        likeCount: 0,
        decoration: rendition(commentId, "comment_decoration"),
        frame: null,
        avatar: null,
      },
      {
        id: otherId,
        body: "أريد العودة إلى هذا الفصل لأن تفاصيل الحوار تستحق قراءة ثانية. أعجبتني طريقة وصف المكان قبل المشهد الأخير.",
        authorName: "مريم",
        createdAt: testTime,
        likeCount: 0,
        decoration: rendition(otherId, "comment_decoration"),
        frame: rendition(otherId, "avatar_frame"),
        avatar: null,
      },
    ];
    const page = {
      target,
      pagination: { ...pagination, total: 2 },
      items: comments,
    };
    vi.spyOn(communityApi, "listDiscussion").mockResolvedValue(page);
    vi.spyOn(communityApi, "listViewerDiscussion").mockResolvedValue({
      ...page,
      items: comments.map((comment) => ({
        ...comment,
        version: 1,
        isOwn: false,
        liked: false,
        likeVersion: 0,
        hasActiveReport: false,
      })),
    });
    const frames = new Blob(["frame"], { type: "image/png" });
    const decoration = new Blob(["decoration"], { type: "image/png" });
    const composite = new Blob(["composed"], { type: "image/png" });
    const read = vi
      .spyOn(mediaApi, "readAppearance")
      .mockImplementation((path) =>
        path.includes(otherId) && path.includes("comment_decoration")
          ? Promise.reject(new Error("Unavailable decoration"))
          : Promise.resolve(
              path.includes("avatar_frame") ? frames : decoration,
            ),
      );
    vi.mocked(composeIdentity).mockResolvedValue(composite);
    const paths = new Map([
      [frames, "blob:frame"],
      [decoration, "blob:decoration"],
      [composite, "blob:composed"],
    ]);
    URL.createObjectURL = vi.fn(
      (blob: Blob) => paths.get(blob) ?? "blob:unknown",
    );
    URL.revokeObjectURL = vi.fn();

    render(<CommunityDiscussion target={target} />, { wrapper });
    const short = (await screen.findByText("خاتمة جميلة")).closest("article");
    const long = (await screen.findByText(/أريد العودة إلى هذا الفصل/)).closest(
      "article",
    );
    if (!short || !long) throw new Error("Expected both comment cards");
    await waitFor(() => {
      expect(short.style.borderImageSource).toContain("blob:decoration");
    });
    expect(short.style.borderImageSlice).not.toContain("fill");
    expect(await within(long).findByAltText("")).toHaveAttribute(
      "src",
      "blob:composed",
    );
    expect(long.style.borderImageSource).toBe("");
    expect(
      await within(short).findByRole("button", { name: /إعجاب/ }),
    ).toBeEnabled();
    expect(
      await within(long).findByRole("button", { name: /إعجاب/ }),
    ).toBeEnabled();
    expect(read).toHaveBeenCalledWith(
      expect.stringContaining(`${otherId}/appearance/comment_decoration`),
      false,
      expect.any(AbortSignal),
    );
  });
});
