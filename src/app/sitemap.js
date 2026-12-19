import { published, slugPattern } from '@/lib/blog';
import { site } from '@/lib/site';

export const dynamic = 'force-dynamic';

const paths = ['/', '/blog', '/contact', '/privacy-policy', '/terms-of-service', '/cookie-policy'];

export default async function sitemap() {
  const entries = paths.map(path => ({ url: site + path }));
  let cursor = '';
  for (;;) {
    const query = published('slug,updated_at').order('slug').limit(500);
    if (cursor) query.gt('slug', cursor);
    const { data, error } = await query;
    if (error) throw new Error('Unable to load published articles for the sitemap');
    if (!data.length) break;

    for (const { slug, updated_at } of data) {
      if (slug.length <= 100 && slugPattern.test(slug)) {
        entries.push({ url: site + '/blog/' + slug, lastModified: new Date(updated_at) });
      }
    }
    cursor = data[data.length - 1].slug;
    if (data.length < 500) break;
  }
  return entries;
}
