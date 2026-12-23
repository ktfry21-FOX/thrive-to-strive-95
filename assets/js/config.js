/* Thrive To Strive 95 — public runtime config.
   Safe to commit: the Supabase publishable key is a public client key.
   NEVER put a service_role or secret key here.
   The tracker data lives in Supabase. Only the master account can read or write it. */
window.TTS95_CONFIG = {
  supabaseUrl: 'https://jninupehpmjsdthmzalh.supabase.co',
  supabaseAnonKey: 'sb_publishable_1yyz-Jbz5WGa2YlBdZnJhw_55rs-c0W',
  masterEmail: 'ktfry21@gmail.com',
  table: 'tts95_state',
  snapshotTable: 'tts95_snapshots',
  stateId: 'building-1195'
};
