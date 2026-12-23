import { supabase, cloudEnabled } from './supabase';
import { allLocal, changeLocalEvent, putLocal, deleteLocal } from './local';
import type { Attendance, CalendarEvent, EventDraft } from './types';
export async function fetchEvents(userId: string): Promise<CalendarEvent[]> {
  if (!cloudEnabled) return (await allLocal('events')).filter(e => e.user_id === userId);
  const rows:CalendarEvent[]=[]; for(let offset=0;;offset+=500){const {data,error}=await supabase.from('calendar_events').select('*').eq('user_id',userId).order('id').range(offset,offset+499);if(error)throw error;rows.push(...(data??[]));if(!data||data.length<500)return rows;}
}
export async function saveEvent(userId: string, draft: EventDraft, id?: string): Promise<CalendarEvent> {
  const value = {...draft, id: id ?? crypto.randomUUID(), user_id: userId};
  if (!cloudEnabled) { if(id)return changeLocalEvent(id,old=>({...value,attendance:old.attendance??{}}));const next={...value,attendance:{}};await putLocal('events',value.id,next);return next; }
  const query=id?supabase.from('calendar_events').update(draft).eq('id',id).eq('user_id',userId):supabase.from('calendar_events').insert(value);
  const {data,error} = await query.select('*').single();if(error)throw error;return data;
}
export async function markAttendance(userId:string,id:string,key:string,status:Attendance):Promise<CalendarEvent>{
  if(!cloudEnabled){return changeLocalEvent(id,old=>({...old,attendance:{...old.attendance,[key]:status}}));}
  const {data,error}=await supabase.rpc('note_mark_attendance',{event_id:id,occurrence_key:key,new_status:status});if(error)throw error;return data as CalendarEvent;
}
export async function deleteEvent(id: string) {
  if (!cloudEnabled) { await deleteLocal('events',id); return; }
  const {error} = await supabase.from('calendar_events').delete().eq('id',id);if(error)throw error;
}
