-- Merge the semester snapshot atomically. Preserve IDs and attendance on matching date/slot/subject.
CREATE OR REPLACE FUNCTION public.note_sync_polytech(feed_key text, entries jsonb, window_start date, window_end date)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE owner uuid := auth.uid();
BEGIN
 IF owner IS NULL OR feed_key !~ '^[a-f0-9]{64}$' OR jsonb_typeof(entries) <> 'array' OR jsonb_array_length(entries) NOT BETWEEN 1 AND 5000 OR window_start IS NULL OR window_end IS NULL OR window_end < window_start THEN RAISE EXCEPTION 'Invalid feed'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(owner::text,0));
 UPDATE public.calendar_events SET cancelled=true WHERE user_id=owner AND source_key IS NOT NULL AND
 (source_key<>feed_key OR (start_date BETWEEN window_start AND window_end AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(entries) x WHERE x->>'external_key'=calendar_events.external_key)));
 INSERT INTO public.calendar_events(user_id,source_key,external_key,title,description,room,teacher,class_number,start_date,end_date,start_time,end_time,all_day,kind,color,cancelled)
 SELECT owner,feed_key,x->>'external_key',x->'draft'->>'title',x->'draft'->>'description',x->'draft'->>'room',x->'draft'->>'teacher',
 (x->'draft'->>'class_number')::integer,(x->'draft'->>'start_date')::date,(x->'draft'->>'end_date')::date,(x->'draft'->>'start_time')::time,(x->'draft'->>'end_time')::time,
 false,'class','#3A6090',false FROM jsonb_array_elements(entries) x
 ON CONFLICT (user_id,source_key,external_key) WHERE source_key IS NOT NULL AND external_key IS NOT NULL DO UPDATE SET
 title=EXCLUDED.title,description=EXCLUDED.description,room=EXCLUDED.room,teacher=EXCLUDED.teacher,class_number=EXCLUDED.class_number,start_date=EXCLUDED.start_date,end_date=EXCLUDED.end_date,
 start_time=EXCLUDED.start_time,end_time=EXCLUDED.end_time,all_day=EXCLUDED.all_day,cancelled=false;
 RETURN jsonb_array_length(entries);
END $$;
REVOKE ALL ON FUNCTION public.note_sync_polytech(text,jsonb,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.note_sync_polytech(text,jsonb,date,date) TO authenticated;
