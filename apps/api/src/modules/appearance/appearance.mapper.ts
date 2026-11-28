import type { OwnedAppearanceDesign } from "@fury/contracts";

import { appearanceGeometry } from "../../infrastructure/media/rendition-size.js";
import type { InventoryDesignRecord } from "./appearance.queries.js";
import { findAvailableDesignArtwork } from "./appearance.rules.js";

export const mapOwnedAppearanceDesign = (
  design: InventoryDesignRecord,
): OwnedAppearanceDesign => {
  const {
    id,
    type: kind,
    name: label,
    description,
    tone,
    accentColor,
    version,
  } = design;
  const metadata = { id, kind, label, description, tone, accentColor, version };
  const source = findAvailableDesignArtwork(kind, design);
  if (source === null)
    return { ...metadata, availability: "unavailable", thumbnail: null };

  const geometry = appearanceGeometry(
    kind,
    "thumbnail",
    { density: "1", layout: "standard" },
    source,
  );
  return {
    ...metadata,
    availability: "available",
    thumbnail: {
      designId: id,
      ...geometry,
      purpose: "thumbnail",
      version,
    },
  };
};
