import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DEFAULT_STATE } from '../src/constants/defaultState.js';
import { buildRoleStarterState } from '../src/utils/storage.js';
import { extractJdKeywords, analyzeJdLocally } from '../src/utils/jdMatcher.js';
import {
  AI_CONFIG_STORAGE_KEY,
  loadAiConfig,
  saveAiConfig,
  clearAiConfig,
  buildChatCompletionsUrl,
  extractJsonObject,
  polishExperienceSTAR,
  analyzeJdGapWithAI
} from '../src/utils/aiClient.js';

describe('Offline JD keyword matcher', () => {
  it('extracts Chinese and English technical keywords without substring false positives', () => {
    const jd = 'We are looking for a good engineer with posts experience, proficient in Golang, K8s, Redis, Kafka, and 高并发微服务架构设计。';
    const keywords = extractJdKeywords(jd);
    const labels = keywords.map(k => k.keyword);

    expect(labels).toContain('Go');
    expect(labels).toContain('Kubernetes');
    expect(labels).toContain('Redis');
    expect(labels).toContain('Kafka');
    expect(labels).toContain('微服务');
    expect(labels).toContain('高并发');
    // "posts" 不应误匹配 TypeScript ("ts")
    expect(labels).not.toContain('TypeScript');
  });

  it('computes matched vs missing keywords against resume state', () => {
    const backendResume = buildRoleStarterState('backend');
    const jd = '任职要求：\n1. 精通 Go、MySQL、Redis、Kafka，具备高并发架构经验；\n2. 熟悉 ClickHouse、Elasticsearch 与 GraphQL 优先。';
    const report = analyzeJdLocally(jd, backendResume);

    expect(report.mode).toBe('local');
    expect(report.matchScore).toBeGreaterThan(0);
    expect(report.matchScore).toBeLessThan(100);
    expect(report.matchedKeywords.map(k => k.keyword)).toEqual(expect.arrayContaining(['Go', 'MySQL', 'Redis', 'Kafka']));
    expect(report.missingKeywords.map(k => k.keyword)).toEqual(expect.arrayContaining(['ClickHouse', 'GraphQL']));
  });
});

describe('BYOK AI client', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('persists config in localStorage or sessionStorage and clears opposite store', () => {
    saveAiConfig({
      provider: 'deepseek',
      baseUrl: 'https://api.deepseek.com/v1',
      model: 'deepseek-chat',
      apiKey: 'sk-local-123',
      storageMode: 'local'
    });
    expect(localStorage.getItem(AI_CONFIG_STORAGE_KEY)).toContain('sk-local-123');
    expect(sessionStorage.getItem(AI_CONFIG_STORAGE_KEY)).toBeNull();
    expect(loadAiConfig().apiKey).toBe('sk-local-123');

    saveAiConfig({
      provider: 'openai',
      baseUrl: 'https://api.openai.com/v1',
      model: 'gpt-4o-mini',
      apiKey: 'sk-session-456',
      storageMode: 'session'
    });
    expect(sessionStorage.getItem(AI_CONFIG_STORAGE_KEY)).toContain('sk-session-456');
    expect(localStorage.getItem(AI_CONFIG_STORAGE_KEY)).toBeNull();
    expect(loadAiConfig().storageMode).toBe('session');

    clearAiConfig();
    expect(loadAiConfig().apiKey).toBe('');
  });

  it('validates and normalizes chat completions endpoint URLs', () => {
    expect(buildChatCompletionsUrl('https://api.deepseek.com/v1/')).toBe('https://api.deepseek.com/v1/chat/completions');
    expect(buildChatCompletionsUrl('https://api.openai.com/v1/chat/completions')).toBe('https://api.openai.com/v1/chat/completions');
    expect(buildChatCompletionsUrl('http://localhost:11434/v1')).toBe('http://localhost:11434/v1/chat/completions');

    expect(() => buildChatCompletionsUrl('http://insecure.example.com/v1')).toThrow(/https/);
    expect(() => buildChatCompletionsUrl('javascript:alert(1)')).toThrow();
  });

  it('extracts JSON from raw strings, fenced blocks, and conversational wrappers', () => {
    expect(extractJsonObject('{"a":1}')).toEqual({ a: 1 });
    expect(extractJsonObject('```json\n{"polished":"ok"}\n```')).toEqual({ polished: 'ok' });
    expect(extractJsonObject('以下是结果：\n{"matchScore":88}\n供参考')).toEqual({ matchScore: 88 });
    expect(extractJsonObject('not json at all')).toBeNull();
  });

  it('calls BYOK endpoint for STAR polishing and parses structured response', async () => {
    const fetchMock = vi.fn(async (url, init) => {
      expect(url).toBe('https://api.deepseek.com/v1/chat/completions');
      expect(init.headers.Authorization).toBe('Bearer sk-test-key');
      const body = JSON.parse(init.body);
      expect(body.model).toBe('deepseek-chat');
      return {
        ok: true,
        json: async () => ({
          choices: [{
            message: {
              content: JSON.stringify({
                polished: '1. 主导核心订单服务异步化改造，引入 Kafka 削峰填谷，峰值吞吐提升至 [待补充: X QPS]。',
                star: {
                  situation: '大促高峰期下单阻塞',
                  task: '保障核心链路高可用与零超卖',
                  action: '引入 Kafka 削峰与 Redis Lua 原子扣减',
                  result: '吞吐显著提升并消除超卖'
                },
                improvements: ['使用强动词突出主导职责'],
                missingInfo: ['补充具体 QPS 峰值']
              })
            }
          }]
        })
      };
    });

    const result = await polishExperienceSTAR(
      {
        provider: 'deepseek',
        baseUrl: 'https://api.deepseek.com/v1',
        model: 'deepseek-chat',
        apiKey: 'sk-test-key'
      },
      {
        sectionType: 'projects',
        item: DEFAULT_STATE.projects[0],
        targetRole: '后端开发工程师',
        focusStyle: 'metrics',
        fetchImpl: fetchMock
      }
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.polished).toContain('Kafka');
    expect(result.star.action).toContain('Redis');
    expect(result.improvements).toHaveLength(1);
  });

  it('parses AI JD gap report and maps HTTP 401 errors clearly', async () => {
    const fetchSuccess = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: '```json\n{"matchScore":120,"summary":"匹配度较高","matchedKeywords":[{"keyword":"React","evidence":"项目技术栈"}],"missingKeywords":[{"keyword":"Kubernetes","priority":"high","reason":"岗位要求容器编排","suggestion":"补充 K8s 经验"}],"actionPlan":["突出性能优化"],"suggestedSkillTags":["Kubernetes"]}\n```'
          }
        }]
      })
    }));

    const report = await analyzeJdGapWithAI(
      { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: 'sk-ok' },
      { jdText: '需要资深全栈工程师，熟悉 React、Node.js、Kubernetes 容器化部署经验。', state: DEFAULT_STATE, fetchImpl: fetchSuccess }
    );
    expect(report.mode).toBe('ai');
    expect(report.matchScore).toBe(100); // clamped
    expect(report.missingKeywords[0].keyword).toBe('Kubernetes');
    expect(report.missingKeywords[0].priority).toBe('high');

    const fetch401 = vi.fn(async () => ({
      ok: false,
      status: 401,
      text: async () => JSON.stringify({ error: { message: 'Invalid API key' } })
    }));

    await expect(analyzeJdGapWithAI(
      { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: 'sk-bad' },
      { jdText: '需要资深全栈工程师，熟悉 React、Node.js、Kubernetes 容器化部署经验。', state: DEFAULT_STATE, fetchImpl: fetch401 }
    )).rejects.toThrow(/API Key 无效/);
  });
});
