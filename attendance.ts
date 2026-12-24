import { dateKey, fromKey } from './dates';
import { occurrences, type Occurrence } from './schedule';
import type { CalendarEvent } from './types';
export type AttendancePeriod = 'all' | 'month' | 'past';
export function moscowNow(now=new Date()) {
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);
  const get=(type:string)=>parts.find(p=>p.type===type)?.value??'';
  return {day:`${get('year')}-${get('month')}-${get('day')}`,time:`${get('hour')}:${get('minute')}`};
}
export function countAttendance(rows:Occurrence[]) {
  const present=rows.filter(e=>e.occurrence_status==='present').length;
  const absent=rows.filter(e=>e.occurrence_status==='absent').length;
  const total=rows.length;
  return {present,absent,unmarked:total-present-absent,total,percent:total?Math.round(present/total*100):null};
}
export function attendanceReport(events:CalendarEvent[],period:AttendancePeriod,now=new Date()) {
  const {day,time}=moscowNow(now);
  const classes=events.filter(e=>e.kind==='class'&&!e.cancelled);
  const rows:Occurrence[]=[];
  const d=fromKey(day),monthStart=dateKey(new Date(d.getFullYear(),d.getMonth(),1)),monthEnd=dateKey(new Date(d.getFullYear(),d.getMonth()+1,0));
  for(const e of classes){
    // Open-ended weekly series: enumerate through today, or through the current month in month view.
    const recurring=e.repeat_mode&&e.repeat_mode!=='none';
    const end=recurring?(e.repeat_until??(period==='month'?monthEnd:day)):e.end_date;
    const from=period==='month'&&monthStart>e.start_date?monthStart:e.start_date;
    const to=period==='month'&&monthEnd<end?monthEnd:period==='past'&&day<end?day:end;
    if(from>to)continue;
    for(const row of occurrences([e],from,to)){
      if(period==='month'&&(row.occurrence_date<monthStart||row.occurrence_date>monthEnd))continue;
      if(period==='past'&&(row.end_date>day||(row.end_date===day&&(row.all_day||row.end_time.slice(0,5)>time))))continue;
      rows.push(row);
    }
  }
  rows.sort((a,b)=>a.occurrence_date.localeCompare(b.occurrence_date)||a.start_time.localeCompare(b.start_time)||a.title.localeCompare(b.title,'ru'));
  const groups=new Map<string,{name:string;rows:Occurrence[]}>();
  for(const row of rows){const name=row.title.trim().replace(/\s+/g,' ')||'Без названия';const key=name.toLocaleLowerCase('ru');const group=groups.get(key)??{name,rows:[]};group.rows.push(row);groups.set(key,group);}
  return {summary:countAttendance(rows),subjects:[...groups.entries()].map(([key,g])=>({key,...g,...countAttendance(g.rows)})).sort((a,b)=>a.name.localeCompare(b.name,'ru')),monthStart};
}
