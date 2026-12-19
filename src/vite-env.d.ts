/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_CLUB_PASSWORD?: string;
  readonly VITE_DOWNLOAD_APK_URL?: string;
  readonly VITE_DOWNLOAD_EXE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
