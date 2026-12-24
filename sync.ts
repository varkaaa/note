import {addDays,dateKey} from './dates';
import {parseIcal,type ImportedClass} from './ical';
import {DEFAULT_GROUP,normalizeGroup,parsePolytech} from './mospolytech';
import {cloudEnabled,supabase} from './supabase';
import {mergeLocalSchedule} from './local';
export type ScheduleSource='polytech'|'ical';
export interface ScheduleSettings {source:ScheduleSource;group:string;url:string;auto:boolean;lastSync?:string;count?:number;window?:{from:string;to:string};windowGroup?:string}
export const defaultSettings=():ScheduleSettings=>({source:'polytech',group:DEFAULT_GROUP,url:'',auto:true});
export const settingsKey=(user:string)=>`note-schedule-${user}`;
export function readSettings(user:string):ScheduleSettings{try{const saved=JSON.parse(localStorage.getItem(settingsKey(user))||'{}');return {...defaultSettings(),...saved,source:saved.source==='ical'||(!saved.source&&saved.url)?'ical':'polytech',group:typeof saved.group==='string'?saved.group:DEFAULT_GROUP,url:typeof saved.url==='string'?saved.url:'',auto:typeof saved.auto==='boolean'?saved.auto:true};}catch{return defaultSettings();}}
export function writeSettings(user:string,s:ScheduleSettings){localStorage.setItem(settingsKey(user),JSON.stringify(s));}
export function normalizeUrl(value:string){const url=new URL(value.trim().replace(/^webcal:/i,'https:'));if(url.protocol!=='https:'||url.username||url.password)throw Error('Введите HTTPS-ссылку на iCal (webcal тоже поддерживается).');url.hash='';return url.href;}
export function normalizeSettings(s:ScheduleSettings):ScheduleSettings{return {...s,group:s.source==='polytech'?normalizeGroup(s.group):s.group,url:s.source==='ical'&&s.url.trim()?normalizeUrl(s.url):s.url.trim()};}
async function readFeed(url:string){try{const r=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error(`HTTP ${r.status}`);return await r.text();}catch{if(!cloudEnabled)throw Error('Не удалось получить iCal. Проверьте ссылку и CORS. Можно импортировать файл .ics вручную.');const {data,error}=await supabase.functions.invoke('schedule-ical',{body:{url}});if(error||typeof data?.ical!=='string')throw Error('Не удалось загрузить iCal. Настройте функцию schedule-ical и разрешённую ссылку либо выберите файл.');return data.ical as string;}}
async function readPolytech(group:string):Promise<unknown>{
 const query=new URLSearchParams({group});let r:Response;
 try{r=await fetch(`/api/mospolytech?${query}`,{cache:'no-store',signal:AbortSignal.timeout(24000)});}catch{throw Error('Не удалось связаться с сервером расписания. Проверьте интернет или импортируйте JSON вручную.');}
 let data:unknown;try{data=await r.json();}catch{throw Error('API расписания недоступен. На Cloudflare Pages опубликуйте проект с папкой functions через Git или Wrangler; локально используйте wrangler pages dev dist либо импорт JSON-файла.');}
 if(!r.ok)throw Error(data&&typeof data==='object'&&'error' in data?String(data.error):`Ошибка API расписания (HTTP ${r.status}).`);
 return data;
}
async function hashSource(s:string){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');}
export async function syncSchedule(user:string,requested:ScheduleSettings,file?:File){
 const settings=normalizeSettings(requested),previous=readSettings(user);if(file&&file.size>2_000_000)throw Error('Файл расписания слишком большой.');
 let rows:ImportedClass[],source:string,window:{from:string;to:string}|undefined;
 if(settings.source==='polytech'){
  let input:unknown;if(file){try{input=JSON.parse((await file.text()).replace(/^\uFEFF/,''));}catch{throw Error('Не удалось прочитать JSON-файл расписания.');}}else input=await readPolytech(settings.group);
  const parsed=parsePolytech(input,settings.group);rows=parsed.rows;window={from:parsed.from,to:parsed.to};source=await hashSource(`mospolytech:${settings.group}`);
  // If the current semester shrinks, still cancel missing classes in its previous date range.
  const old=previous.windowGroup===settings.group?previous.window:undefined;
  if(old&&old.from<=window.to&&old.to>=window.from)window={from:old.from<window.from?old.from:window.from,to:old.to>window.to?old.to:window.to};
 }else{
  if(!settings.url)throw Error('Укажите исходную ссылку iCal.');const now=new Date(),body=file?await file.text():await readFeed(settings.url);rows=parseIcal(body,dateKey(addDays(now,-366)),dateKey(addDays(now,548)));source=await hashSource(settings.url);
 }
 if(cloudEnabled){const result=window?await supabase.rpc('note_sync_polytech',{feed_key:source,entries:rows,window_start:window.from,window_end:window.to}):await supabase.rpc('note_sync_schedule',{feed_key:source,entries:rows});if(result.error)throw Error(result.error.message);}else await mergeLocalSchedule(user,source,rows,window);
 const next={...settings,...(window?{window,windowGroup:settings.group}:{}),lastSync:new Date().toISOString(),count:rows.length};writeSettings(user,next);return next;
}
