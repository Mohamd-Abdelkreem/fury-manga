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
    const resolution = 208;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = resolution;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const inset = overlay ? 18 : 0;
    const side = resolution - inset * 2;
    if (face) {
      ctx.save();
      if (shape === "circle" || overlay)
        ctx.arc(104, 104, side / 2, 0, Math.PI * 2);
      else ctx.roundRect(inset, inset, side, side, 46);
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
      ctx.fillStyle = "white";
      ctx.font = "800 72px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(initials, 104, 104);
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
