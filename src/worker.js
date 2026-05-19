const GROUPS = [
  {
    key: 'clarification',
    title: '问题澄清',
    description: 'AI 搜索系统可能先确认用户真正想问的边界、前提与目标。'
  },
  {
    key: 'comparison',
    title: '比较与选择',
    description: '围绕方案对比、优缺点、替代路线与选型标准展开。'
  },
  {
    key: 'execution',
    title: '执行与落地',
    description: '延伸到步骤、清单、模板、行动顺序与实际操作。'
  },
  {
    key: 'risks',
    title: '风险与误区',
    description: '补足常见错误、限制条件、失败原因与注意事项。'
  }
];

const STOPWORDS = new Set([
  'the','and','for','with','that','this','from','into','your','about','what','when','where','which','would','could','should','their','there','then','than',
  '如何','怎么','为什么','哪些','哪个','什么','一个','一些','进行','使用','关于','如果','以及','是否','需要','可以','应该','如何做','问题','主题'
]);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'POST' && url.pathname === '/api/generate') {
      return handleGenerate(request, env);
    }

    if (request.method === 'GET' && url.pathname === '/health') {
      return new Response('ok', {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }

    return env.STATIC_ASSETS.fetch(request);
  }
};

async function handleGenerate(request, env) {
  const { seedQuery = '' } = await request.json().catch(() => ({}));
  const normalized = normalizeQuery(seedQuery);

  if (normalized.length < 4) {
    return json({ error: '请输入至少 4 个字符的核心问题、主题词或搜索意图。' }, 400);
  }

  if (normalized.length > 200) {
    return json({ error: '请输入 200 个字符以内的核心问题，保持单次拆解更清晰。' }, 400);
  }

  const providerKey = env.OPENROUTER_API_KEY || env.OPENAI_API_KEY || '';
  if (providerKey) {
    try {
      const generated = await generateWithProvider(normalized, env, providerKey);
      if (generated?.groups?.length) {
        return json({ ...generated, fallbackUsed: false });
      }
    } catch (error) {
      console.warn('Provider generation failed, falling back:', error.message);
    }
  }

  return json(buildFallback(normalized), 200);
}

async function generateWithProvider(seedQuery, env, providerKey) {
  const endpoint = env.OPENROUTER_API_KEY
    ? 'https://openrouter.ai/api/v1/chat/completions'
    : 'https://api.openai.com/v1/chat/completions';
  const model = env.AI_MODEL || (env.OPENROUTER_API_KEY ? 'openai/gpt-4.1-mini' : 'gpt-4.1-mini');
  const systemPrompt = [
    'You generate query fan-out plans for AI search research.',
    'Return JSON only with shape {"overview":"...","groups":[{"title":"...","description":"...","queries":["..."]}]}.' ,
    'Produce exactly 4 groups and 4 queries per group.',
    'The tool is not generic chat. The output must stay focused on likely subqueries a search system may expand from the seed question.',
    'Keep the queries concise, specific, and directly useful for SEO/GEO content planning.'
  ].join(' ');

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${providerKey}`,
      ...(env.OPENROUTER_API_KEY ? { 'HTTP-Referer': env.PUBLIC_BASE_URL || 'https://queryfanout.toolchapter.com' } : {})
    },
    body: JSON.stringify({
      model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: seedQuery }
      ],
      temperature: 0.4
    })
  });

  if (!response.ok) {
    throw new Error(`Provider returned ${response.status}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || '{}';
  return sanitizeProviderPayload(JSON.parse(content), seedQuery);
}

function sanitizeProviderPayload(payload, seedQuery) {
  const fallback = buildFallback(seedQuery);
  const groups = Array.isArray(payload.groups) ? payload.groups : [];
  const cleaned = groups.slice(0, 4).map((group, index) => ({
    title: cleanText(group?.title) || GROUPS[index]?.title || fallback.groups[index].title,
    description: cleanText(group?.description) || GROUPS[index]?.description || fallback.groups[index].description,
    queries: Array.isArray(group?.queries)
      ? group.queries.slice(0, 4).map((query, queryIndex) => cleanText(query) || fallback.groups[index].queries[queryIndex]).filter(Boolean)
      : fallback.groups[index].queries
  }));

  while (cleaned.length < 4) {
    cleaned.push(fallback.groups[cleaned.length]);
  }

  return {
    overview: cleanText(payload.overview) || fallback.overview,
    groups: cleaned,
    fallbackUsed: false
  };
}

function buildFallback(seedQuery) {
  const topic = seedQuery;
  const terms = extractTerms(seedQuery);
  const keywordHint = terms.slice(0, 4).join(' / ') || seedQuery;

  const groups = GROUPS.map((group) => ({
    title: group.title,
    description: group.description,
    queries: expandQueries(topic, group.key, keywordHint)
  }));

  return {
    overview: `围绕“${topic}”，AI 搜索通常会并行展开澄清、比较、执行、风险四类子查询。下面这组 fan-out 可直接用于内容覆盖、FAQ 设计与页面结构规划。`,
    groups,
    fallbackUsed: true
  };
}

function expandQueries(topic, groupKey, keywordHint) {
  const maps = {
    clarification: [
      `${topic} 的核心定义和边界是什么`,
      `${topic} 适合哪些人群或使用场景`,
      `${topic} 与 ${keywordHint} 之间最常见的搜索意图差异是什么`,
      `用户在搜索 ${topic} 时最想先确认哪些前提`
    ],
    comparison: [
      `${topic} 与替代方案相比有什么区别`,
      `选择 ${topic} 时最关键的评估标准是什么`,
      `${topic} 常见方案的优缺点如何对比`,
      `${topic} 在不同预算或阶段下应该怎么选`
    ],
    execution: [
      `如果要落地 ${topic}，第一步到第三步该怎么做`,
      `${topic} 可以直接套用的执行清单有哪些`,
      `${topic} 相关内容页面应该覆盖哪些模块`,
      `围绕 ${topic} 可以延伸出哪些 FAQ 或子页面标题`
    ],
    risks: [
      `${topic} 最常见的误区或错误做法有哪些`,
      `执行 ${topic} 时有哪些限制条件需要提前说明`,
      `${topic} 为什么会失败，通常卡在哪些环节`,
      `围绕 ${topic} 用户还会追问哪些风险与注意事项`
    ]
  };

  return maps[groupKey] || maps.clarification;
}

function extractTerms(text) {
  return (text.toLowerCase().match(/[\p{Script=Han}a-z0-9-]{2,}/gu) || [])
    .filter((term) => !STOPWORDS.has(term))
    .slice(0, 8);
}

function normalizeQuery(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function cleanText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}
