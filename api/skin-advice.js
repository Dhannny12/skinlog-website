import OpenAI from 'openai';

const MODEL = process.env.OPENAI_MODEL || 'gpt-6.2-sol';
const client = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

// Best-effort per-instance rate limit. For larger public deployments, add a
// persistent rate limiter (for example, Vercel Firewall or a KV/Redis store).
const requestBuckets = new Map();
function isRateLimited(ip) {
  const now = Date.now();
  const current = requestBuckets.get(ip);
  if (!current || now - current.startedAt >= 60_000) {
    requestBuckets.set(ip, { startedAt: now, count: 1 });
    return false;
  }
  current.count += 1;
  return current.count > 8;
}

const json = (body, status = 200) => Response.json(body, { status });
const cleanText = (value, max = 500) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

export async function POST(request) {
  if (!client) {
    return json({ error: 'AI belum diaktifkan oleh pemilik website.' }, 503);
  }

  const ip = (request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
  if (isRateLimited(ip)) {
    return json({ error: 'Batas pertanyaan sementara tercapai. Coba lagi satu menit lagi.' }, 429);
  }

  const length = Number(request.headers.get('content-length') || 0);
  if (length > 24_000) return json({ error: 'Data permintaan terlalu besar.' }, 413);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Format permintaan tidak valid.' }, 400);
  }

  const question = cleanText(body?.question, 1200);
  if (!question) return json({ error: 'Pertanyaan tidak boleh kosong.' }, 400);

  const profile = body?.profile && typeof body.profile === 'object' ? body.profile : {};
  const plan = body?.plan && typeof body.plan === 'object' ? body.plan : {};
  const history = Array.isArray(body?.history) ? body.history.slice(-8) : [];

  const input = JSON.stringify({
    pertanyaan: question,
    profil_kulit: {
      jenis_kulit: cleanText(profile.skinType, 80) || null,
      sensitivitas: cleanText(profile.sensitivity, 80) || null,
      area_berminyak: cleanText(profile.oilArea, 80) || null,
      jenis_jerawat: cleanText(profile.acneType, 100) || null,
      masalah_kulit: Array.isArray(profile.concerns)
        ? profile.concerns.slice(0, 12).map(item => cleanText(item, 100))
        : [],
      target: cleanText(profile.skinGoal, 300) || null,
      produk_saat_ini: cleanText(profile.currentProducts, 500) || null,
      catatan_reaksi: cleanText(profile.skinNotes, 500) || null,
    },
    rencana_awal_website: {
      fokus: cleanText(plan.focus, 160) || null,
      bahan_aktif_opsional: cleanText(plan.active?.name, 160) || null,
      catatan: cleanText(plan.activeNote, 400) || null,
      kehati_hatian: cleanText(plan.caution, 500) || null,
    },
    percakapan_terakhir: history.map(item => ({
      role: item?.role === 'assistant' ? 'assistant' : 'user',
      content: cleanText(item?.content, 1200),
    })),
  });

  try {
    const response = await client.responses.create({
      model: MODEL,
      instructions: [
        'Kamu adalah asisten edukasi perawatan kulit dalam website SKINLOG. Jawab dalam bahasa Indonesia yang ramah, jelas, praktis, dan tidak menghakimi.',
        'Berikan informasi skincare umum, bukan diagnosis dan bukan pengganti dokter kulit. Jangan menyatakan bahwa kamu telah memeriksa atau mendiagnosis pengguna.',
        'Jadikan profil kulit sebagai konteks, bukan kepastian klinis. Bila informasi kurang, sebutkan batasannya dan sarankan pendekatan paling konservatif.',
        'Utamakan basic skincare: pembersih lembut, moisturizer, dan sunscreen broad-spectrum SPF 30 atau lebih pada pagi hari.',
        'Jangan menyarankan banyak bahan aktif dimulai sekaligus. Perkenalkan satu produk baru pada satu waktu dengan frekuensi rendah; berikan jeda dan perhatian pada patch test serta petunjuk label.',
        'Untuk sensitivitas tinggi atau iritasi aktif, sarankan rutinitas sederhana dan menunda exfoliant/retinoid/bahan aktif baru sampai kulit stabil.',
        'Untuk jerawat nodul/kistik, jerawat besar dan nyeri, jaringan parut, reaksi alergi berat, pembengkakan, infeksi, atau iritasi menetap, arahkan untuk evaluasi dokter kulit/tenaga kesehatan.',
        'Jangan meresepkan obat, dosis resep, atau menjanjikan hasil. Hindari diagnosis penyakit, dan hindari merekomendasikan prosedur invasif.',
        'Jelaskan urutan pemakaian, frekuensi awal yang konservatif, apa yang tidak boleh ditumpuk pada malam yang sama, dan kapan harus menghentikan produk bila relevan.',
        'Jangan meminta atau mengulang data pribadi yang tidak diperlukan. Jangan mengklaim terhubung dengan rekam medis atau melakukan pemeriksaan foto.',
      ].join(' '),
      input,
    });

    const answer = (response.output_text || '').trim();
    if (!answer) return json({ error: 'AI tidak menghasilkan jawaban. Silakan coba lagi.' }, 502);
    return json({ answer, model: MODEL });
  } catch (error) {
    console.error('OpenAI API error:', error?.message || error);
    return json({ error: 'Layanan AI sedang tidak tersedia. Coba lagi nanti.' }, 502);
  }
}
