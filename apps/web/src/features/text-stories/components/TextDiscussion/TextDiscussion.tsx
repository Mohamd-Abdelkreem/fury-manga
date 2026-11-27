import type { DiscussionTargetInput } from "@fury/contracts";
import { CommunityDiscussion } from "@/features/community/components/CommunityDiscussion";

export function TextDiscussion({ target }: { target: DiscussionTargetInput }) {
  return <CommunityDiscussion target={target} text />;
}
