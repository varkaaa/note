import {useEffect,useMemo,useState} from 'react';
import {Check, X, Minus, ChevronDown, GraduationCap, CalendarDays, Settings2} from 'lucide-react';
import {attendanceReport,type AttendancePeriod} from '@/lib/attendance';
import {fmt,fromKey} from '@/lib/dates';
import {ATTENDANCE_LABELS,type Attendance,type CalendarEvent} from '@/lib/types';
import type {Occurrence} from '@/lib/schedule';
const options=[{value:'present',Icon:Check},{value:'absent',Icon:X},{value:'unmarked',Icon:Minus}] as const;
const periods=[['all','За всё время'],['month','За месяц'],['past','Прошедшие пары']] as const;
export default function AttendancePage({events,ready,onMark,onSettings,onCalendar}:{events:CalendarEvent[];ready:boolean;onMark:(e:Occurrence,s:Attendance)=>Promise<void>;onSettings:()=>void;onCalendar:(date:string)=>void}){
  const [period,setPeriod]=useState<AttendancePeriod>('all');
  const [expanded,setExpanded]=useState<Set<string>>(new Set());
  const [busy,setBusy]=useState<Set<string>>(new Set());
  const [error,setError]=useState('');
  const [now,setNow]=useState(()=>new Date());
  useEffect(()=>{const timer=window.setInterval(()=>setNow(new Date()),60000);return()=>window.clearInterval(timer);},[]);
  const {summary,subjects,monthStart}=useMemo(()=>attendanceReport(events,period,now),[events,period,now]);
  function toggle(key:string){setExpanded(prev=>{const next=new Set(prev);if(next.has(key))next.delete(key);else next.add(key);return next;});}
  async function mark(row:Occurrence,status:Attendance){const key=`${row.id}:${row.attendance_key}`;if(busy.has(key)||row.occurrence_status===status)return;setBusy(prev=>new Set(prev).add(key));setError('');try{await onMark(row,status);}catch{setError('Не удалось сохранить отметку. Повторите попытку.');}finally{setBusy(prev=>{const next=new Set(prev);next.delete(key);return next;});}}
  return <section className="attendance-page" aria-label="Посещения">
    <header className="attendance-heading"><div><p className="eyebrow">Учёба</p><h2>Посещения</h2><p>Статистика учебных пар по предметам</p></div><button className="outline-btn" onClick={onSettings}><Settings2 size={16}/> <span>Расписание</span></button></header>
    <div className="attendance-scroll">
    <div className="attendance-period segmented" aria-label="Период">{periods.map(([p,label])=><button key={p} aria-pressed={p===period} onClick={()=>setPeriod(p)}>{label}</button>)}</div>
    {period==='month'&&<p className="attendance-caption">{fmt(fromKey(monthStart),{month:'long',year:'numeric'})} · московское время</p>}
    {period==='past'&&<p className="attendance-caption">Только завершившиеся пары · московское время</p>}
    <div className="attendance-overview" aria-live="polite">
      <div className="attendance-metric overall"><span>Общая посещаемость</span><strong>{summary.percent===null?'—':`${summary.percent}%`}</strong><small>{summary.present} из {summary.total} пар</small></div>
      <div className="attendance-metric"><span><Check size={16}/> Была</span><strong>{summary.present}</strong></div>
      <div className="attendance-metric"><span><X size={16}/> Не была</span><strong>{summary.absent}</strong></div>
      <div className="attendance-metric"><span><Minus size={16}/> Не отмечено</span><strong>{summary.unmarked}</strong></div>
    </div>
    <p className="attendance-caption">Процент = посещённые / все пары выбранного периода. Будущие и неотмеченные пары входят в общий итог; для оценки завершённых занятий выберите «Прошедшие пары».</p>
    <div className="attendance-subheading"><h3>Предметы</h3><span>{subjects.length}</span></div>
    {error&&<p role="alert" className="attendance-error">{error}</p>}
    {!ready?<p className="attendance-caption">Загрузка расписания…</p>:!subjects.length?<div className="attendance-empty"><GraduationCap size={32} strokeWidth={1.4}/><h3>Нет пар за этот период</h3><p>Загрузите расписание или выберите другой период.</p><button className="outline-btn" onClick={onSettings}>Настройки расписания</button></div>:<div className="attendance-subjects">{subjects.map(subject=>{const open=expanded.has(subject.key);return <article className="attendance-subject" key={subject.key}>
      <button className="attendance-subject-toggle" aria-expanded={open} onClick={()=>toggle(subject.key)}><div className="attendance-subject-main"><h4>{subject.name}</h4><span>{subject.present} из {subject.total} пар · {subject.absent} пропущено · {subject.unmarked} не отмечено</span><div className="attendance-progress" role="progressbar" aria-label={`Посещаемость: ${subject.name}`} aria-valuenow={subject.percent??0} aria-valuemin={0} aria-valuemax={100}><span style={{width:`${subject.percent??0}%`}}/></div></div><strong>{subject.percent}%</strong><ChevronDown size={18} className={open?'attendance-chevron open':'attendance-chevron'}/></button>
      {open&&<div className="attendance-dates">{subject.rows.map(row=>{const key=`${row.id}:${row.attendance_key}`;return <div className="attendance-date-row" key={key}><div className="attendance-date-info"><button className="attendance-date-link" title="Открыть день в календаре" onClick={()=>onCalendar(row.occurrence_date)}><CalendarDays size={15}/>{fmt(fromKey(row.occurrence_date),{day:'numeric',month:'long',year:'numeric'})}</button><span>{row.all_day?'Весь день':`${row.start_time.slice(0,5)}–${row.end_time.slice(0,5)}`}{row.class_number?` · ${row.class_number}-я пара`:''}{row.room?` · ${row.room}`:''}</span>{row.teacher&&<small>{row.teacher}</small>}</div><div className="attendance-status-buttons" role="group" aria-label={`Посещаемость ${row.occurrence_date} ${row.start_time}`}>{options.map(({value,Icon})=><button key={value} aria-pressed={row.occurrence_status===value} disabled={busy.has(key)} onClick={()=>void mark(row,value)}><Icon size={15}/><span>{ATTENDANCE_LABELS[value]}</span></button>)}</div></div>;})}</div>}
    </article>;})}</div>}
    </div>
  </section>;
}
