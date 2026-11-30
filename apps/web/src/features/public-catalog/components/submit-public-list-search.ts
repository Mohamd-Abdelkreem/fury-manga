import type { SubmitEvent } from "react";

export function submitPublicListSearch(
  event: SubmitEvent<HTMLFormElement>,
  normalize: (search: string) => { search: string },
) {
  event.preventDefault();
  const fields = new URLSearchParams();
  for (const [name, value] of new FormData(event.currentTarget)) {
    if (typeof value === "string") fields.append(name, value);
  }

  const { search } = normalize(fields.toString());
  const nextSearch = search === "" ? "" : `?${search}`;
  const { pathname, search: currentSearch, hash } = window.location;
  if (nextSearch !== currentSearch) {
    window.history.pushState(null, "", `${pathname}${nextSearch}${hash}`);
  }
}
