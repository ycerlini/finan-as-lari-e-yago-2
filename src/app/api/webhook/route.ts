import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { sendNotification } from 'web-push';
import { parseAmountCents, parseDate, parseMethod, brl } from '@/lib/format';

export const runtime = 'nodejs';

const reply = (status: number, mensagem: string, extra: object = {}) =>
  Response.json({ ok: status < 300, mensagem, ...extra }, { status });

export async function POST(req: Request) {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim();
  if (!token) return reply(401, 'Falta o token no cabeçalho Authorization');

  const raw = await req.text();
  if (raw.length > 4000) return reply(413, 'Corpo grande demais');
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
    if (!body || typeof body !== 'object') throw new Error();
  } catch {
    return reply(400, 'JSON inválido');
  }
  const text = (k: string) => (body[k] == null ? null : String(body[k]).trim() || null);

  const amount = parseAmountCents(body.valor);
  if (!amount) return reply(422, `Valor não reconhecido: ${String(body.valor)}`);
  const method = parseMethod(text('meio'));
  if (method === undefined) return reply(422, 'meio deve ser credito, debito, voucher_va, voucher_vr ou pix');

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) return reply(500, 'Servidor sem as variáveis do Supabase');
  const db = createClient(url, secret, { auth: { persistSession: false } });

  const description = text('descricao') ?? text('estabelecimento') ?? 'Compra';
  const { data, error } = await db.rpc('ingest_transaction', {
    p_token_hash: createHash('sha256').update(token).digest('hex'),
    p_amount_cents: amount,
    p_description: description,
    p_method: method,
    p_occurred_at: parseDate(text('data')).toISOString(),
    p_card: text('cartao'),
    p_who: text('quem'),
    p_external_id: text('id'),
  });
  if (error) {
    console.error('ingest_transaction', error.message);
    return reply(500, 'Não foi possível registrar');
  }
  if (data.status === 'unauthorized') return reply(401, 'Token inválido');
  if (data.status === 'rate_limited') return reply(429, 'Muitos envios, espere um minuto');
  if (data.status === 'duplicate') return reply(200, 'Já estava registrado');
  if (data.status === 'no_account') return reply(422, `Cadastre no app uma conta para "${data.method}"`);

  const message = `${brl(amount)} em ${description} (${data.account})`;
  // O push é um extra: se falhar, o lançamento já está salvo.
  await notify(db, data.household_id, `${data.who} gastou`, message).catch((e) => console.error('push', e));
  return reply(201, `Registrado: ${message}`, { id: data.id });
}

async function notify(db: ReturnType<typeof createClient<any>>, household: string, title: string, body: string) {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return;
  const vapidDetails = { subject: process.env.VAPID_SUBJECT || 'mailto:voce@example.com', publicKey, privateKey };
  const { data } = await db.from('push_subscriptions').select('endpoint,p256dh,auth').eq('household_id', household);
  await Promise.all(
    (data ?? []).map(async (s: any) => {
      try {
        await sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title, body, url: '/extrato' }),
          { TTL: 3600, timeout: 5000, vapidDetails },
        );
      } catch (e: any) {
        if (e?.statusCode === 404 || e?.statusCode === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
        else console.error('push', e?.statusCode ?? e?.message);
      }
    }),
  );
}
