import {NOTE_CATEGORIES, type Note, type NoteCategory} from './types';
import type {Occurrence} from './schedule';
export const noteCategory=(note:Note):NoteCategory=>note.category&&NOTE_CATEGORIES.includes(note.category)?note.category:note.note_checklist_items.length?'checklist':note.note_photos.length?'photo':note.is_pinned?'journal':'plain';
export function noteKinds(note:Note):NoteCategory[]{
 const kinds=new Set<NoteCategory>([noteCategory(note)]);
 if(note.note_checklist_items.length) kinds.add('checklist');
 if(note.note_photos.length) kinds.add('photo');
 return [...kinds];
}
export function dayIndicators(events:Occurrence[],notes:Note[],day:string){
 const entries=events.filter(e=>e.start_date<=day&&e.end_date>=day&&(e.all_day||e.start_date===e.end_date||e.end_date!==day||e.end_time.slice(0,5)!=='00:00')&&!e.cancelled);
 const dayNotes=notes.filter(n=>!n.deleted_at&&n.entry_date===day);
 const classes=entries.filter(e=>e.kind==='class');
 return {present:classes.filter(e=>e.occurrence_status==='present').length,absent:classes.filter(e=>e.occurrence_status==='absent').length,unmarked:classes.filter(e=>e.occurrence_status==='unmarked').length,personal:entries.filter(e=>e.kind!=='class').length,notes:NOTE_CATEGORIES.map(kind=>({kind,count:dayNotes.filter(n=>noteKinds(n).includes(kind)).length})).filter(n=>n.count>0)};
}
// Dark appearance is independent of the stored event color and never mutates data.
export function graphiteColor(color:string){
 const rgb=color.replace('#','').match(/../g)?.map(x=>parseInt(x,16))??[];
 const l=rgb.length===3&&rgb.every(Number.isFinite)?(.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]):90;
 const v=Math.round(48+l*.55); const hex=v.toString(16).padStart(2,'0');
 return {background:`#${hex}${hex}${hex}`,foreground:v>=117?'#141414':'#ffffff'};
}
