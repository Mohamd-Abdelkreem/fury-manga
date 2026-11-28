import type { GiftType } from "@fury/contracts";

export type Choice = Readonly<{ designId: string | null }>;

export class SelectionIntents {
  private readonly slots = new Map<
    GiftType,
    { active: Choice; queued: Choice | null }
  >();

  enqueue(kind: GiftType, choice: Choice): boolean {
    const slot = this.slots.get(kind);
    if (slot) {
      slot.queued = slot.active.designId === choice.designId ? null : choice;
      return false;
    }
    this.slots.set(kind, { active: choice, queued: null });
    return true;
  }

  advance(kind: GiftType): Choice | null {
    const next = this.slots.get(kind)?.queued ?? null;
    if (next) this.slots.set(kind, { active: next, queued: null });
    else this.slots.delete(kind);
    return next;
  }

  isLatest(kind: GiftType): boolean {
    return this.slots.get(kind)?.queued === null;
  }

  clear(): void {
    this.slots.clear();
  }

  get idle(): boolean {
    return this.slots.size === 0;
  }
}
