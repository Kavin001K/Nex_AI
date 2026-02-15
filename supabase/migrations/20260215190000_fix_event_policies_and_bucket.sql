-- 1. Create event-images bucket
INSERT INTO storage.buckets (id, name, public) 
VALUES ('event-images', 'event-images', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Storage Policies for event-images
CREATE POLICY "Public Read Event Images" ON storage.objects FOR SELECT 
USING ( bucket_id = 'event-images' );

CREATE POLICY "Authenticated Upload Event Images" ON storage.objects FOR INSERT 
WITH CHECK ( bucket_id = 'event-images' AND auth.role() = 'authenticated' );

CREATE POLICY "Owner Update Event Images" ON storage.objects FOR UPDATE 
USING ( bucket_id = 'event-images' AND auth.uid() = owner );

CREATE POLICY "Owner Delete Event Images" ON storage.objects FOR DELETE 
USING ( bucket_id = 'event-images' AND auth.uid() = owner );


-- 3. RLS Policies for Events
-- Allow anyone to view published events (or all events for now)
DROP POLICY IF EXISTS "Public View Events" ON public.events;
CREATE POLICY "Public View Events" ON public.events FOR SELECT USING (true);

-- Allow authenticated users to create events
DROP POLICY IF EXISTS "Authenticated Create Events" ON public.events;
CREATE POLICY "Authenticated Create Events" ON public.events FOR INSERT 
WITH CHECK ( auth.role() = 'authenticated' );

-- Allow organizer to update their events (policy for ALL includes UPDATE, DELETE)
DROP POLICY IF EXISTS "Organizer Manage Events" ON public.events;
CREATE POLICY "Organizer Manage Events" ON public.events FOR ALL 
USING ( organizer_id = auth.uid() );


-- 4. RLS Policies for Event Registrations
-- Users can view their own registrations, Organizers can view registrations for their events
DROP POLICY IF EXISTS "View Registrations" ON public.event_registrations;
CREATE POLICY "View Registrations" ON public.event_registrations FOR SELECT 
USING ( 
    user_id = auth.uid() OR 
    EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_id AND e.organizer_id = auth.uid())
);

-- Users can create a registration for themselves
DROP POLICY IF EXISTS "Create Registration" ON public.event_registrations;
CREATE POLICY "Create Registration" ON public.event_registrations FOR INSERT 
WITH CHECK ( user_id = auth.uid() );

-- Users can update their own status, organizers can update status
DROP POLICY IF EXISTS "Update Registration" ON public.event_registrations;
CREATE POLICY "Update Registration" ON public.event_registrations FOR UPDATE 
USING ( 
    user_id = auth.uid() OR 
    EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_id AND e.organizer_id = auth.uid())
);


-- 5. RLS Policies for Event Applications
-- Similar to registrations
DROP POLICY IF EXISTS "View Applications" ON public.event_applications;
CREATE POLICY "View Applications" ON public.event_applications FOR SELECT 
USING ( 
    user_id = auth.uid() OR 
    EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_id AND e.organizer_id = auth.uid())
);

DROP POLICY IF EXISTS "Create Application" ON public.event_applications;
CREATE POLICY "Create Application" ON public.event_applications FOR INSERT 
WITH CHECK ( user_id = auth.uid() );

DROP POLICY IF EXISTS "Update Application" ON public.event_applications;
CREATE POLICY "Update Application" ON public.event_applications FOR UPDATE 
USING ( 
    user_id = auth.uid() OR 
    EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_id AND e.organizer_id = auth.uid())
);

-- 6. Reload Schema Cache
NOTIFY pgrst, 'reload schema';
