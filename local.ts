import type { Note, CalendarEvent } from './types';

// IndexedDB keeps photos as binary blobs, outside the localStorage quota.
interface Records { notes: Note; events: CalendarEvent; photos: Blob }
type Store = keyof Records;
let connection: Promise<IDBDatabase> | undefined;
function database() {
  if (!connection) connection = new Promise((resolve, reject) => {
    const request = indexedDB.open('diary-calendar', 1);
    request.onupgradeneeded = () => {
      for (const name of ['notes', 'events', 'photos']) request.result.createObjectStore(name);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { connection = undefined; reject(request.error); };
  });
  return connection;
}
async function transact<T>(store: Store, mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = work(tx.objectStore(store));
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = tx.onerror = () => reject(tx.error ?? req.error);
  });
}
export const allLocal = <S extends Store>(s: S) => transact<Records[S][]>(s, 'readonly', o => o.getAll());
export const getLocal = <S extends Store>(s: S, id: string) => transact<Records[S] | undefined>(s, 'readonly', o => o.get(id));
export const putLocal = <S extends Store>(s: S, id: string, value: Records[S]) => transact(s, 'readwrite', o => o.put(value, id));
export const deleteLocal = (s: Store, id: string) => transact(s, 'readwrite', o => o.delete(id));
export async function changeLocalNote(id: string, change: (n: Note) => Note): Promise<Note> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('notes', 'readwrite');
    const store = tx.objectStore('notes');
    const req = store.get(id);
    let next: Note;
    req.onsuccess = () => {
      if (!req.result) { tx.abort(); return; }
      next = {...change(req.result), updated_at: new Date().toISOString()};
      store.put(next, id);
    };
    tx.oncomplete = () => resolve(next);
    tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('Запись не найдена'));
  });
}

// The pure planner is shared by the IndexedDB transaction and regression tests.
export function planLocalSchedule(old:CalendarEvent[],userId:string,source:string,rows:{external_key:string;draft:import('./types').EventDraft}[],window?:{from:string;to:string},makeId=()=>crypto.randomUUID()):CalendarEvent[]{
 const imported=old.filter(e=>e.user_id===userId&&e.source_key);
 const byKey=new Map(imported.filter(e=>e.source_key===source).map(e=>[e.external_key,e]));
 const keys=new Set(rows.map(r=>r.external_key));
 const changes:CalendarEvent[]=imported.filter(e=>e.source_key!==source||(!keys.has(e.external_key!)&&(!window||(e.start_date>=window.from&&e.start_date<=window.to)))).map(e=>({...e,cancelled:true}));
 for(const r of rows){const e=byKey.get(r.external_key),id=e?.id??makeId();changes.push({...r.draft,id,user_id:userId,source_key:source,external_key:r.external_key,cancelled:false,attendance:e?.attendance??{}});}
 return changes;
}
// Read and merge in one transaction so imports cannot overwrite attendance.
export async function mergeLocalSchedule(userId:string,source:string,rows:{external_key:string;draft:import('./types').EventDraft}[],window?:{from:string;to:string}){
 const db=await database();return new Promise<void>((resolve,reject)=>{
  const tx=db.transaction('events','readwrite'),store=tx.objectStore('events'),req=store.getAll();
  req.onsuccess=()=>{try{for(const e of planLocalSchedule(req.result as CalendarEvent[],userId,source,rows,window))store.put(e,e.id);}catch{tx.abort();}};
  tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(tx.error??Error('Ошибка импорта'));
 });
}
export async function changeLocalEvent(id:string,change:(e:CalendarEvent)=>CalendarEvent){const db=await database();return new Promise<CalendarEvent>((resolve,reject)=>{const tx=db.transaction('events','readwrite'),store=tx.objectStore('events'),req=store.get(id);let next:CalendarEvent;req.onsuccess=()=>{if(!req.result){tx.abort();return;}next=change(req.result);store.put(next,id);};tx.oncomplete=()=>resolve(next);tx.onabort=tx.onerror=()=>reject(tx.error??Error('Запись не найдена'));});}
