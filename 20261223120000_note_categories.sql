-- Existing notes keep their content and relationships. Infer a useful initial category.
alter table public.notes add column if not exists category text;
update public.notes n set category = case
  when exists (select 1 from public.note_checklist_items c where c.note_id=n.id) then 'checklist'
  when exists (select 1 from public.note_photos p where p.note_id=n.id) then 'photo'
  when n.is_pinned then 'journal' else 'plain' end
where category is null;
alter table public.notes alter column category set default 'plain';
alter table public.notes alter column category set not null;
alter table public.notes drop constraint if exists notes_category_check;
alter table public.notes add constraint notes_category_check check (category in ('plain','checklist','photo','journal'));
