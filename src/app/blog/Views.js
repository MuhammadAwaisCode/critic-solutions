'use client';

import Story from './Story';
import Link from 'next/link';
import { useState } from 'react';
import { LANGUAGES, useLang } from '../context/LangContext';
import Navbar from '../components/Navbar/Navbar';
import Footer from '../components/Footer/Footer';
import s from './blog.module.css';

const labels = {
  en: ['Search articles','All categories','All languages','No articles found','Featured','Related articles','Share','Link copied','Blog temporarily unavailable'],
  ar: ['ابحث في المقالات','كل الفئات','كل اللغات','لا توجد مقالات','مميز','مقالات ذات صلة','مشاركة','تم نسخ الرابط','المدونة غير متاحة مؤقتًا'],
  ru: ['Поиск статей','Все категории','Все языки','Статей нет','Избранное','Похожие статьи','Поделиться','Ссылка скопирована','Блог временно недоступен'],
  es: ['Buscar artículos','Todas las categorías','Todos los idiomas','No hay artículos','Destacado','Artículos relacionados','Compartir','Enlace copiado','Blog no disponible temporalmente'],
  fr: ['Rechercher un article','Toutes les catégories','Toutes les langues','Aucun article','À la une','Articles associés','Partager','Lien copié','Blog temporairement indisponible'],
  it: ['Cerca articoli','Tutte le categorie','Tutte le lingue','Nessun articolo','In evidenza','Articoli correlati','Condividi','Link copiato','Blog temporaneamente non disponibile'],
  nl: ['Artikelen zoeken','Alle categorieën','Alle talen','Geen artikelen gevonden','Uitgelicht','Gerelateerde artikelen','Delen','Link gekopieerd','Blog tijdelijk niet beschikbaar']
};

function Frame({ children }) {
  const { t } = useLang();
  return <><Navbar /><main className={s.shell}>{children}</main><Footer t={t.footer} /></>;
}

function Cover({ post }) {
  return post.cover_type && <img className={s.cover} src={'/blog/' + post.slug + '/cover'}
    alt={post.cover_alt || ""} loading="lazy" />;
}

function Meta({ post }) {
  const { lang } = useLang();
  return <div className={s.meta}>
    {post.featured && <strong>{(labels[lang] || labels.en)[4]} · </strong>}
    {post.category} · <time dateTime={post.published_at}>
      {new Date(post.published_at).toLocaleDateString(labels[lang] ? lang : 'en', { dateStyle: 'medium', timeZone: 'UTC' })}
    </time>
  </div>;
}

function Cards({ posts }) {
  return <div className={s.grid}>{posts.map(post =>
    <Link key={post.slug} className={s.card} href={'/blog/' + post.slug} lang={post.language} dir="auto">
      <Cover post={post} />
      <div className={s.info}><Meta post={post} /><h2>{post.title}</h2><p>{post.summary}</p></div>
    </Link>
  )}</div>;
}

export function Listing({ posts = [], unavailable }) {
  const { lang, t } = useLang();
  const words = labels[lang] || labels.en;
  const [query, search] = useState('');
  const [category, choose] = useState('');
  const [language, select] = useState('');
  const results = posts.filter(p => (!category || p.category === category)
    && (!language || p.language === language)
    && [p.title, p.summary, p.category].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return <Frame>
    <h1>{t.footer.columns.company.links[3]}</h1>
    {unavailable ? <p role="alert">{words[8]}</p> : <>
      <div className={s.tools}>
        <input type="search" aria-label={words[0]} placeholder={words[0]} onChange={e => search(e.target.value)} />
        <select aria-label={words[1]} onChange={e => choose(e.target.value)}>
          <option value="">{words[1]}</option>
          {[...new Set(posts.map(p => p.category))].sort().map(c => <option key={c}>{c}</option>)}
        </select>
        <select aria-label={words[2]} onChange={e => select(e.target.value)}>
          <option value="">{words[2]}</option>
          {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
        </select>
      </div>
      {results.length ? <Cards posts={results} /> : <p role="status">{words[3]}</p>}
    </>}
  </Frame>;
}

export function Reader({ post, related }) {
  const { lang, t } = useLang();
  const words = labels[lang] || labels.en;
  const [message, report] = useState('');
  async function share() {
    const url = location.href;
    try {
      if (navigator.share) return await navigator.share({ title: post.title, url });
      await navigator.clipboard.writeText(url);
      report(words[7]);
    } catch (error) {
      if (error.name !== 'AbortError') report(url);
    }
  }
  return <Frame>
    <div className={s.reader}>
      <div><Link href="/">{t.nav.home}</Link> / <Link href="/blog">{t.footer.columns.company.links[3]}</Link> / {post.category}</div>
      <Story post={post} />
      <button onClick={share}>{words[6]}</button> <span role="status">{message}</span>
    </div>
    {!!related.length && <><h2>{words[5]}</h2><Cards posts={related} /></>}
  </Frame>;
}
