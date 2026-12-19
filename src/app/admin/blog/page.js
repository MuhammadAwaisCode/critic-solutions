import { redirect, notFound } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase';
import { fields } from '@/lib/blog';
import { authorized } from './actions';
import Editor from './Editor';
import s from '../../blog/blog.module.css';

export const metadata = { title: 'Manage blog', robots: { index: false, follow: false } };

export default async function BlogAdmin({ searchParams }) {
  if (!await authorized()) redirect('/admin');
  const { edit } = await searchParams;
  const table = () => supabaseServer.from('blog_posts');
  const { data, error } = await table().select('id,title,published_at,language,editorial').order('updated_at', { ascending: false });
  if (error) return <main className={s.shell}>Blog unavailable. Apply the blog editor migration and check the Supabase configuration and connection.</main>;
  const current = edit && data.find(p => p.id === edit);
  if (edit && !current) notFound();
  const post = current && (await table().select('id,body,editorial,' + fields).eq('id', edit).single()).data;
  if (current && !post) notFound();
  return <main className={s.shell}><Editor posts={data.map(({editorial,...entry}) => entry)} authors={data.map(p => p.editorial)
    .filter((a,i,list) => a.author && list.findIndex(b => b.author === a.author) === i)
    .map(({author,role,profile,portrait}) => ({author,role,profile,portrait}))} post={post} /></main>;
}
