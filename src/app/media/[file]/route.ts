import { readMedia } from "@/server/media";

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const media = await readMedia((await params).file);
  if (!media) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(media.bytes), {
    headers: { "Content-Type": media.mime, "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
