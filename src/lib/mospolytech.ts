import type {ImportedClass} from './ical';

// Official full-time / correspondence bell times, kept as Moscow wall-clock time.
export const PAIR_TIMES = [
 ['09:00','10:30'],['10:40','12:10'],['12:20','13:50'],['14:30','16:00'],
 ['16:10','17:40'],['17:50','19:20'],['19:30','21:00'],
] as const;
export const DEFAULT_GROUP='241-171';
export function normalizeGroup(value:string){const group=value.trim().replace(/[–—−]/g,'-').toUpperCase();if(!/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u.test(group)||group.length>32)throw Error('Введите номер группы, например 241-171.');return group;}
type Dict=Record<string,unknown>;
const record=(v:unknown):v is Dict=>!!v&&typeof v==='object'&&!Array.isArray(v);
function display(v:unknown):string {
 if(typeof v==='string'||typeof v==='number')return String(v).trim();
 if(Array.isArray(v))return [...new Set(v.map(display).filter(Boolean))].join(', ');
 if(record(v))return display(v.title??v.name??v.fio??v.teacher??v.auditory??v.value??'');
 return '';
}
function dayValue(v:unknown):string {
 const s=typeof v==='string'?v.trim():'';
 const iso=/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(s);
 const ru=/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(s);
 const parts=iso?[+iso[1],+iso[2],+iso[3]]:ru?[+ru[3],+ru[2],+ru[1]]:null;
 if(!parts)throw Error(`Некорректная дата в расписании: ${s||'не указана'}.`);
 const [y,m,d]=parts;const t=new Date(Date.UTC(y,m-1,d));
 if(y<2000||y>2100||t.getUTCFullYear()!==y||t.getUTCMonth()!==m-1||t.getUTCDate()!==d)throw Error(`Некорректная дата: ${s}.`);
 return t.toISOString().slice(0,10);
}
const textKey=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase('ru-RU');
function slots(value:unknown,limit:number,label:string):[number,unknown][] {
 if(value===null||value===undefined)return [];
 if(Array.isArray(value)){
  // Accept dense zero-based arrays and one-based arrays with an empty index 0.
  const oneBased=value.length===limit+1;
  if(value.length>limit+1||oneBased&&value[0]!=null&&!(Array.isArray(value[0])&&value[0].length===0))throw Error(`Неизвестный формат ${label}.`);
  return value.slice(oneBased?1:0).map((v,i)=>[i+1,v]);
 }
 if(!record(value))throw Error(`Неизвестный формат ${label}.`);
 return Object.entries(value).map(([k,v])=>{if(!/^\d+$/.test(k)||+k<1||+k>limit)throw Error(`Неизвестный номер ${label}: ${k}.`);return [+k,v];});
}
export function parsePolytech(input:unknown,group:string):{rows:ImportedClass[];from:string;to:string} {
 if(!record(input))throw Error('Ответ не является JSON-расписанием Политеха.');
 const reported=typeof input.group==='string'?input.group:typeof input.group_name==='string'?input.group_name:'';
 if(reported&&normalizeGroup(reported)!==normalizeGroup(group))throw Error(`Файл содержит расписание другой группы: ${reported}.`);
 if(!record(input.grid)&&!Array.isArray(input.grid))throw Error('В JSON отсутствует сетка grid.');
 const rows=new Map<string,ImportedClass>();let from='',to='';
 for(const [weekday,day] of slots(input.grid,6,'дня недели')){
  for(const [pair,lessons] of slots(day,7,'пары')){
   if(lessons==null)continue;
   if(!Array.isArray(lessons))throw Error(`Ожидался список занятий: день ${weekday}, пара ${pair}.`);
   for(const lesson of lessons){
    if(!record(lesson))throw Error('Некорректная запись занятия.');
    const title=display(lesson.sbj??lesson.subject??lesson.title);
    if(!title)throw Error('В расписании обнаружена пара без названия.');
    const first=dayValue(lesson.df),last=dayValue(lesson.dt);
    const begin=Date.parse(first+'T00:00:00Z'),end=Date.parse(last+'T00:00:00Z');
    if(end<begin||end-begin>370*86400000)throw Error(`Некорректный диапазон дат: ${title}.`);
    if(!from||first<from)from=first;if(!to||last>to)to=last;
    const room=display(lesson.auditories??lesson.room),teacher=display(lesson.teacher??lesson.teachers),type=display(lesson.type);
    const [start_time,end_time]=PAIR_TIMES[pair-1];
    for(let ms=begin;ms<=end;ms+=86400000){const d=new Date(ms);if(d.getUTCDay()!==weekday)continue;const date=d.toISOString().slice(0,10);
     const external_key=JSON.stringify([date,pair,textKey(title)]);
     const existing=rows.get(external_key);
     if(existing){ // Parallel subgroups of the same subject/slot share one attendance mark.
       const join=(a:string,b:string)=>[...new Set([a,b].filter(Boolean).flatMap(s=>s.split(', ')))].join(', ');
       existing.draft.room=join(existing.draft.room??'',room);existing.draft.teacher=join(existing.draft.teacher??'',teacher);existing.draft.description=join(existing.draft.description,type);continue;
     }
     rows.set(external_key,{external_key,draft:{title,description:type,room,teacher,class_number:pair,start_date:date,end_date:date,start_time,end_time,all_day:false,kind:'class',color:'#3A6090',completed:false,repeat_mode:'none',repeat_days:[],repeat_until:null,cancelled:false}});
     if(rows.size>5000)throw Error('Слишком много занятий в расписании.');
    }
   }
  }
 }
 if(!rows.size)throw Error('Для этой группы нет занятий в полученном расписании. Старые записи не изменены.');
 return {rows:[...rows.values()].sort((a,b)=>a.draft.start_date.localeCompare(b.draft.start_date)||(a.draft.class_number??0)-(b.draft.class_number??0)||a.external_key.localeCompare(b.external_key)),from,to};
}
