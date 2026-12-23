-- Apply after the original calendar migration. Old events and IDs remain intact.
ALTER TABLE public.calendar_events DROP CONSTRAINT IF EXISTS calendar_events_kind_check;
ALTER TABLE public.calendar_events ADD CONSTRAINT calendar_events_kind_check CHECK (kind IN ('event','reminder','class'));
ALTER TABLE public.calendar_events DROP CONSTRAINT IF EXISTS calendar_events_color_check;
ALTER TABLE public.calendar_events ADD CONSTRAINT calendar_events_color_check CHECK (color ~ '^#[0-9A-Fa-f]{6}$');
ALTER TABLE public.calendar_events ALTER COLUMN color SET DEFAULT '#162848';
ALTER TABLE public.calendar_events ADD COLUMN IF NOT EXISTS class_number integer CHECK (class_number > 0),
 ADD COLUMN IF NOT EXISTS room text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS teacher text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS repeat_mode text NOT NULL DEFAULT 'none' CHECK (repeat_mode IN ('none','weekly','even','odd')),
 ADD COLUMN IF NOT EXISTS repeat_days integer[] NOT NULL DEFAULT '{}', ADD COLUMN IF NOT EXISTS repeat_until date,
 ADD COLUMN IF NOT EXISTS attendance jsonb NOT NULL DEFAULT '{}',
 ADD COLUMN IF NOT EXISTS source_key text, ADD COLUMN IF NOT EXISTS external_key text,
 ADD COLUMN IF NOT EXISTS cancelled boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS calendar_external_identity ON public.calendar_events(user_id,source_key,external_key) WHERE source_key IS NOT NULL AND external_key IS NOT NULL;
CREATE OR REPLACE FUNCTION public.note_mark_attendance(event_id uuid, occurrence_key text, new_status text)
RETURNS public.calendar_events LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE updated public.calendar_events;
BEGIN
 IF new_status NOT IN ('unmarked','present','absent') OR occurrence_key !~ '^(imported|single|[0-9]{4}-[0-9]{2}-[0-9]{2})$' THEN RAISE EXCEPTION 'Invalid attendance'; END IF;
 UPDATE public.calendar_events SET attendance=jsonb_set(attendance,ARRAY[occurrence_key],to_jsonb(new_status),true)
 WHERE id=event_id AND user_id=auth.uid() AND kind='class' RETURNING * INTO updated;
 IF NOT FOUND THEN RAISE EXCEPTION 'Class not found'; END IF;
 RETURN updated;
END $$;
REVOKE ALL ON FUNCTION public.note_mark_attendance(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.note_mark_attendance(uuid,text,text) TO authenticated;

-- Whole snapshot is merged atomically; attendance is deliberately not updated.
CREATE OR REPLACE FUNCTION public.note_sync_schedule(feed_key text, entries jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE owner uuid := auth.uid();
BEGIN
 IF owner IS NULL OR feed_key !~ '^[a-f0-9]{64}$' OR jsonb_typeof(entries) <> 'array' OR jsonb_array_length(entries)>5000 THEN RAISE EXCEPTION 'Invalid feed'; END IF;
 -- Serialize simultaneous imports for the same account.
 PERFORM pg_advisory_xact_lock(hashtextextended(owner::text,0));
 UPDATE public.calendar_events SET cancelled=true WHERE user_id=owner AND source_key IS NOT NULL AND
 (source_key<>feed_key OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(entries) x WHERE x->>'external_key'=calendar_events.external_key));
 INSERT INTO public.calendar_events(user_id,source_key,external_key,title,description,room,teacher,start_date,end_date,start_time,end_time,all_day,kind,color,cancelled)
 SELECT owner,feed_key,x->>'external_key',x->'draft'->>'title',x->'draft'->>'description',x->'draft'->>'room',x->'draft'->>'teacher',
 (x->'draft'->>'start_date')::date,(x->'draft'->>'end_date')::date,(x->'draft'->>'start_time')::time,(x->'draft'->>'end_time')::time,
 (x->'draft'->>'all_day')::boolean,'class','#3A6090',false FROM jsonb_array_elements(entries) x
 ON CONFLICT (user_id,source_key,external_key) WHERE source_key IS NOT NULL AND external_key IS NOT NULL DO UPDATE SET
 title=EXCLUDED.title,description=EXCLUDED.description,room=EXCLUDED.room,teacher=EXCLUDED.teacher,start_date=EXCLUDED.start_date,end_date=EXCLUDED.end_date,
 start_time=EXCLUDED.start_time,end_time=EXCLUDED.end_time,all_day=EXCLUDED.all_day,cancelled=false;
 RETURN jsonb_array_length(entries);
END $$;
REVOKE ALL ON FUNCTION public.note_sync_schedule(text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.note_sync_schedule(text,jsonb) TO authenticated;
