'use server';

import sharp from 'sharp';
import { slots, portraits, safeLink } from '../../blog/format';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import { supabaseServer } from '@/lib/supabase';
import { slugPattern } from '@/lib/blog';

export async function authorized() {
  const secret = process.env.ADMIN_SECRET_PASSWORD;
  const token = (await cookies()).get('admin_token')?.value;
  if (!secret || !token) return false;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret),
      { algorithms: ['HS256'], requiredClaims: ['exp'] });
    return payload.role === 'admin';
  } catch {
    return false;
  }
}

export async function save(form) {
  if (!await authorized()) return { error: 'Sign in again at /admin.' };
  const id = form.get('id');
  const intent = form.get('intent');
  const table = () => supabaseServer.from('blog_posts');
  const match = query => query.eq('id', id).eq('updated_at', form.get('version'));
  const conflict = { error: 'Save failed. Check the database or reload to see newer changes.' };
  if (intent === 'delete') {
    if (!id) return conflict;
    const { data } = await match(table().delete()).select('id').single();
    return data || conflict;
  }
  if (!['draft','publish'].includes(intent)) return conflict;
  const post = {};
  for (const [name, limit] of Object.entries({ title:150, slug:100, category:60, language:2, summary:320, body:60000 })) {
    const value = form.get(name);
    if (typeof value !== 'string' || !value.trim() || value.length > limit)
      return { error: 'Check the ' + name + ' field.' };
    post[name] = value.trim().replaceAll('\r\n','\n');
  }
  if (!slugPattern.test(post.slug)) return { error: 'Use lowercase letters, numbers and single hyphens in the slug.' };
  post.featured = form.has('featured');
  post.updated_at = new Date().toISOString();
  post.published_at = null;
  if (intent === 'publish') {
    const previous = id && await match(table().select('published_at')).single();
    post.published_at = previous?.data?.published_at || post.updated_at;
  }
  const old = id ? (await match(table().select('editorial,pictures,cover_type')).single()).data : {};
  if (!old) return conflict;
  const editorial = { format: 2, images: {} };
  for (const [key, max] of Object.entries({ author:90, role:100, profile:300, portrait:50,
    seo:120, coverAlt:240, tags:400 })) {
    const value = form.get(key);
    if (typeof value !== 'string' || value.length > max) return { error: 'Check ' + key };
    editorial[key] = value.trim();
  }
  if (editorial.profile && !safeLink(editorial.profile).startsWith('https://'))
    return { error: 'Use an HTTPS author profile URL.' };
  if (editorial.portrait && !portraits.includes(editorial.portrait)) return conflict;
  editorial.tags = [...new Set(editorial.tags.split(',').map(t => t.trim()).filter(Boolean))];
  if (editorial.tags.length > 15 || editorial.tags.some(t => t.length > 60))
    return { error: 'Use up to 15 tags of 60 characters each.' };
  const pictures = { ...old.pictures };
  let changed = false;
  for (const key of ['image', ...slots]) {
    const cover = key === 'image';
    const file = form.get(key);
    if (file?.size) {
      if (file.size > 650000) return { error: 'Use images up to 650 KB each.' };
      try {
        const bytes = Buffer.from(await file.arrayBuffer());
        const magic = bytes.toString('hex',0,4);
        if (!/^(ffd8ff|89504e47|52494646)/.test(magic)) throw Error();
        const source = sharp(bytes, { limitInputPixels: 20000000, failOn: 'warning' });
        if (!['jpeg','webp','png'].includes((await source.metadata()).format)) throw Error();
        const { data, info } = await source.rotate().resize({ width: cover ? 1600 : 1200,
          height: 1800, fit:'inside', withoutEnlargement:true }).webp({quality:84}).toBuffer({resolveWithObject:true});
        if (data.length > 650000) return { error:'Reduce image dimensions and try again.' };
        if (cover) {
          post.cover = data.toString('base64');
          post.cover_type = 'image/webp';
          editorial.size = [info.width, info.height];
        } else {
          pictures[key] = data.toString('base64');
          editorial.images[key] = { size: [info.width, info.height] };
          changed = true;
        }
      } catch { return { error: 'Use a valid JPEG, PNG or WebP up to 20 megapixels.' }; }
    } else if (form.has('remove-' + key)) {
      if (cover) post.cover = post.cover_type = null;
      else { delete pictures[key]; changed = true; }
    } else if (cover) editorial.size = old.editorial?.size;
    else if (pictures[key]) editorial.images[key] = old.editorial.images[key];

    if (cover) {
      if ((post.cover_type === undefined ? old.cover_type : post.cover_type) && !editorial.coverAlt && intent === 'publish')
        return { error:'Add cover alt text before publishing.' };
      continue;
    }
    const token = '[[' + key + ']]';
    if (post.body.includes(token) && !post.body.split('\n').some(line => line.trimEnd() === token)) return { error: 'Place ' + token + ' on a separate line.' };
    if (post.body.includes(token) && !pictures[key]) return { error: 'Upload ' + key + ' or remove ' + token };
    if (!pictures[key]) continue;
    if (!post.body.includes(token)) return { error: 'Insert ' + token + ' or remove the image.' };
    for (const field of ['alt','caption']) {
      const value = form.get(key + field);
      if (typeof value !== 'string' || value.length > 300 || (field === 'alt' && !value.trim()))
        return { error: 'Check alt text and caption for ' + key };
      editorial.images[key][field] = value.trim();
    }
  }
  if (changed) post.pictures = pictures;
  post.editorial = editorial;
  const query = id ? match(table().update(post)) : table().insert(post);
  const { data, error } = await query.select('id').single();
  if (error?.code === '23505') return { error: 'This slug is already in use.' };
  return data || conflict;
}
