export const composeIdentity = async (
  photoUrl: string | null,
  frameUrl: string | null,
  initials: string,
  shape: "circle" | "rounded",
  signal: AbortSignal,
): Promise<Blob | null> => {
  const load = async (url: string | null) =>
    url === null
      ? null
      : createImageBitmap(await (await fetch(url, { signal })).blob());
  const [photo, frame] = await Promise.allSettled([
    load(photoUrl),
    load(frameUrl),
  ]);
  const face = photo.status === "fulfilled" ? photo.value : null;
  const overlay = frame.status === "fulfilled" ? frame.value : null;
  try {
    signal.throwIfAborted();
    if (!face && !overlay) return null;
    const resolution = Math.max(
      208,
      overlay?.width ?? 0,
      overlay?.height ?? 0,
      face?.width ?? 0,
      face?.height ?? 0,
    );
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = resolution;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    const center = resolution / 2;
    const inset = overlay ? Math.round(resolution * (18 / 208)) : 0;
    const side = resolution - inset * 2;
    if (face) {
      ctx.save();
      if (shape === "circle" || overlay)
        ctx.arc(center, center, side / 2, 0, Math.PI * 2);
      else
        ctx.roundRect(
          inset,
          inset,
          side,
          side,
          Math.round(resolution * (46 / 208)),
        );
      ctx.clip();
      const edge = Math.min(face.width, face.height);
      ctx.drawImage(
        face,
        (face.width - edge) / 2,
        (face.height - edge) / 2,
        edge,
        edge,
        inset,
        inset,
        side,
        side,
      );
      ctx.restore();
    } else {
      ctx.save();
      ctx.arc(center, center, side / 2, 0, Math.PI * 2);
      ctx.fillStyle = "#242424";
      ctx.fill();
      ctx.fillStyle = "white";
      ctx.font = `800 ${String(Math.round(resolution * (72 / 208)))}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(initials, center, center);
      ctx.restore();
    }
    if (overlay) ctx.drawImage(overlay, 0, 0, resolution, resolution);
    return await new Promise((resolve) => {
      canvas.toBlob(resolve, "image/png");
    });
  } finally {
    face?.close();
    overlay?.close();
  }
};
