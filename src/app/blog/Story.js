import Markdown from 'react-markdown';
import gfm from 'remark-gfm';
import { safeLink, portraits } from './format';
import s from './blog.module.css';

function Picture({ post, slot, preview }) {
  const e = post.editorial || {};
  const item = slot ? e.images?.[slot] : { alt:e.coverAlt, size:e.size };
  if (!item) return null;
  const path = '/blog/' + post.slug + '/cover?' + (slot ? 'slot=' + slot + '&' : '') + 'v=' + encodeURIComponent(post.updated_at);
  const src = preview ? preview[slot || 'image'] : path;
  if (!src || (!preview && !slot && !post.cover_type)) return null;
  const widths = slot ? [480,800] : [480,800,1200];
  const size = item.size?.[0] || (slot ? 1200 : 1600);
  const variants = widths.filter(w => w < size).map(w => path + '&w=' + w + ' ' + w + 'w');
  return <figure>
    <img className={s.cover} alt={item.alt || ''} src={src}
      width={item.size?.[0]} height={item.size?.[1]}
      srcSet={preview ? undefined : [...variants, path + ' ' + size + 'w'].join(', ')}
      sizes="(max-width: 867px) 90vw, 780px" loading={slot ? 'lazy' : 'eager'}
      fetchPriority={slot ? 'auto' : 'high'} decoding="async" />
    {item.caption && <figcaption>{item.caption}</figcaption>}
  </figure>;
}

export default function Story({ post, preview }) {
  const e = post.editorial || {};
  const body = post.body || '';
  const headings = [...body.matchAll(/^## +(.+)$/gm)].map(m => m[1]);
  let position = 0;
  const contents = headings.length > 1 && <div className={s.contents}>
    {headings.map((text,i) => <a key={i} href={'#section-' + i}>{text}</a>)}
  </div>;
  const blocks = body.split(/^(\[\[image[1-4]\]\]|\[\[contents\]\]) *$/gm);
  const author = e.author && <div className={s.author}>
    {portraits.includes(e.portrait) && <img src={'/' + e.portrait} width="44" height="44" alt="" />}
    <div><strong>{e.author}</strong>{e.role && <div>{e.role}</div>}</div>
  </div>;
  return <article lang={post.language} dir={post.language === 'ar' ? 'rtl' : 'ltr'}>
    <h1>{post.title}</h1>
    {author}
    {post.updated_at && <time dateTime={post.updated_at}>{new Date(post.updated_at).toLocaleDateString(
      post.language, { dateStyle:'long', timeZone:'UTC' })}</time>}
    {!e.format && <p>{post.summary}</p>}
    <Picture post={post} preview={preview} />
    {blocks.map((part,i) => {
      if (i % 2) return part === '[[contents]]' ? <div key={i}>{contents}</div>
        : <Picture key={i} post={post} preview={preview} slot={part.slice(2,-2)} />;
      const offset = position;
      position += (part.match(/^## +/gm) || []).length;
      const byLine = {};
      let n = offset;
      part.split('\n').forEach((line,j) => { if (/^## +/.test(line)) byLine[j+1] = n++; });
      return <Markdown key={i} remarkPlugins={[gfm]} skipHtml urlTransform={safeLink}
        disallowedElements={['img','input']} components={{
          h1: ({children}) => <h2>{children}</h2>,
          h2: ({node,children}) => <h2 id={'section-' + byLine[node.position.start.line]}>{children}</h2>,
          table: ({children}) => <div className={s.scroll} tabIndex={0}><table>{children}</table></div>,
          a: ({href,children}) => href ? <a href={href} target={preview && !href.startsWith("#") ? "_blank" : undefined} rel="noopener noreferrer">{children}</a> : <span>{children}</span>
        }}>{part}</Markdown>;
    })}
    {e.tags?.length > 0 && <div className={s.tags}>{e.tags.map(tag => <span key={tag}>{tag}</span>)}</div>}
    {author && <div className={s.bio}>{author}{e.profile && safeLink(e.profile) && <a href={e.profile}>{new URL(e.profile,'https://example.org').hostname}</a>}</div>}
  </article>;
}
