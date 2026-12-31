// Edge Function "ler-nota": recebe a foto de uma nota/cupom fiscal e devolve os dados da compra,
// lidos pelo Gemini. A chave do Gemini fica só aqui (secret GEMINI_API_KEY), nunca no app.
// Só responde a usuários logados: verify_jwt ligado + conferência do usuário em /auth/v1/user.

const MODELO = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite';
const CATEGORIAS = [
  'moradia', 'energia', 'agua', 'internet', 'contas', 'mercado', 'saude', 'educacao',
  'transporte', 'lazer', 'assinaturas', 'servicos', 'investimentos', 'outros',
];

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const PROMPT = `Você lê fotos de cupons e notas fiscais brasileiras (NFC-e, cupom fiscal, comprovante de cartão).
Extraia:
- estabelecimento: nome comercial do local (ex.: "Supermercado Bom Preço"), sem CNPJ nem endereço.
- total: valor TOTAL efetivamente pago, em reais, como número (use "VALOR A PAGAR"/"TOTAL" depois de descontos; nunca subtotal, troco, valor recebido ou preço de um item).
- data: data da compra no formato AAAA-MM-DD.
- categoria: uma destas: ${CATEGORIAS.join(', ')}.
- parcelas: número de parcelas se o comprovante indicar parcelamento no cartão; senão 1.
Se não tiver certeza de um campo, devolva null nele. Não invente valores.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ erro: 'Método inválido' }, 405);

  // A chave publicável do app é pública e o gateway a aceita; aqui exigimos um usuário logado de verdade.
  const auth = req.headers.get('Authorization') ?? '';
  const quem = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, {
    headers: { Authorization: auth, apikey: req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '' },
  });
  if (!quem.ok) return json({ erro: 'Faça login para usar esta função' }, 401);

  // Só quem já pertence a uma casa pode gastar a cota de IA (a regra de acesso do banco devolve só as casas do próprio usuário).
  const casa = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/membros?select=casa_id&limit=1`, {
    headers: { Authorization: auth, apikey: req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '' },
  });
  const membro = casa.ok ? await casa.json() : [];
  if (!Array.isArray(membro) || membro.length === 0) return json({ erro: 'Entre em uma casa para usar a leitura de nota' }, 403);

  const chave = Deno.env.get('GEMINI_API_KEY');
  if (!chave) return json({ erro: 'Chave do Gemini não configurada' }, 500);

  let imagem: string, mime: string;
  try {
    ({ imagem, mime } = await req.json());
  } catch {
    return json({ erro: 'Corpo inválido' }, 400);
  }
  if (typeof imagem !== 'string' || imagem.length < 100) return json({ erro: 'Imagem ausente' }, 400);
  if (imagem.length > 6_000_000) return json({ erro: 'Imagem muito grande' }, 413);
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) return json({ erro: 'Formato inválido' }, 400);

  const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave },
    body: JSON.stringify({
      contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: mime, data: imagem } }] }],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            estabelecimento: { type: 'STRING', nullable: true },
            total: { type: 'NUMBER', nullable: true },
            data: { type: 'STRING', nullable: true },
            categoria: { type: 'STRING', enum: CATEGORIAS, nullable: true },
            parcelas: { type: 'INTEGER', nullable: true },
          },
          required: ['estabelecimento', 'total', 'data', 'categoria', 'parcelas'],
        },
      },
    }),
  });

  if (!resp.ok) {
    const txt = await resp.text();
    console.error('Gemini', resp.status, txt.slice(0, 500));
    return json({ erro: resp.status === 429 ? 'Limite grátis do Gemini atingido, tente mais tarde' : 'Falha ao consultar o Gemini' }, 502);
  }

  try {
    const dados = await resp.json();
    const texto = dados?.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
    return json(JSON.parse(texto));
  } catch {
    return json({ erro: 'Resposta ilegível do Gemini' }, 502);
  }
});
