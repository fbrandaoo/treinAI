import { AISettings, ChatMessage, Question } from '../types';

export const DEFAULT_MODELS: Record<AISettings['provider'], string> = {
  gemini: 'gemini-2.5-flash',
  openai: 'gpt-4o-mini',
  anthropic: 'claude-3-5-sonnet-latest',
  custom: 'llama-3.3-70b-versatile',
};

export const DEFAULT_SYSTEM_PROMPT =
  'Você é o TreinAI, um assistente de estudos didático, paciente e objetivo. Ajude o estudante a entender os conceitos passo a passo, dê dicas de memorização, resolva dúvidas e incentive o raciocínio ativo em português do Brasil.';

interface RawModelMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

async function callAIProvider(
  settings: AISettings,
  messages: RawModelMessage[],
  jsonMode = false
): Promise<string> {
  const apiKey = settings.apiKey.trim();
  if (!apiKey) {
    throw new Error('Nenhuma chave de API configurada. Vá em Opções para conectar uma IA.');
  }

  const model = settings.model.trim() || DEFAULT_MODELS[settings.provider];

  if (settings.provider === 'gemini') {
    const systemMsg = messages.find((m) => m.role === 'system')?.content;
    const contents = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    const body: Record<string, unknown> = { contents };
    if (systemMsg) {
      body.systemInstruction = { parts: [{ text: systemMsg }] };
    }
    if (jsonMode) {
      body.generationConfig = { responseMimeType: 'application/json' };
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    );

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `Erro Gemini (${res.status})`);
    }
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Resposta vazia da API Gemini.');
    return text;
  }

  if (settings.provider === 'anthropic') {
    const systemMsg = messages.find((m) => m.role === 'system')?.content;
    const chatMsgs = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role, content: m.content }));

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        system: systemMsg || undefined,
        messages: chatMsgs,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `Erro Anthropic (${res.status})`);
    }
    const text = data?.content?.[0]?.text;
    if (!text) throw new Error('Resposta vazia da API Anthropic.');
    return text;
  }

  // OpenAI or Custom OpenAI-compatible
  const baseUrl =
    settings.provider === 'custom'
      ? settings.customBaseUrl.trim().replace(/\/+$/, '') || 'https://api.openai.com/v1'
      : 'https://api.openai.com/v1';

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `Erro API (${res.status})`);
  }
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error('Resposta vazia da API.');
  return text;
}

export async function sendChatMessage(
  settings: AISettings,
  history: ChatMessage[]
): Promise<string> {
  const systemContent = settings.systemPrompt.trim() || DEFAULT_SYSTEM_PROMPT;
  const messages: RawModelMessage[] = [
    { role: 'system', content: systemContent },
    ...history.map((m) => ({ role: m.role, content: m.content })),
  ];
  return callAIProvider(settings, messages);
}

export async function testAIConnection(settings: AISettings): Promise<string> {
  return callAIProvider(settings, [
    { role: 'user', content: 'Responda apenas com: "Conexão OK!"' },
  ]);
}

function extractJsonArray(raw: string): unknown[] {
  const cleaned = raw
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();
  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  const candidate = start !== -1 && end > start ? cleaned.slice(start, end + 1) : cleaned;

  try {
    const parsed = JSON.parse(candidate);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Fallback: remove trailing commas before ] or }
    const noTrailingCommas = candidate.replace(/,\s*([\]}])/g, '$1');
    try {
      const parsed = JSON.parse(noTrailingCommas);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // Fallback: recover individual complete JSON objects from a partially malformed/truncated array
      const recovered: unknown[] = [];
      let depth = 0;
      let inString = false;
      let escaped = false;
      let objStart = -1;

      for (let i = 0; i < noTrailingCommas.length; i++) {
        const ch = noTrailingCommas[i];
        if (escaped) {
          escaped = false;
          continue;
        }
        if (ch === '\\' && inString) {
          escaped = true;
          continue;
        }
        if (ch === '"') {
          inString = !inString;
          continue;
        }
        if (inString) continue;

        if (ch === '{') {
          if (depth === 0) objStart = i;
          depth++;
        } else if (ch === '}') {
          depth--;
          if (depth === 0 && objStart !== -1) {
            try {
              recovered.push(JSON.parse(noTrailingCommas.slice(objStart, i + 1)));
            } catch {
              // skip malformed object
            }
            objStart = -1;
          }
        }
      }

      if (recovered.length > 0) return recovered;
    }
  }

  throw new Error('A IA não retornou um JSON válido de questões. Tente gerar novamente.');
}

function normalizeQuestionList(
  items: unknown[],
  source: 'database' | 'ai',
  extra?: { examId?: string; examName?: string; topic?: string }
): Question[] {
  const letters: Array<'A' | 'B' | 'C' | 'D' | 'E'> = ['A', 'B', 'C', 'D', 'E'];

  return items
    .map((item, idx): Question | null => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const statement = String(obj.statement || obj.enunciado || '').trim();
      if (!statement) return null;

      const rawAlts = obj.alternatives || obj.alternativas;
      let alts: { letter: 'A' | 'B' | 'C' | 'D' | 'E'; text: string }[] = [];

      if (Array.isArray(rawAlts) && rawAlts.length === 5) {
        alts = rawAlts.map((a, i) => {
          if (typeof a === 'string') {
            return { letter: letters[i], text: a.replace(/^[A-E][).:\s]+/i, '').trim() };
          }
          const aObj = a as Record<string, unknown>;
          return {
            letter: letters[i],
            text: String(aObj.text || aObj.texto || '').trim(),
          };
        });
      } else if (rawAlts && typeof rawAlts === 'object') {
        const rec = rawAlts as Record<string, unknown>;
        alts = letters.map((l) => ({
          letter: l,
          text: String(rec[l] || rec[l.toLowerCase()] || '').trim(),
        }));
      }

      if (alts.length !== 5 || alts.some((a) => !a.text)) return null;

      const rawCorrect = String(obj.correctLetter || obj.gabarito || 'A')
        .trim()
        .toUpperCase()
        .slice(0, 1);
      const correctLetter = (letters.includes(rawCorrect as 'A' | 'B' | 'C' | 'D' | 'E')
        ? rawCorrect
        : 'A') as 'A' | 'B' | 'C' | 'D' | 'E';

      return {
        id: `${source}-${Date.now()}-${idx}`,
        examId: extra?.examId,
        examName: extra?.examName,
        topic: extra?.topic,
        source,
        statement,
        alternatives: alts,
        correctLetter,
        explanation: obj.explanation ? String(obj.explanation) : undefined,
      };
    })
    .filter((q): q is Question => q !== null);
}

export async function extractQuestionsWithAI(
  settings: AISettings,
  examText: string,
  answerKeyText: string,
  examId: string,
  examName: string,
  customPrompt?: string
): Promise<Question[]> {
  const extraInstruction = customPrompt?.trim()
    ? `\nINSTRUÇÕES EXCLUSIVAS DO USUÁRIO PARA AS QUESTÕES:\n${customPrompt.trim()}\n`
    : '';
  const prompt = `Você é um extrator preciso de questões de provas.
Analise o texto da PROVA e do GABARITO abaixo e extraia as questões reais presentes na prova, mantendo o enunciado fiel e garantindo exatamente 5 alternativas (A, B, C, D, E) para cada questão.
Se alguma questão da prova tiver menos de 5 alternativas ou estiver incompleta, complete ou adapte apenas o necessário para ter 5 alternativas (A-E) mantendo o conteúdo original da prova.
Cruze com o gabarito para definir "correctLetter".${extraInstruction}

Retorne EXCLUSIVAMENTE um array JSON válido neste formato:
[
  {
    "statement": "Enunciado da questão...",
    "alternatives": [
      {"letter": "A", "text": "Texto A"},
      {"letter": "B", "text": "Texto B"},
      {"letter": "C", "text": "Texto C"},
      {"letter": "D", "text": "Texto D"},
      {"letter": "E", "text": "Texto E"}
    ],
    "correctLetter": "C",
    "explanation": "Breve explicação do porquê a alternativa está correta"
  }
]

TEXTO DA PROVA:
${examText.slice(0, 28000)}

TEXTO DO GABARITO:
${answerKeyText ? answerKeyText.slice(0, 6000) : 'Não fornecido (identifique ou infira a resposta correta com base no conteúdo).'}`;

  const raw = await callAIProvider(
    settings,
    [
      { role: 'system', content: 'Responda apenas com JSON válido.' },
      { role: 'user', content: prompt },
    ],
    true
  );

  const parsed = extractJsonArray(raw);
  return normalizeQuestionList(parsed, 'database', { examId, examName });
}

export async function generateQuestionsWithAI(
  settings: AISettings,
  topic: string,
  count: number,
  difficulty: 'Fácil' | 'Médio' | 'Difícil'
): Promise<Question[]> {
  const behavior = settings.systemPrompt.trim() || DEFAULT_SYSTEM_PROMPT;
  const batchSize = 10;
  const allQuestions: Question[] = [];
  let remaining = count;
  let batchIndex = 0;

  while (remaining > 0) {
    const currentCount = Math.min(batchSize, remaining);
    const avoidNote =
      allQuestions.length > 0
        ? `\nEvite repetir os mesmos enunciados já gerados (lote ${batchIndex + 1}).`
        : '';

    const prompt = `Gere ${currentCount} questões inéditas de múltipla escolha sobre o tema: "${topic}".
Nível de dificuldade: ${difficulty}.${avoidNote}
Cada questão deve ter enunciado claro e exatamente 5 alternativas (A, B, C, D, E), com apenas 1 alternativa correta e uma breve explicação.
Importante: escape corretamente quaisquer aspas duplas dentro dos textos para manter o JSON válido.

Retorne EXCLUSIVAMENTE um array JSON válido neste formato:
[
  {
    "statement": "Enunciado...",
    "alternatives": [
      {"letter": "A", "text": "..."},
      {"letter": "B", "text": "..."},
      {"letter": "C", "text": "..."},
      {"letter": "D", "text": "..."},
      {"letter": "E", "text": "..."}
    ],
    "correctLetter": "B",
    "explanation": "Explicação concisa..."
  }
]`;

    const raw = await callAIProvider(
      settings,
      [
        { role: 'system', content: `${behavior}\nResponda apenas com JSON válido.` },
        { role: 'user', content: prompt },
      ],
      true
    );

    const parsed = extractJsonArray(raw);
    const normalized = normalizeQuestionList(parsed, 'ai', { topic }).map((q, idx) => ({
      ...q,
      id: `ai-${Date.now()}-${batchIndex}-${idx}`,
    }));
    allQuestions.push(...normalized);
    remaining -= currentCount;
    batchIndex++;
  }

  return allQuestions.slice(0, count);
}
