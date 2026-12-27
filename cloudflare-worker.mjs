// Entrypoint do Worker na Cloudflare.
//
// O OpenNext gera `.open-next/worker.js` com o handler HTTP. Este wrapper
// reexporta esse handler (e as Durable Objects do cache/fila do OpenNext) e
// acrescenta o evento `scheduled` para o Cron Trigger chamar /api/cron.
// Em `wrangler dev`/`next dev` o build do OpenNext precisa existir antes.
import worker from "./.open-next/worker.js";

export {
  DOQueueHandler,
  DOShardedTagCache,
  BucketCachePurge,
} from "./.open-next/worker.js";

async function runCron(env) {
  const base = String(env.SITE_URL || "https://harunaturais.com.br").replace(/\/+$/, "");
  const headers = { Accept: "application/json", "Content-Type": "application/json" };
  const secret = String(env.CRON_SECRET || "").trim();
  if (secret) headers["x-cron-secret"] = secret;
  const request = new Request(`${base}/api/cron`, {
    method: "POST",
    headers,
    body: "{}",
  });
  const response = env.WORKER_SELF_REFERENCE
    ? await env.WORKER_SELF_REFERENCE.fetch(request)
    : await fetch(request);
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Cron /api/cron falhou (${response.status}): ${text.slice(0, 200)}`);
  }
  return text;
}

const entrypoint = {
  fetch(request, env, ctx) {
    return worker.fetch(request, env, ctx);
  },
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(
      runCron(env).catch((error) => {
        console.error("Cron de e-mails falhou:", error instanceof Error ? error.message : error);
        throw error;
      }),
    );
  },
};

export default entrypoint;
