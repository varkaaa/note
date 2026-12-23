import { allLocal, getLocal } from './local';
import { supabase } from './supabase';

// Explicit one-way copy from this browser into the authenticated account.
// IDs remain stable, so retrying does not duplicate records or overwrite cloud edits.
export async function localDataCount() {
  const [notes,events]=await Promise.all([allLocal('notes'),allLocal('events')]);
  return notes.filter(n=>!n.deleted_at&&n.user_id==='local').length+events.filter(e=>e.user_id==='local').length;
}
export async function copyLocalToCloud(userId:string) {
  const [notes,events]=await Promise.all([allLocal('notes'),allLocal('events')]);
  for(const n of notes.filter(n=>n.user_id==='local'&&!n.deleted_at)) {
    const {note_checklist_items:items,note_photos:photos,...meta}=n;
    const {error}=await supabase.from('notes').upsert({...meta,user_id:userId},{onConflict:'id',ignoreDuplicates:true});
    if(error)throw error;
    const existing=await supabase.from('notes').select('id,deleted_at').eq('id',n.id).eq('user_id',userId).maybeSingle();
    if(existing.error)throw existing.error;
    if(!existing.data||existing.data.deleted_at)continue;
    for(const item of items){const result=await supabase.from('note_checklist_items').upsert({...item,user_id:userId},{onConflict:'id',ignoreDuplicates:true});if(result.error)throw result.error;}
    for(const photo of photos){const existingPhoto=await supabase.from('note_photos').select('id').eq('id',photo.id).maybeSingle();if(existingPhoto.error)throw existingPhoto.error;if(existingPhoto.data)continue;const blob=await getLocal('photos',photo.storage_path);if(!blob)throw Error('Local photo missing');const path=`${userId}/${n.id}/${photo.storage_path.split('/').pop()}`;const upload=await supabase.storage.from('note-photos').upload(path,blob,{contentType:blob.type||'image/jpeg',upsert:true});if(upload.error)throw upload.error;const row=await supabase.from('note_photos').upsert({...photo,user_id:userId,storage_path:path},{onConflict:'id',ignoreDuplicates:true});if(row.error)throw row.error;}
  }
  for(const event of events.filter(e=>e.user_id==='local')){const {error}=await supabase.from('calendar_events').upsert({...event,user_id:userId},{onConflict:'id',ignoreDuplicates:true});if(error)throw error;}
}
