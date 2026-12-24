import { supabase, cloudEnabled } from './supabase';
import type { Note, ChecklistItem, NotePhoto, NoteCategory } from './types';
import { allLocal, putLocal, deleteLocal, changeLocalNote } from './local';
import { dateKey } from './dates';

export interface NoteDraft {
  title: string;
  content: string;
  entry_date: string;
  tags: string[];
  category: NoteCategory;
  is_pinned: boolean;
}

function selectAll() {
  return '*, note_checklist_items(*), note_photos(*)';
}

export async function fetchNotes(userId: string): Promise<Note[]> {
  if (!cloudEnabled) return (await allLocal('notes')).filter(n => n.user_id === userId && !n.deleted_at);
  const { data, error } = await supabase
    .from('notes')
    .select(selectAll())
    .eq('user_id', userId)
    .is('deleted_at', null)
    .order('is_pinned', { ascending: false })
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as unknown as Note[];
}

export async function createNote(userId: string, draft: Partial<NoteDraft>): Promise<Note> {
  if (!cloudEnabled) {
    const now = new Date().toISOString();
    const note: Note = { id: crypto.randomUUID(), user_id: userId, title:'', content:'', entry_date:dateKey(new Date()), tags:[], category:'plain', is_pinned:false, created_at:now, updated_at:now, deleted_at:null, note_checklist_items:[], note_photos:[], ...draft };
    await putLocal('notes',note.id,note); return note;
  }
  const { data, error } = await supabase
    .from('notes')
    .insert({ category:'plain', ...draft, user_id: userId })
    .select(selectAll())
    .single();
  if (error) throw error;
  return data as unknown as Note;
}

export async function updateNote(id: string, draft: Partial<NoteDraft>): Promise<Note> {
  if (!cloudEnabled) return changeLocalNote(id, n => ({...n,...draft}));
  const { data, error } = await supabase
    .from('notes')
    .update({ ...draft, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select(selectAll())
    .single();
  if (error) throw error;
  return data as unknown as Note;
}

export async function softDeleteNote(id: string): Promise<void> {
  if (!cloudEnabled) { await changeLocalNote(id,n => ({...n,deleted_at:new Date().toISOString()})); return; }
  const { error } = await supabase
    .from('notes')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

export async function addChecklistItem(
  noteId: string,
  label: string,
  position: number,
): Promise<ChecklistItem> {
  if (!cloudEnabled) { const item = {id:crypto.randomUUID(),note_id:noteId,label,position,is_done:false}; await changeLocalNote(noteId,n=>({...n,note_checklist_items:[...n.note_checklist_items,item]})); return item; }
  const { data, error } = await supabase
    .from('note_checklist_items')
    .insert({ note_id: noteId, label, position })
    .select('*')
    .single();
  if (error) throw error;
  return data as ChecklistItem;
}

export async function updateChecklistItem(id: string, patch: Partial<ChecklistItem>, noteId?: string) {
  if (!cloudEnabled && noteId) { await changeLocalNote(noteId,n=>({...n,note_checklist_items:n.note_checklist_items.map(i=>i.id===id?{...i,...patch}:i)})); return; }
  const { error } = await supabase
    .from('note_checklist_items')
    .update(patch)
    .eq('id', id);
  if (error) throw error;
}

export async function deleteChecklistItem(id: string, noteId?: string) {
  if (!cloudEnabled && noteId) { await changeLocalNote(noteId,n=>({...n,note_checklist_items:n.note_checklist_items.filter(i=>i.id!==id)})); return; }
  const { error } = await supabase.from('note_checklist_items').delete().eq('id', id);
  if (error) throw error;
}

export async function addPhotoRow(noteId: string, storagePath: string, position: number): Promise<NotePhoto> {
  if (!cloudEnabled) { const row = {id:crypto.randomUUID(),note_id:noteId,storage_path:storagePath,position}; await changeLocalNote(noteId,n=>({...n,note_photos:[...n.note_photos,row]})); return row; }
  const { data, error } = await supabase
    .from('note_photos')
    .insert({ note_id: noteId, storage_path: storagePath, position })
    .select('*')
    .single();
  if (error) throw error;
  return data as NotePhoto;
}

export async function deletePhotoRow(id: string, storagePath: string, noteId?: string) {
  if (!cloudEnabled && noteId) { await changeLocalNote(noteId,n=>({...n,note_photos:n.note_photos.filter(p=>p.id!==id)})); await deleteLocal('photos',storagePath); return; }
  const { error } = await supabase.storage.from('note-photos').remove([storagePath]);
  if (error) throw error;
  const { error: dbError } = await supabase.from('note_photos').delete().eq('id', id);
  if (dbError) throw dbError;
}

export async function uploadPhotoFile(userId: string, noteId: string, file: Blob, fileName: string) {
  const path = `${userId}/${noteId}/${crypto.randomUUID()}-${fileName.replace(/[^\w.\-]/g, '_')}`;
  if (!cloudEnabled) { await putLocal('photos',path,file); return path; }
  const { error } = await supabase.storage.from('note-photos').upload(path, file, {
    contentType: file.type || 'image/jpeg',
    upsert: false,
  });
  if (error) throw error;
  return path;
}
