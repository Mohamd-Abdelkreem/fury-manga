import type { NotificationDestination } from "./notification.types.js";

export const notificationDestination = (
  source: NotificationDestination,
): string | null => {
  if (source.type === "gift_grant") {
    const section =
      source.giftType === "avatar_frame"
        ? "avatar-frame"
        : "comment-decoration";
    return `/settings?section=${section}`;
  }
  const chapter = source.chapter;
  if (
    !chapter ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(chapter.workSlug) ||
    !/^\d+(?:\.\d+)?$/u.test(chapter.segment)
  )
    return null;
  return `/story/${chapter.workSlug}/chapter/${chapter.segment}`;
};
