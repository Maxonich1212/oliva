// Edge-функция `push`: получает от pg_cron пачку созревших напоминаний вместе с подписками и рассылает их.
// Доступ к базе ей не нужен. Защита — заголовок x-cron-key. В настройках функции Verify JWT выключен.
// Шифрует web-push, а отправляет обычный fetch с ограничением по времени: через node:https ответ Apple подвисал.
import webpush from 'npm:web-push@3.6.7'

const VAPID_PUBLIC = 'BHXyfMkEBxVF0RrLs_MoMYMpfiqG85nNk8cVNlj9isp-kMdmPJeif9IikA4WpJt9389lP1UoXoanle4bSY-KFSA'

type Sub = { endpoint: string; keys: { p256dh: string; auth: string } }

async function send(sub: Sub, payload: string) {
  const d = webpush.generateRequestDetails(sub, payload, { TTL: 3600, urgency: 'high' })
  const r = await fetch(d.endpoint, { method: d.method, headers: d.headers as Record<string, string>, body: d.body, signal: AbortSignal.timeout(8000) })
  const text = r.ok ? '' : (await r.text()).slice(0, 120)
  if (r.ok) await r.body?.cancel()
  return { status: r.status, text }
}

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-key') !== Deno.env.get('CRON_KEY')) return new Response('forbidden', { status: 403 })
  webpush.setVapidDetails('https://maxonich1212.github.io/oliva/', VAPID_PUBLIC, Deno.env.get('VAPID_PRIVATE')!)
  const { items = [] } = await req.json().catch(() => ({}))
  let sent = 0
  const gone: string[] = []
  const errors: string[] = []
  await Promise.all(
    items.flatMap((it: { title: string; body: string; url: string; tag: string; subs?: Sub[] }) => {
      const payload = JSON.stringify({ title: it.title, body: it.body, url: it.url, tag: it.tag })
      return (it.subs || []).map(async (sub) => {
        try {
          const r = await send(sub, payload)
          if (r.status >= 200 && r.status < 300) sent++
          else if (r.status === 404 || r.status === 410) gone.push(sub.endpoint)
          else errors.push(`${r.status} ${r.text}`)
        } catch (e) {
          errors.push(String((e as Error).message || e).slice(0, 120))
        }
      })
    }),
  )
  return Response.json({ sent, gone, errors })
})
