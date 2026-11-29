import { publicArtworkUrl } from "../api/public-artwork-request";

export function EarlyPublicArtwork({
  slug,
  kind,
}: Readonly<{ slug: string; kind: "background" | "cover" }>) {
  const url = new URL(publicArtworkUrl(slug, kind));
  if (
    (url.protocol !== "https:" && url.protocol !== "http:") ||
    url.username !== "" ||
    url.password !== ""
  )
    return null;
  const serializedUrl = JSON.stringify(url.href).replaceAll("<", "\\u003c");
  // Start the same credential-free GET during parsing. The image query owns
  // validation and consumes this response once, including HTTP failures.
  const script = `(()=>{const url=${serializedUrl};
    const request={url,expiresAt:Date.now()+15000,response:fetch(url,{
      credentials:"omit",cache:"no-store",redirect:"error",priority:"high"
    }).catch(()=>null)};
    window.__furyEarlyArtwork=request;
    setTimeout(()=>{if(window.__furyEarlyArtwork===request)delete window.__furyEarlyArtwork},15000);
  })();`;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
