import { cache } from 'react';
import { supabaseServer } from './supabase';

export const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const fields = 'slug,title,summary,category,language,featured,cover_type,published_at,updated_at';

export function published(columns = fields) {
  return supabaseServer.from('blog_posts').select(columns)
    .lte('published_at', new Date().toISOString());
}

export const article = cache(async slug => {
  if (slug.length > 100 || !slugPattern.test(slug)) return null;
  const { data, error } = await published(fields + ',body,editorial').eq('slug', slug).maybeSingle();
  if (error) throw new Error('Blog unavailable');
  return data;
});
