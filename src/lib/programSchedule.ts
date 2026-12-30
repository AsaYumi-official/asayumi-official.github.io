import type { CmsSchedule } from './siteCmsClient';
export const jstToday = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const byDate = (a:CmsSchedule,b:CmsSchedule) => `${a.date}T${a.time||'00:00'}`.localeCompare(`${b.date}T${b.time||'00:00'}`);
export const isClosed = (e:CmsSchedule) => e.title.includes('クローズド') || (e.description||'').includes('非公開') || (e.detail||'').includes('非公開');
export const isPerformance = (e:CmsSchedule) => e.type === 'performance';
export const isVideo = (e:CmsSchedule) => ['youtube','video','live','stream','broadcast'].includes(e.type.toLowerCase());
export const displayTitle = (title:string) => title.replace(/^【(?:あさひ|ゆみ)】\s*/, '');
export const badge = (title:string) => title.startsWith('【あさひ】')?'あさひ出演':title.startsWith('【ゆみ】')?'ゆみ出演':'デュオ';
export const dateShort=(s:string)=>{const [,m,d]=s.split('-').map(Number);return `${m}.${d}`};
const nextDay=(s:string)=>{const d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10)};
export type Group = { title:string; badge:string; closed:boolean; rows:CmsSchedule[]; first:string; last:string; };
export function groupEvents(events:CmsSchedule[],today=jstToday(),publicOnly=false):Group[]{
 const rows=events.filter(e=>isPerformance(e)&&e.date>=today&&(!publicOnly||!isClosed(e))).sort(byDate); const groups:Group[]=[];
 // Group exact titles independently, even when another performance falls in between.
 for(const e of rows){const prior=[...groups].reverse().find(g=>g.title===e.title&&g.closed===isClosed(e)&&(g.last===e.date||nextDay(g.last)===e.date));if(prior){prior.rows.push(e);prior.last=e.date;}else groups.push({title:e.title,badge:badge(e.title),closed:isClosed(e),rows:[e],first:e.date,last:e.date});}
 return groups.sort((a,b)=>a.first.localeCompare(b.first));
}
export function homeEvents(events:CmsSchedule[],today=jstToday()){const rows=groupEvents(events,today,true);const selection=rows.slice(0,3);const firstDuo=rows.find(g=>g.badge==='デュオ');if(firstDuo&&!selection.includes(firstDuo)&&selection.length===3)selection[2]=firstDuo;return selection;}
export function dateRange(g:Group){if(g.first===g.last)return dateShort(g.first);return `${dateShort(g.first)}–${g.first.slice(0,7)===g.last.slice(0,7)?Number(g.last.slice(-2)):dateShort(g.last)}`;}
export function distinct<T>(items:T[]){return [...new Set(items)];}
