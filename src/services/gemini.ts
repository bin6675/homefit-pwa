import { DEFAULT_GEMINI_MODEL, normalizeGeminiModel } from './storage';

export interface AnalyzedMealItem {
  name: string;
  calories: number;
  comment: string;
}

async function requestGeminiAnalysis(
  trimmedInput: string,
  trimmedKey: string,
  modelId: string,
): Promise<Response> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    modelId,
  )}:generateContent?key=${encodeURIComponent(trimmedKey)}`;

  const systemInstruction =
    '당신은 한국 식단에 정통한 영양사 AI입니다. 사용자가 자연어로 입력한 음식 목록을 분석해 각 항목별 음식명(분량 포함), 현실적인 추정 칼로리(정수 kcal), 그리고 35자 이내의 실용적인 한국어 한 줄 영양 코멘트를 JSON 형식으로만 반환하세요.';

  const prompt = `다음 식사 내용을 항목별로 분석해 주세요:\n"${trimmedInput}"`;

  return fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      system_instruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            items: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  name: { type: 'STRING' },
                  calories: { type: 'INTEGER' },
                  comment: { type: 'STRING' },
                },
                required: ['name', 'calories', 'comment'],
              },
            },
          },
          required: ['items'],
        },
      },
    }),
  });
}

export async function analyzeMealWithGemini(
  inputText: string,
  apiKey: string,
  model: string = DEFAULT_GEMINI_MODEL,
): Promise<AnalyzedMealItem[]> {
  const trimmedInput = inputText.trim();
  const trimmedKey = apiKey.trim();

  if (!trimmedKey) {
    throw new Error('Gemini API 키가 설정되어 있지 않습니다. 우측 상단 ⚙️ 설정에서 API 키를 입력해 주세요.');
  }
  if (!trimmedInput) {
    throw new Error('분석할 음식 내용을 입력해 주세요.');
  }

  const targetModel = normalizeGeminiModel(model);
  let response = await requestGeminiAnalysis(trimmedInput, trimmedKey, targetModel);

  // If a custom or older model returns 404, automatically retry with DEFAULT_GEMINI_MODEL
  if (response.status === 404 && targetModel !== DEFAULT_GEMINI_MODEL) {
    response = await requestGeminiAnalysis(trimmedInput, trimmedKey, DEFAULT_GEMINI_MODEL);
  }

  if (!response.ok) {
    let detail = '';
    try {
      const errBody = (await response.json()) as { error?: { message?: string } };
      detail = errBody?.error?.message || '';
    } catch {
      // Ignore parse error
    }
    if (response.status === 400 || response.status === 403) {
      throw new Error(`Gemini API 인증/요청 오류 (${response.status}): API 키를 확인해 주세요. ${detail}`);
    }
    if (response.status === 429) {
      throw new Error('Gemini API 호출 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.');
    }
    throw new Error(`Gemini API 호출 실패 (${response.status}): ${detail || '네트워크 상태를 확인해 주세요.'}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };

  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('AI 응답이 비어 있습니다. 다시 시도해 주세요.');
  }

  let parsed: { items?: AnalyzedMealItem[] };
  try {
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    parsed = JSON.parse(cleaned) as { items?: AnalyzedMealItem[] };
  } catch {
    throw new Error('AI 응답 JSON 파싱에 실패했습니다. 조금 더 간단히 입력해 보세요.');
  }

  const items = (parsed.items ?? [])
    .filter((item) => item && typeof item.name === 'string' && item.name.trim().length > 0)
    .map((item) => ({
      name: item.name.trim(),
      calories: Math.max(0, Math.round(Number(item.calories) || 0)),
      comment: typeof item.comment === 'string' ? item.comment.trim() : '',
    }));

  if (items.length === 0) {
    throw new Error('인식된 음식 항목이 없습니다. 예: "닭가슴살 150g, 현미밥 반공기"');
  }

  return items;
}
