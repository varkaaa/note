import {addDays,dateKey,fromKey,monday} from './dates';
import type {Attendance,CalendarEvent} from './types';
export type Occurrence = CalendarEvent & { occurrence_date: string; attendance_key: string; occurrence_status: Attendance };
export const isoWeek=(day:string)=>{const d=fromKey(day);const utc=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));utc.setUTCDate(utc.getUTCDate()+4-(utc.getUTCDay()||7));return Math.ceil(((utc.getTime()-Date.UTC(utc.getUTCFullYear(),0,1))/86400000+1)/7);};
export const weekday=(day:string)=>fromKey(day).getDay()||7;
export function occurrenceKey(e:CalendarEvent,day:string){return e.source_key?'imported':!e.repeat_mode||e.repeat_mode==='none'?'single':day;}
export function occurrences(events:CalendarEvent[],start:string,end:string):Occurrence[]{
  const result:Occurrence[]=[];
  const push=(e:CalendarEvent,day:string,finish:string)=>{const key=occurrenceKey(e,day);result.push({...e,start_date:day,end_date:finish,occurrence_date:day,attendance_key:key,occurrence_status:e.attendance?.[key]??'unmarked'});};
  for(const e of events){if(e.cancelled)continue;
    if(e.kind!=='class'||!e.repeat_mode||e.repeat_mode==='none'){if(e.start_date<=end&&e.end_date>=start)push(e,e.start_date,e.end_date);continue;}
    const days=e.repeat_days?.length?e.repeat_days:[weekday(e.start_date)];
    const first=start>e.start_date?start:e.start_date; const last=e.repeat_until&&e.repeat_until<end?e.repeat_until:end;
    for(let d=fromKey(first);dateKey(d)<=last;d=addDays(d,1)){const key=dateKey(d);if(!days.includes(weekday(key)))continue;const w=isoWeek(key);if(e.repeat_mode==='even'&&w%2!==0||e.repeat_mode==='odd'&&w%2!==1)continue;push(e,key,key);}
  }return result;
}
export function monthStats(events:CalendarEvent[],selected:string){const d=fromKey(selected);const from=dateKey(new Date(d.getFullYear(),d.getMonth(),1));const to=dateKey(new Date(d.getFullYear(),d.getMonth()+1,0));const classes=occurrences(events,from,to).filter(e=>e.kind==='class');return {present:classes.filter(e=>e.occurrence_status==='present').length,absent:classes.filter(e=>e.occurrence_status==='absent').length,unmarked:classes.filter(e=>e.occurrence_status==='unmarked').length};}
export function viewRange(selected:string,view:'day'|'week'|'month') {const d=fromKey(selected);const start=view==='month'?monday(new Date(d.getFullYear(),d.getMonth(),1)):view==='week'?monday(d):d;return [dateKey(start),dateKey(addDays(start,view==='month'?41:view==='week'?6:0))] as const;}
