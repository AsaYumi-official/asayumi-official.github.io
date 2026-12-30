import type {CmsNews} from './siteCmsClient';
export function newsSlug(item:CmsNews){const key=item.slug||item.id||'';return /^[a-zA-Z0-9_-]+$/.test(key)?key:'';}
export function newsHref(item:CmsNews,known:string[],base='/'){const slug=newsSlug(item), id=item.id||item.slug;return slug&&known.includes(slug)?`${base}news/${slug}/`:id?`${base}news/detail/?id=${encodeURIComponent(id)}`:undefined;}
