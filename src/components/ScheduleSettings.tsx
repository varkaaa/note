import {useState,useRef,useEffect} from 'react';
import {X,RefreshCw,Upload} from 'lucide-react';
import type {ScheduleSettings as Settings} from '@/lib/sync';
export default function ScheduleSettings({settings,busy,message,onClose,onSync,onSave}:{settings:Settings;busy:boolean;message:string;onClose:()=>void;onSync:(settings:Settings,file?:File)=>Promise<void>;onSave:(settings:Settings)=>void}){
 const [draft,setDraft]=useState(settings),file=useRef<HTMLInputElement>(null);useEffect(()=>setDraft(settings),[settings]);const poly=draft.source==='polytech';const valid=Boolean((poly?draft.group:draft.url).trim());
 const patch=(p:Partial<Settings>)=>setDraft(d=>({...d,...p}));
 return <div className="modal-backdrop" onClick={onClose}><section className="modal event-modal" aria-label="Настройки календаря" onClick={e=>e.stopPropagation()}>
 <div className="modal-heading"><h2>Учебное расписание</h2><button className="icon-btn" aria-label="Закрыть" onClick={onClose}><X size={20}/></button></div>
 <div className="segmented event-type" aria-label="Источник расписания"><button disabled={busy} aria-pressed={poly} onClick={()=>patch({source:'polytech'})}>Московский Политех</button><button disabled={busy} aria-pressed={!poly} onClick={()=>patch({source:'ical'})}>iCal</button></div>
 {poly?<label>Номер группы Московского Политеха<input disabled={busy} value={draft.group} onChange={e=>patch({group:e.target.value})} placeholder="241-171" autoComplete="off" spellCheck={false}/></label>:<label>Ссылка iCal (.ics)<input disabled={busy} value={draft.url} onChange={e=>patch({url:e.target.value})} placeholder="https://…/schedule.ics" type="text" inputMode="url" autoComplete="off"/></label>}
 <label className="check-label"><input type="checkbox" disabled={busy} checked={draft.auto} onChange={e=>patch({auto:e.target.checked})}/> Автообновление при открытии note</label>
 <p className="schedule-hint">{poly?'Пары загружаются напрямую с rasp.dmami.ru по номеру группы. Время московское.':'Занятия загружаются из календаря iCal.'} Отметки посещаемости сохраняются для совпадающих занятий. При смене источника прежнее импортированное расписание архивируется.</p>
 <button className="primary-btn" disabled={busy||!valid} onClick={()=>void onSync(draft)}><RefreshCw size={17}/>{busy?'Синхронизация…':'Загрузить / Обновить расписание'}</button>
 <button className="outline-btn" disabled={busy} onClick={()=>onSave(draft)}>Сохранить настройки</button>
 <input key={draft.source} ref={file} type="file" accept={poly?'.json,application/json':'.ics,text/calendar'} hidden onChange={e=>{const f=e.target.files?.[0];if(f)void onSync(draft,f);e.target.value='';}}/>
 <button className="outline-btn" disabled={busy||!valid} onClick={()=>file.current?.click()}><Upload size={16}/> Импортировать файл {poly?'JSON':'.ics'}</button>
 <p className="schedule-hint">{poly?'На localhost без Vercel Functions можно импортировать оригинальный JSON с сетки grid. Откройте расписание группы на сайте вуза и сохраните ответ запроса site/group в инструментах разработчика.':'При ограничении CORS скачайте файл с сайта вуза или настройте серверную функцию.'} Настройки хранятся в этом браузере.</p>
 {settings.lastSync&&<p className="schedule-hint">Последнее успешное обновление: {new Date(settings.lastSync).toLocaleString('ru-RU')} · {settings.count??0} пар</p>}
 {message&&<p role="status" className="sync-message">{message}</p>}
 </section></div>;
}
