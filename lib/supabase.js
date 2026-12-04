import { createClient } from '@supabase/supabase-js';
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://rchzdbjrzgqydlhiyywr.supabase.co';
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJjaHpkYmpyemdxeWRsaGl5eXdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4OTYyODYsImV4cCI6MjExMTQ3MjI4Nn0.iUoOHPEBhQbeZgc9RWmNosYL529d-XKfd3Mr3UdsL-M';
export const supabase=createClient(url,key);
