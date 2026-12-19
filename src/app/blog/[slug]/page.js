import { notFound } from 'next/navigation';
import { article, published } from '@/lib/blog';
import { Reader } from '../Views';

export const dynamic = 'force-dynamic';

function urls(post) {
  const url = new URL('/blog/' + post.slug, process.env.SITE_URL || 'https://criticpicksolutions.com').href;
  const image = post.cover_type ? url + '/cover?social=1&v=' + encodeURIComponent(post.updated_at) : null;
  return { url, image };
}

export async function generateMetadata({ params }) {
  const post = await article((await params).slug);
  if (!post) notFound();
  const e = post.editorial || {};
  const { url, image } = urls(post);
  const title = e.seo || post.title + ' | Critic Solutions';
  const description = post.summary;
  return {
    title, description, alternates:{canonical:url}, keywords:e.tags || [],
    authors:e.author ? [{name:e.author}] : undefined,
    openGraph: {
      type:'article', url, title, description, tags:e.tags,
      publishedTime:post.published_at, modifiedTime:post.updated_at,
      images:image ? [{url:image, width:1200, height:630, alt:e.coverAlt}] : []
    },
    twitter:{card:image ? 'summary_large_image' : 'summary', title, description, images:image ? [image] : []}
  };
}

export default async function Article({ params }) {
  const post = await article((await params).slug);
  if (!post) notFound();
  const { data } = await published().eq('category', post.category).eq('language', post.language)
    .neq('slug', post.slug).order('published_at', { ascending: false }).limit(3);
  const { url } = urls(post);
  const e = post.editorial || {};
  const publisher = { '@type':'Organization', name:'Critic Solutions' };
  const schema = {
    '@context':'https://schema.org', '@type':'BlogPosting', headline:post.title,
    mainEntityOfPage:url, description:post.summary, inLanguage:post.language,
    datePublished:post.published_at, dateModified:post.updated_at, publisher,
    image:post.cover_type ? url + '/cover' : undefined, keywords:e.tags,
    author:e.author ? { '@type':'Person', name:e.author, jobTitle:e.role || undefined,
      sameAs:e.profile ? [e.profile] : undefined } : publisher
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}} />
    <Reader post={post} related={data || []} />
  </>;
}
