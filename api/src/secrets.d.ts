/** Secrets, set with `wrangler secret put` (see wrangler.jsonc). Declared here because they are not in the config file. */
type Secrets = {
  SESSION_SECRET: string;
  OPENROUTER_API_KEY: string;
  STT_API_KEY: string;
  TTS_API_KEY: string;
  PICTURES_API_KEY: string;
  REVENUECAT_API_KEY: string;
};
interface Env extends Secrets {}
declare namespace Cloudflare {
  interface Env extends Secrets {}
}
