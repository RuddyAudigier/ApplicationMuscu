/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DATA_BACKEND?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** E-mail de contact affiché dans la politique de confidentialité (facultatif). */
  readonly VITE_CONTACT_EMAIL?: string;
}
