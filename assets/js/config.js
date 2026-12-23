/* Thrive To Strive 95 — public runtime config.
   Safe to commit: the Supabase anon key is a public client key. NEVER put a service_role key here.
   Leave both values empty to run fully local (browser save + OneDrive folder backup).
   After you create the Supabase project, run supabase/schema.sql, then paste the Project URL and anon key here. */
window.TTS95_CONFIG = {
  supabaseUrl: '',
  supabaseAnonKey: '',
  table: 'tts95_state',
  snapshotTable: 'tts95_snapshots',
  stateId: 'building-1195'
};
