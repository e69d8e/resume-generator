import { AI_PROVIDER_PRESETS } from '../constants/defaultState.js';
import { serializeResumeForAnalysis } from './jdMatcher.js';

export const AI_CONFIG_STORAGE_KEY = 'resumify_ai_config_v1';

const DEFAULT_PROVIDER = AI_PROVIDER_PRESETS[0];

export const DEFAULT_AI_CONFIG = {
  provider: DEFAULT_PROVIDER.id,
  baseUrl: DEFAULT_PROVIDER.baseUrl,
  model: DEFAULT_PROVIDER.defaultModel,
  apiKey: '',
  storageMode: 'local' // 'local' | 'session'
};

export function getProviderPreset(providerId) {
  return AI_PROVIDER_PRESETS.find(p => p.id === providerId) || AI_PROVIDER_PRESETS[AI_PROVIDER_PRESETS.length - 1];
}

function sanitizeConfig(raw, storageMode = 'local') {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_AI_CONFIG };
  const preset = getProviderPreset(raw.provider);
  return {
    provider: preset.id,
    baseUrl: typeof raw.baseUrl === 'string' && raw.baseUrl.trim() ? raw.baseUrl.trim() : preset.baseUrl,
    model: typeof raw.model === 'string' && raw.model.trim() ? raw.model.trim() : preset.defaultModel,
    apiKey: typeof raw.apiKey === 'string' ? raw.apiKey.trim() : '',
    storageMode: raw.storageMode === 'session' || storageMode === 'session' ? 'session' : 'local'
  };
}

export function loadAiConfig() {
  if (typeof window === 'undefined') return { ...DEFAULT_AI_CONFIG };
  try {
    const sessionRaw = sessionStorage.getItem(AI_CONFIG_STORAGE_KEY);
    if (sessionRaw) {
      return sanitizeConfig(JSON.parse(sessionRaw), 'session');
    }
  } catch {
    // ignore storage errors
  }
  try {
    const localRaw = localStorage.getItem(AI_CONFIG_STORAGE_KEY);
    if (localRaw) {
      return sanitizeConfig(JSON.parse(localRaw), 'local');
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_AI_CONFIG };
}

export function saveAiConfig(config) {
  if (typeof window === 'undefined') return false;
  const sanitized = sanitizeConfig(config, config?.storageMode);
  try {
    if (sanitized.storageMode === 'session') {
      sessionStorage.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify(sanitized));
      localStorage.removeItem(AI_CONFIG_STORAGE_KEY);
    } else {
      localStorage.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify(sanitized));
      sessionStorage.removeItem(AI_CONFIG_STORAGE_KEY);
    }
    return true;
  } catch (err) {
    console.error('Failed to save AI config:', err);
    return false;
  }
}

export function clearAiConfig() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(AI_CONFIG_STORAGE_KEY);
    sessionStorage.removeItem(AI_CONFIG_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function isAiConfigReady(config) {
  return Boolean(
    config &&
    typeof config.apiKey === 'string' && config.apiKey.trim().length > 0 &&
    typeof config.baseUrl === 'string' && config.baseUrl.trim().length > 0 &&
    typeof config.model === 'string' && config.model.trim().length > 0
  );
}

export function buildChatCompletionsUrl(baseUrl) {
  const trimmed = String(baseUrl || '').trim();
  if (!trimmed) {
    throw new Error('请先填写有效的 API Base URL');
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('API Base URL 格式不正确，请以 https:// 开头');
  }

  const isLocalHttp = parsed.protocol === 'http:' && (
    parsed.hostname === 'localhost' ||
    parsed.hostname === '127.0.0.1' ||
    parsed.hostname === '[::1]'
  );
  if (parsed.protocol !== 'https:' && !isLocalHttp) {
    throw new Error('出于安全限制，远程 API 地址必须使用 https://（本地调试仅允许 localhost / 127.0.0.1）');
  }

  const normalized = trimmed.replace(/\/+$/, '');
  if (/\/chat\/completions$/i.test(normalized)) {
    return normalized;
  }
  return `${normalized}/chat/completions`;
}

// 兼容模型输出裸 JSON、Markdown ```json 代码块或夹杂说明文字的情况
export function extractJsonObject(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    // continue
  }

  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch {
      // continue
    }
  }

  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      return JSON.parse(text.slice(firstBrace, lastBrace + 1));
    } catch {
      return null;
    }
  }
  return null;
}

function mapHttpError(status, bodyText) {
  let detail = '';
  try {
    const parsed = JSON.parse(bodyText);
    detail = parsed?.error?.message || parsed?.message || '';
  } catch {
    detail = String(bodyText || '').slice(0, 140);
  }

  if (status === 401 || status === 403) {
    return new Error(`API Key 无效或无权访问所选模型（HTTP ${status}）${detail ? `：${detail}` : ''}`);
  }
  if (status === 404) {
    return new Error(`接口地址或模型名不存在（HTTP 404），请核对 Base URL 与 Model${detail ? `：${detail}` : ''}`);
  }
  if (status === 429) {
    return new Error(`请求频率受限或账户额度不足（HTTP 429）${detail ? `：${detail}` : ''}`);
  }
  if (status >= 500) {
    return new Error(`模型服务商暂时不可用（HTTP ${status}），请稍后重试`);
  }
  return new Error(`模型接口返回错误（HTTP ${status}）${detail ? `：${detail}` : ''}`);
}

export async function callChatCompletion(config, {
  messages,
  temperature = 0.4,
  maxTokens = 1400,
  signal,
  fetchImpl = typeof fetch === 'function' ? fetch : null
} = {}) {
  if (!isAiConfigReady(config)) {
    throw new Error('请先在「API 设置」中填写完整的 Base URL、Model 与 API Key');
  }
  if (!fetchImpl) {
    throw new Error('当前运行环境不支持 fetch 网络请求');
  }

  const url = buildChatCompletionsUrl(config.baseUrl);
  let response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey.trim()}`
      },
      body: JSON.stringify({
        model: config.model.trim(),
        messages,
        temperature,
        max_tokens: maxTokens
      }),
      signal
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('已取消本次 AI 请求');
    }
    throw new Error('网络请求失败，可能是服务商未开放浏览器 CORS 跨域或网络异常（建议使用 DeepSeek / OpenRouter / 硅基流动等支持浏览器直连的接口）');
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw mapHttpError(response.status, errText);
  }

  const payload = await response.json().catch(() => null);
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('模型未返回有效文本内容，请检查模型配置后重试');
  }

  return content.trim();
}

export async function testAiConnection(config, { signal, fetchImpl } = {}) {
  const reply = await callChatCompletion(config, {
    messages: [
      { role: 'user', content: '请只回复 OK' }
    ],
    temperature: 0,
    maxTokens: 16,
    signal,
    fetchImpl
  });
  return { ok: true, reply };
}

const FOCUS_STYLE_INSTRUCTIONS = {
  metrics: '重点突出量化业务成果与性能收益，使用强动词开头，结构紧凑有说服力。',
  tech: '重点突出技术选型权衡、架构难点攻克与工程化深度，体现资深研发视角。',
  concise: '在保留核心 STAR 要素前提下极致精炼字数，每条控制在 1~2 行，方便单页排版。'
};

export async function polishExperienceSTAR(config, {
  sectionType = 'projects',
  item,
  targetRole = '',
  focusStyle = 'metrics',
  jdKeywords = [],
  signal,
  fetchImpl
} = {}) {
  if (!item || typeof item !== 'object') {
    throw new Error('请先选择需要润色的经历条目');
  }

  const isProject = sectionType === 'projects';
  const title = isProject
    ? `${item.name || '未命名项目'}（角色：${item.role || '核心开发'}）`
    : `${item.company || '未命名公司'}（岗位：${item.role || '核心成员'}）`;
  const techStack = isProject && item.techStack ? `技术栈：${item.techStack}\n` : '';
  const description = String(item.description || '').trim();

  if (!description) {
    throw new Error('当前经历描述为空，请先填写简要项目背景或职责后再润色');
  }

  const focusHint = FOCUS_STYLE_INSTRUCTIONS[focusStyle] || FOCUS_STYLE_INSTRUCTIONS.metrics;
  const jdHint = Array.isArray(jdKeywords) && jdKeywords.length > 0
    ? `\n参考目标 JD 关键词（仅在符合原经历真实语境时自然融入，切勿硬塞）：${jdKeywords.slice(0, 10).join('、')}`
    : '';

  const systemPrompt = [
    '你是一位资深互联网技术招聘官与简历顾问，擅长使用 STAR 法则（Situation 情境、Task 任务、Action 行动、Result 成果）优化中文技术简历。',
    '核心原则：',
    '1. 严格尊重原始事实，严禁凭空捏造不存在的百分比、QPS、用户量或技术栈；如果原稿缺乏量化指标，请在合适位置用 `[待补充: 如30%]` 明确标注占位，提醒求职者自行填写真实数据。',
    '2. polished 字段输出可直接粘贴进简历的纯文本（使用 `1. ` `2. ` `3. ` 分条换行，不要输出 Markdown 加粗符号 **）。',
    '3. 请严格只输出合法 JSON 对象，结构如下：',
    '{"polished":"润色后的完整多行文本","star":{"situation":"...","task":"...","action":"...","result":"..."},"improvements":["改进点1","改进点2"],"missingInfo":["建议补充的数据点"]}'
  ].join('\n');

  const userPrompt = [
    `目标岗位：${targetRole || '通用岗位'}`,
    `经历类型：${isProject ? '项目经验' : '工作经历'}`,
    `标题：${title}`,
    techStack ? techStack.trim() : null,
    `润色偏好：${focusHint}`,
    jdHint || null,
    '原始描述：',
    description
  ].filter(Boolean).join('\n');

  const rawContent = await callChatCompletion(config, {
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ],
    temperature: 0.4,
    maxTokens: 1400,
    signal,
    fetchImpl
  });

  const parsed = extractJsonObject(rawContent);
  if (parsed && typeof parsed.polished === 'string' && parsed.polished.trim()) {
    return {
      polished: parsed.polished.trim(),
      star: {
        situation: String(parsed.star?.situation || '').trim(),
        task: String(parsed.star?.task || '').trim(),
        action: String(parsed.star?.action || '').trim(),
        result: String(parsed.star?.result || '').trim()
      },
      improvements: Array.isArray(parsed.improvements)
        ? parsed.improvements.map(s => String(s).trim()).filter(Boolean)
        : [],
      missingInfo: Array.isArray(parsed.missingInfo)
        ? parsed.missingInfo.map(s => String(s).trim()).filter(Boolean)
        : []
    };
  }

  // 兜底：当小模型未能严格输出 JSON 时，直接将原文作为润色稿呈现，避免白白失败
  return {
    polished: rawContent.replace(/^```[\w]*\n?|```$/g, '').trim(),
    star: { situation: '', task: '', action: '', result: '' },
    improvements: ['已完成 STAR 结构润色（模型以纯文本返回，请按需微调）'],
    missingInfo: []
  };
}

export async function analyzeJdGapWithAI(config, {
  jdText,
  state,
  targetRole = '',
  signal,
  fetchImpl
} = {}) {
  const cleanJd = String(jdText || '').trim();
  if (cleanJd.length < 15) {
    throw new Error('请粘贴更完整的目标岗位 JD（至少 15 个字符）');
  }

  const resumeText = serializeResumeForAnalysis(state);
  if (!resumeText) {
    throw new Error('当前简历内容为空，请先填写经历与技能后再进行 JD 对比');
  }

  const systemPrompt = [
    '你是一位资深招聘官与 ATS（简历筛选系统）专家。请对比候选人简历与目标岗位 JD，精准定位关键词缺口并给出可落地的修改建议。',
    '核心原则：',
    '1. 只依据简历和 JD 真实文本判断，不臆造候选人经历。',
    '2. missingKeywords 按优先级 priority 分为 "high" | "medium" | "low"，并给出具体补充建议。',
    '3. suggestedSkillTags 给出 3~8 个最值得核对并补充进「专业技能」的简洁标签。',
    '4. 严格只输出合法 JSON 对象，格式如下：',
    '{"matchScore":75,"summary":"2-3句整体评估","matchedKeywords":[{"keyword":"...","evidence":"..."}],"missingKeywords":[{"keyword":"...","priority":"high","reason":"...","suggestion":"..."}],"actionPlan":["具体修改建议1","建议2"],"suggestedSkillTags":["标签1","标签2"]}'
  ].join('\n');

  const userPrompt = [
    targetRole ? `当前简历目标方向：${targetRole}` : null,
    '=== 目标岗位 JD ===',
    cleanJd.slice(0, 4000),
    '',
    '=== 当前简历全文 ===',
    resumeText.slice(0, 4500)
  ].filter(Boolean).join('\n');

  const rawContent = await callChatCompletion(config, {
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ],
    temperature: 0.3,
    maxTokens: 1600,
    signal,
    fetchImpl
  });

  const parsed = extractJsonObject(rawContent);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('AI 返回格式未能解析为结构化报告，请重试或更换模型');
  }

  const rawScore = Number(parsed.matchScore);
  const matchScore = Number.isFinite(rawScore) ? Math.max(0, Math.min(100, Math.round(rawScore))) : 0;

  const matchedKeywords = Array.isArray(parsed.matchedKeywords)
    ? parsed.matchedKeywords
      .map(item => (typeof item === 'string'
        ? { keyword: item.trim(), evidence: '' }
        : { keyword: String(item?.keyword || '').trim(), evidence: String(item?.evidence || '').trim() }))
      .filter(item => item.keyword)
    : [];

  const missingKeywords = Array.isArray(parsed.missingKeywords)
    ? parsed.missingKeywords
      .map(item => (typeof item === 'string'
        ? { keyword: item.trim(), priority: 'medium', reason: '', suggestion: '' }
        : {
          keyword: String(item?.keyword || '').trim(),
          priority: ['high', 'medium', 'low'].includes(item?.priority) ? item.priority : 'medium',
          reason: String(item?.reason || '').trim(),
          suggestion: String(item?.suggestion || '').trim()
        }))
      .filter(item => item.keyword)
    : [];

  const actionPlan = Array.isArray(parsed.actionPlan)
    ? parsed.actionPlan.map(s => String(s).trim()).filter(Boolean)
    : [];

  const suggestedSkillTags = Array.isArray(parsed.suggestedSkillTags)
    ? parsed.suggestedSkillTags.map(s => String(s).trim()).filter(Boolean)
    : missingKeywords.slice(0, 6).map(item => item.keyword);

  return {
    mode: 'ai',
    matchScore,
    summary: String(parsed.summary || '已完成 AI 深度 JD 关键词对比分析。').trim(),
    matchedKeywords,
    missingKeywords,
    actionPlan,
    suggestedSkillTags
  };
}
