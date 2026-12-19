import { site } from '@/lib/site';
import { published } from '@/lib/blog';
import { Listing } from './Views';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Blog | Critic Solutions',
  alternates: { canonical: site + '/blog' },
  description: 'Articles on software development, design and digital marketing from Critic Solutions.',
  openGraph: { url: site + '/blog', title: 'Critic Solutions Blog', type: 'website' }
};

export default async function Blog() {
  const posts = [];
  for (;;) {
    const { data, error } = await published().order('featured', { ascending: false })
      .order('published_at', { ascending: false }).order('slug').range(posts.length, posts.length + 199);
    if (error) return <Listing unavailable />;
    posts.push(...data);
    if (data.length < 200) break;
  }
  return <Listing posts={posts} />;
}
