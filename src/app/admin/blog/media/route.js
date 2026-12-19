import { authorized } from '../actions';
import { slots } from '../../../blog/format';
import { supabaseServer } from '@/lib/supabase';

export async function GET(request) {
  if (!await authorized()) return new Response(null,{status:401});
  const params = new URL(request.url).searchParams;
  const slot = params.get('slot');
  if (slot !== 'image' && !slots.includes(slot)) return new Response(null,{status:400});
  const {data} = await supabaseServer.from('blog_posts')
    .select(slot === 'image' ? 'cover,cover_type' : 'cover:pictures->>' + slot)
    .eq('id',params.get('id')).maybeSingle();
  if (!data?.cover) return new Response(null,{status:404});
  return new Response(Buffer.from(data.cover,'base64'),{ headers:{
    'Content-Type':data.cover_type || 'image/webp', 'Cache-Control':'private, no-store',
    'X-Content-Type-Options':'nosniff'
  }});
}
