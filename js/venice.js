// Cliente de Venice. La clave la da la app en cada petición y solo viaja en la cabecera Authorization.
const BASE = 'https://api.venice.ai/api/v1';
const MESSAGES = {
  key: 'Venice no acepta la clave. Revísala en «Modelos y clave».',
  balance: 'No queda saldo en Venice, o la clave ha llegado a su límite de gasto.',
  forbidden: 'Tu clave no tiene permiso para usar este modelo.',
  expired: 'Venice ya no guarda esta pieza.',
  content: 'Venice ha rechazado esta descripción. Prueba con otras palabras.',
  limit: 'Demasiadas peticiones seguidas. Espera un momento.',
  busy: 'Venice está saturado. Prueba dentro de un minuto.',
  server: 'Venice no ha podido crear la pieza.',
  network: 'No hay conexión con Venice.',
  request: 'Venice no ha aceptado la petición.',
  slow: 'Venice está tardando más de lo normal. La pieza sigue en marcha y la recogeré cuando vuelvas a abrir la app.',
  silent: 'Este modelo no contesta. Prueba otra vez o elige otro.',
  answer: 'El modelo de texto ha dado una respuesta que no entiendo. Prueba otra vez o elige otro.',
};
const BY_STATUS = { 400: 'request', 401: 'key', 402: 'balance', 403: 'forbidden', 404: 'expired', 408: 'busy', 422: 'content', 429: 'limit', 502: 'busy', 503: 'busy', 504: 'busy' };
export class VeniceError extends Error { constructor(kind, detail) { super(detail ? `${MESSAGES[kind]} (${detail})` : MESSAGES[kind]); this.name = 'VeniceError'; this.kind = kind; } }

export function createVenice({ getKey, fetch = (...a) => globalThis.fetch(...a), wait = ms => new Promise(r => setTimeout(r, ms)) }) {
  const prices = new Map(), lists = {};
  async function call(path, { body, needsKey = true, timeout } = {}) {
    const key = getKey(); if (needsKey && !key) throw new VeniceError('key'); let r;
    try { r = await fetch(BASE + path, { method: body ? 'POST' : 'GET', signal: timeout && AbortSignal.timeout?.(timeout), headers: { ...(key && { Authorization: `Bearer ${key}` }), ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) }); }
    catch (e) { throw new VeniceError(e.name === 'TimeoutError' ? 'silent' : 'network'); }
    if (r.ok) return r;
    const kind = BY_STATUS[r.status] ?? 'server', detail = kind === 'request' ? await r.json().then(b => typeof b.error === 'string' ? b.error : b.error?.message, () => undefined) : undefined;
    throw new VeniceError(kind, detail);
  }
  return {
    /** Lo que Venice ofrece hoy. type: 'text' o 'music'. */
    async models(type) { return lists[type] ??= (await (await call(`/models?type=${type}`, { needsKey: false, timeout: 20000 })).json()).data.map(({ id, created, model_spec }) => ({ id, created, ...model_spec })); },
    /** Precio exacto en dólares, o null si no se puede saber. */
    async quote(body) { const id = JSON.stringify(body); if (!prices.has(id)) try { const { quote } = await (await call('/audio/quote', { body, needsKey: false, timeout: 15000 })).json(); if (!(quote > 0)) return null; prices.set(id, quote); } catch { return null; } return prices.get(id); },
    /** Encarga una pieza. Se cobra aquí: nunca se reintenta. */
    async queue(body) { const { queue_id } = await (await call('/audio/queue', { body })).json(); return { model: body.model, queue_id }; },
    /** Espera la pieza. Un corte de red no la da por perdida: ya está pagada. */
    async collect({ model, queue_id }, onProgress, tries = 240) {
      for (let i = 0, bad = 0; i < tries; i++) {
        try {
          const r = await call('/audio/retrieve', { body: { model, queue_id } }), mime = r.headers.get('content-type') ?? '';
          if (!mime.includes('json')) return { bytes: await r.arrayBuffer(), mime: mime.split(';')[0] };
          const s = await r.json(); bad = 0; if (/fail|error/i.test(s.status ?? '')) throw new VeniceError('content');
          onProgress?.(s);
        } catch (e) { if (e.kind === 'server' && ++bad < 4) { /* tropiezo pasajero */ } else if (!['network', 'limit', 'busy', 'silent'].includes(e.kind)) throw e; }
        await wait(2500);
      }
      throw new VeniceError('slow');
    },
    async finish({ model, queue_id }) { try { await call('/audio/complete', { body: { model, queue_id } }); } catch { /* caduca solo */ } },
    /** Pregunta a un modelo de texto y devuelve un objeto con la forma de `schema`. */
    async ask(model, system, schema, text, { room = 700, time = 25000 } = {}) {
      const c = model.capabilities ?? {}, effort = c.reasoningEffortOptions?.find(e => e === 'none' || e === 'low'), thinks = c.supportsReasoning && effort !== 'none';
      const r = await call('/chat/completions', { timeout: thinks ? time + 35000 : time, body: { model: model.id, max_completion_tokens: thinks ? room + 4300 : room, ...(effort && c.supportsReasoning && { reasoning_effort: effort }), response_format: { type: 'json_schema', json_schema: { name: 'plan', strict: true, schema } }, venice_parameters: { include_venice_system_prompt: false, strip_thinking_response: true }, messages: [{ role: 'system', content: system }, { role: 'user', content: text }] } });
      const said = (await r.json()).choices?.[0]?.message?.content ?? ''; try { return JSON.parse(said.slice(said.indexOf('{'), said.lastIndexOf('}') + 1)); } catch { throw new VeniceError('answer'); }
    },
    /** Una frase en voz alta. Se cobra al pedirla: solo se repite si Venice dice que no la ha atendido. */
    async speak(body, tries = 3) { for (let i = 1; ; i++) try { return await (await call('/audio/speech', { body, timeout: 120000 })).arrayBuffer(); } catch (e) { if (!['limit', 'busy'].includes(e.kind) || i >= tries) throw e; await wait(4000 * i); } },
    async balance() { const { data } = await (await call('/api_keys/rate_limits', { timeout: 15000 })).json(), b = data?.balances ?? {}; return { usd: (b.USD ?? 0) + (b.BUNDLED_CREDITS ?? 0), diem: b.DIEM ?? 0, allowed: data?.accessPermitted !== false }; },
  };
}
