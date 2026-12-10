/// <reference types="vite/client" />

interface ImportMetaEnv {
    readonly VITE_SUPABASE_URL?: string;
    readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}

/** package.json "version", inlined at build time by vite.config.ts. */
declare const __APP_VERSION__: string;

interface ImportMeta {
    readonly env: ImportMetaEnv;
}
