'use client';

import { useState, useRef, useEffect } from 'react';
import { LANGUAGES } from '../../context/LangContext';
import { save } from './actions';
import Story from '../../blog/Story';
import { slots, portraits } from '../../blog/format';
import s from '../../blog/blog.module.css';

const tools = [
  ['Heading','\n\n## ','Section title','\n\n'], ['Bold','**','Important text','**'],
  ['Link','[','Contact us','](/contact)'], ['Callout','\n\n> ','Quick answer','\n\n'],
  ['Contents','\n\n','[[contents]]','\n\n'],
  ['Table','\n\n','| Feature | Option A | Option B |\n| --- | --- | --- |\n| Example | First | Second |','\n\n']
];

export default function Editor({ posts, post, authors }) {
  const e = post?.editorial || {};
  const form = useRef(null);
  const blobs = useRef({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, show] = useState(null);
  const [images, setImages] = useState(() => {
    const initial = {};
    for (const key of ['image',...slots]) {
      if (key === 'image' ? post?.cover_type : e.images?.[key])
        initial[key] = '/admin/blog/media?id=' + post.id + '&slot=' + key;
    }
    return initial;
  });
  useEffect(() => () => Object.values(blobs.current).forEach(url => URL.revokeObjectURL(url)), []);
  function insert([,prefix,sample,suffix]) {
    const body = form.current.elements.body;
    const start = body.selectionStart;
    const value = body.value.slice(start, body.selectionEnd) || sample;
    body.setRangeText(prefix + value + suffix, start, body.selectionEnd, 'end');
    body.focus();
    show(null);
  }
  function thumbnail(key, file) {
    if (blobs.current[key]) URL.revokeObjectURL(blobs.current[key]);
    const url = file ? URL.createObjectURL(file) : null;
    blobs.current[key] = url;
    setImages(old => ({...old,[key]:url}));
  }
  function fill(fields) {
    for (const [key,value] of Object.entries(fields)) {
      if (['title','slug','language','category','summary','body','author','role','profile','portrait','seo','tags','coverAlt',
        ...slots.flatMap(k => [k+'alt',k+'caption'])].includes(key) && typeof value === 'string')
        form.current.elements[key].value = value;
    }
    show(null);
  }
  async function load(file) {
    if (!file || !confirm('Replace the current form with the imported article? No database changes until you save.')) return;
    try {
      if (file.size > 1600000) throw Error();
      const item = JSON.parse(await file.text());
      if (item.format !== 'critic-blog-v2' || !item.fields?.body) throw Error();
      const files = {};
      for (const key of ['image',...slots]) {
        const data = item.media?.[key];
        if (!data) continue;
        const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
        if (String.fromCharCode(...bytes.slice(8,12)) !== 'WEBP') throw Error();
        files[key] = new File([bytes],key+'.webp',{type:'image/webp'});
      }
      form.current.reset();
      fill(item.fields);
      for (const key of ['image',...slots]) {
        if (files[key]) {
          const transfer = new DataTransfer();
          transfer.items.add(files[key]);
          form.current.elements[key].files = transfer.files;
        }
        thumbnail(key, files[key]);
      }
      form.current.elements.featured.checked = !!item.featured;
      setError('');
    } catch { setError('Choose a valid Critic Blog v2 JSON file.'); }
  }
  function renderPreview() {
    const values = Object.fromEntries(new FormData(form.current));
    const media = {...images};
    for (const key of Object.keys(media)) if (values['remove-'+key] && !values[key].size) delete media[key];
    const details = { ...values, format:2, tags:values.tags.split(',').map(v=>v.trim()).filter(Boolean), images:{} };
    for (const k of slots) details.images[k] = {alt:values[k+'alt'],caption:values[k+'caption']};
    show({post:{...values,editorial:details},preview:media});
    requestAnimationFrame(() => document.getElementById('preview')?.scrollIntoView({block:'start'}));
  }
  async function submit(event) {
    event.preventDefault();
    if (busy || !event.nativeEvent.submitter) return;
    const data = new FormData(form.current,event.nativeEvent.submitter);
    if (data.get('intent') === 'delete') {
      if (!confirm('Permanently delete this article?')) return;
      for (const key of ['image',...slots]) data.delete(key);
    }
    let bytes = 0;
    for (const value of data.values()) {
      if (value instanceof File && value.size > 650000) return setError('Use images up to 650 KB each.');
      bytes += value instanceof File ? value.size : new Blob([value]).size;
    }
    if (bytes > 940000) return setError('Reduce upload size. Save the images in separate edits, keeping each save below 940 KB including text.');
    setBusy(true);
    try {
      const result = await save(data);
      if (result.error) setError(result.error);
      else return location.assign('/admin/blog');
    } catch { setError('Could not confirm the change. Check your connection and reload.'); }
    setBusy(false);
  }
  function upload(key) {
    const cover = key === 'image';
    const saved = cover ? post?.cover_type : e.images?.[key];
    return <details key={key} open={cover || !!images[key]}>
      <summary>{cover ? 'Cover' : 'Article image ' + key.slice(-1)}</summary>
      {images[key] && <img className={s.thumb} src={images[key]} alt="" />}
      <label>JPEG, PNG or WebP · 650 KB max<input type="file" accept="image/jpeg,image/png,image/webp"
        name={key} onChange={ev => thumbnail(key,ev.target.files[0])} /></label>
      <label>Alt text<input name={cover ? 'coverAlt' : key+'alt'} maxLength={cover ? 240 : 300}
        defaultValue={cover ? e.coverAlt : saved?.alt} /></label>
      {!cover && <>
        <label>Caption<input name={key+'caption'} maxLength={300} defaultValue={saved?.caption} /></label>
        <div className={s.bar}><button type="button" onClick={() => {
          const body = form.current.elements.body;
          body.selectionEnd = body.selectionStart;
          insert(['','\n\n','[['+key+']]','\n\n']);
        }}>Insert [[{key}]] at cursor</button></div>
      </>}
      {saved && <label><span><input type="checkbox" name={'remove-'+key} /> Remove saved image</span></label>}
    </details>;
  }
  return <div className={s.editor}>
    <a href="/admin">Reviews</a> · <a href="/blog">Public blog</a> · <a href="/admin/blog">New post</a>
    <h1>{post ? 'Edit article' : 'New article'}</h1>
    {!post && <label>Import article (.json)<input type="file" accept=".json" onChange={ev=>load(ev.target.files[0])} /></label>}
    <form ref={form} onKeyDown={event => { if (event.key === "Enter" && event.target.tagName === "INPUT" && event.target.type !== "file") event.preventDefault(); }} onSubmit={submit} onChange={()=>show(null)}>
      <input type="hidden" name="id" value={post?.id || ''} />
      <input type="hidden" name="version" value={post?.updated_at || ''} />
      <label>Title<input required name="title" maxLength={150} defaultValue={post?.title} /></label>
      <label>URL slug<input required name="slug" placeholder="my-first-article" maxLength={100} defaultValue={post?.slug} /></label>
      <label>Category<input required name="category" maxLength={60} defaultValue={post?.category} /></label>
      <label>Language<select name="language" defaultValue={post?.language || 'en'}>
        {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
      </select></label>
      <label>SEO title including brand<input name="seo" maxLength={120} defaultValue={e.seo} /></label>
      <label>Summary and SEO description<textarea required name="summary" rows={3} maxLength={320} defaultValue={post?.summary} /></label>
      <label>Tags separated by commas<input name="tags" maxLength={400} defaultValue={e.tags?.join(', ')} /></label>
      <details open><summary>Author</summary>
        {!!authors.length && <label>Reuse author<select defaultValue="" onChange={ev=>fill(authors[ev.target.value] || {})}>
          <option value="">Choose an author</option>{authors.map((a,i)=><option key={i} value={i}>{a.author}</option>)}
        </select></label>}
        <label>Name<input name="author" maxLength={90} defaultValue={e.author} /></label>
        <label>Role<input name="role" maxLength={100} defaultValue={e.role} /></label>
        <label>Profile URL<input name="profile" type="url" maxLength={300} defaultValue={e.profile} /></label>
        <label>Team photo<select name="portrait" defaultValue={e.portrait || ''}><option value="">None</option>
          {portraits.map(name=><option key={name}>{name}</option>)}</select></label>
      </details>
      {upload('image')}
      <div className={s.bar}>{tools.map(tool=><button key={tool[0]} type="button" onClick={()=>insert(tool)}>{tool[0]}</button>)}</div>
      <label>Article · Markdown<textarea dir="auto" required rows={15} name="body" maxLength={60000} defaultValue={post?.body} /></label>
      {slots.map(upload)}
      <label><span><input type="checkbox" name="featured" defaultChecked={post?.featured} /> Featured</span></label>
      {error && <p role="alert">{error}</p>}
      <div className={s.tools}>
        <button type="button" onClick={renderPreview}>Preview</button>
        <button disabled={busy} name="intent" value="draft">{post?.published_at ? 'Unpublish and save draft' : 'Save draft'}</button>
        <button disabled={busy} name="intent" value="publish">{post?.published_at ? 'Update publication' : 'Publish'}</button>
        {post && <button disabled={busy} name="intent" value="delete" formNoValidate className={s.danger}>Delete</button>}
      </div>
    </form>
    {preview && <div id="preview" className={s.reader}><Story {...preview} /></div>}
    <nav><h2>All articles</h2>{posts.map(p => <a key={p.id} href={'/admin/blog?edit=' + p.id}>
      {p.published_at ? 'Published' : 'Draft'} · {p.language} · {p.title}
    </a>)}</nav>
  </div>;
}
