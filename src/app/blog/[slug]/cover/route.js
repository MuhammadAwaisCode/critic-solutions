import sharp from 'sharp';
import { published, slugPattern } from '@/lib/blog';
import { slots } from '../../format';

export async function GET(request, { params }) {
  const { slug } = await params;
  const args = new URL(request.url).searchParams;
  const slot = args.get('slot');
  const width = Number(args.get('w'));
  if (slug.length > 100 || !slugPattern.test(slug) || (slot && !slots.includes(slot)))
    return new Response(null, { status: 404 });
  const { data, error } = await published(slot ? 'image:pictures->>' + slot : 'cover,cover_type')
    .eq('slug', slug).maybeSingle();
  if (error) return new Response(null, { status: 503 });
  const raw = slot ? data?.image : data?.cover;
  if (!raw) return new Response(null, { status: 404 });
  let bytes = Buffer.from(raw, 'base64');
  let type = slot ? 'image/webp' : data.cover_type;
  const social = !slot && args.get('social') === '1';
  if (social || [480,800,1200].includes(width)) {
    const img = sharp(bytes, { limitInputPixels:20000000 });
    bytes = social ? await img.resize(1200,630).jpeg().toBuffer()
      : await img.resize({width, withoutEnlargement:true}).webp().toBuffer();
    type = social ? 'image/jpeg' : 'image/webp';
  }
  return new Response(bytes, { headers: {
    'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store'
  } });
}
