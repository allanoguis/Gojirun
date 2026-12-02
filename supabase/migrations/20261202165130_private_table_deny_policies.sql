CREATE POLICY "Private table: users deny browser access"
ON public.users
FOR ALL
TO anon, authenticated
USING (false)
WITH CHECK (false);

CREATE POLICY "Private table: identity links deny browser access"
ON public.auth_identity_links
FOR ALL
TO anon, authenticated
USING (false)
WITH CHECK (false);

CREATE POLICY "Private table: games deny browser access"
ON public.games
FOR ALL
TO anon, authenticated
USING (false)
WITH CHECK (false);
