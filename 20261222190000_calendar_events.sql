CREATE TABLE IF NOT EXISTS public.calendar_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  title text NOT NULL CHECK (length(trim(title)) > 0),
  description text NOT NULL DEFAULT '',
  start_date date NOT NULL,
  end_date date NOT NULL,
  start_time time NOT NULL DEFAULT '09:00',
  end_time time NOT NULL DEFAULT '10:00',
  all_day boolean NOT NULL DEFAULT false,
  kind text NOT NULL DEFAULT 'event' CHECK (kind IN ('event','reminder')),
  color text NOT NULL DEFAULT '#545454' CHECK (color IN ('#303030','#545454','#575757','#757575','#969595','#ababab','#bfbfbf','#d1d1d1')),
  completed boolean NOT NULL DEFAULT false,
  CHECK (end_date >= start_date AND (all_day OR end_date > start_date OR end_time > start_time))
);
CREATE INDEX IF NOT EXISTS calendar_events_user_dates ON public.calendar_events(user_id,start_date,end_date);
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.calendar_events TO authenticated;
DROP POLICY IF EXISTS calendar_events_owner ON public.calendar_events;
CREATE POLICY calendar_events_owner ON public.calendar_events FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
