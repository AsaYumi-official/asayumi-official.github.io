import siteApi from '../data/siteApi.json';
import youtubeFallback from '../data/youtube.json';
import worksFallback from '../data/works.json';
import scheduleFallback from '../data/schedule.json';
import {normalizeYoutube,normalizeNews,normalizeWorks,normalizeSchedule,type CmsYoutube,type CmsNews,type CmsSchedule,type CmsWork} from './siteCmsClient';
export type CmsTarget='youtube'|'news'|'works'|'schedule';
const requests = new Map<CmsTarget,Promise<unknown>>();
const RETRY_WAITS_MS=[3000,10000];
async function readTarget<T>(target:CmsTarget,normalize:(value:unknown)=>T|null):Promise<T>{
 const u=new URL(siteApi.endpoint);u.searchParams.set('target',target);
 const r=await fetch(u,{cache:'no-store',signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw new Error(`HTTP ${r.status}`);
 const v=normalize(await r.json());
 if(v===null)throw new Error('invalid CMS response');
 return v;
}
// 公開用の組み立てでは、シートを読めないまま古い予備データで公開しない。
// 読み直しても取得できなければ組み立てを失敗にし、前回公開した内容をそのまま残す。
function fetchBuild<T>(target:CmsTarget,normalize:(value:unknown)=>T|null,fallback:T):Promise<T>{
 if(!requests.has(target)) requests.set(target,(async()=>{
  let reason='unknown';
  for(let attempt=0;attempt<=RETRY_WAITS_MS.length;attempt++){
   if(attempt)await new Promise(resolve=>setTimeout(resolve,RETRY_WAITS_MS[attempt-1]));
   try{const v=await readTarget(target,normalize);console.info(`[CMS build] ${target}: OK`);return v;}
   catch(e){reason=e instanceof Error?e.message:'unknown';console.warn(`[CMS build] ${target}: ${attempt+1}回目の取得に失敗 (${reason})`);}
   if(import.meta.env.DEV){console.warn(`[CMS build] ${target}: 開発表示のため予備データを使います`);return fallback;}
  }
  throw new Error(`[CMS build] ${target} を取得できないため、組み立てを中止しました (${reason})。公開中の内容は変わりません。`);
 })());
 return requests.get(target) as Promise<T>;
}
export const getCmsYoutube=()=>fetchBuild<CmsYoutube>('youtube',normalizeYoutube,{featured:youtubeFallback.featured,latest:youtubeFallback.latest});
export const getCmsNews=()=>fetchBuild<CmsNews[]>('news',normalizeNews,[]).then(rows=>rows.filter(r=>r.title!=='公式サイトを準備中です'));
export const getCmsWorks=()=>fetchBuild<CmsWork[]>('works',normalizeWorks,worksFallback.achievements.map(r=>({...r,imageUrl:r.image}))); 
export const getCmsSchedule=()=>fetchBuild<CmsSchedule[]>('schedule',normalizeSchedule,scheduleFallback);
export const getCmsEndpoint=()=>siteApi.endpoint;
