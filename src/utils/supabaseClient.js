import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Clave pública ("publishable key"), diseñada para vivir en el frontend —
// la autorización real la sigue haciendo el backend verificando el JWT.
const SUPABASE_URL = 'https://rhgymimvcctdtprvsjrh.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_x-YZo6LtEpIR7IhQ53aiRw_6ebIeSZx';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

export async function getSession() {
   const { data } = await supabase.auth.getSession();
   return data.session;
}

export async function getAccessToken() {
   const session = await getSession();
   return session?.access_token || null;
}
