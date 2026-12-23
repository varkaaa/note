export interface ChecklistItem {
  id: string;
  note_id: string;
  label: string;
  is_done: boolean;
  position: number;
}

export interface NotePhoto {
  id: string;
  note_id: string;
  storage_path: string;
  position: number;
}

export const NOTE_CATEGORIES = ['plain','checklist','photo','journal'] as const;
export type NoteCategory = typeof NOTE_CATEGORIES[number];
export const NOTE_CATEGORY_LABELS: Record<NoteCategory,string> = {plain:'Обычная заметка',checklist:'Чек-лист / задачи',photo:'Заметка с фото',journal:'Важное / дневник'};

export interface Note {
  id: string;
  user_id: string;
  title: string;
  content: string;
  entry_date: string;
  tags: string[];
  category?: NoteCategory;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  note_checklist_items: ChecklistItem[];
  note_photos: NotePhoto[];
}

export const DATE_FILTERS = [
  { value: 'all', label: 'Все даты' },
  { value: 'today', label: 'Сегодня' },
  { value: 'week', label: 'За неделю' },
  { value: 'month', label: 'За месяц' },
] as const;

export type DateFilter = (typeof DATE_FILTERS)[number]['value'];

export const EVENT_COLORS = ['#0A1020','#162848','#24395d','#3A6090','#5f7fa5','#90A8C0','#cdd9e7','#E8EEF4'] as const;
export type EventColor = typeof EVENT_COLORS[number];
export type Attendance = 'unmarked' | 'present' | 'absent';
export type RepeatMode = 'none' | 'weekly' | 'even' | 'odd';
export const ATTENDANCE_LABELS: Record<Attendance,string> = {unmarked:'Не отмечено',present:'Была',absent:'Не была'};
export const ATTENDANCE_ORDER: Attendance[] = ['unmarked','present','absent'];
export interface CalendarEvent {
  id: string;
  user_id: string;
  title: string;
  description: string;
  start_date: string;
  end_date: string;
  start_time: string;
  end_time: string;
  all_day: boolean;
  kind: 'event' | 'reminder' | 'class';
  color: EventColor;
  completed: boolean;
  class_number?: number | null;
  room?: string;
  teacher?: string;
  repeat_mode?: RepeatMode;
  repeat_days?: number[];
  repeat_until?: string | null;
  attendance?: Record<string, Attendance>;
  source_key?: string | null;
  external_key?: string | null;
  cancelled?: boolean;
}
export type EventDraft = Omit<CalendarEvent, 'id' | 'user_id' | 'attendance'>;
