// 纯前端离线 JD 关键词提取与简历缺口匹配（零后端、免 API Key 即时可用）

const KEYWORD_CATALOG = [
  // 编程语言
  { label: 'Go', aliases: ['go', 'golang'] },
  { label: 'Java', aliases: ['java'] },
  { label: 'TypeScript', aliases: ['typescript', 'ts'] },
  { label: 'JavaScript', aliases: ['javascript', 'es6', 'esnext', 'js'] },
  { label: 'Python', aliases: ['python'] },
  { label: 'Rust', aliases: ['rust'] },
  { label: 'C++', aliases: ['c++', 'cpp'] },
  { label: 'Swift', aliases: ['swift'] },
  { label: 'Kotlin', aliases: ['kotlin'] },
  { label: 'Dart', aliases: ['dart'] },
  { label: 'SQL', aliases: ['sql'] },
  { label: 'PHP', aliases: ['php'] },

  // 前端框架与能力
  { label: 'React', aliases: ['react', 'reactjs', 'react.js'] },
  { label: 'Vue', aliases: ['vue', 'vue3', 'vue.js', 'vuejs'] },
  { label: 'Next.js', aliases: ['next.js', 'nextjs'] },
  { label: 'Nuxt', aliases: ['nuxt', 'nuxt.js', 'nuxtjs'] },
  { label: 'Vite', aliases: ['vite'] },
  { label: 'Webpack', aliases: ['webpack'] },
  { label: 'Tailwind CSS', aliases: ['tailwind', 'tailwindcss'] },
  { label: 'HTML5', aliases: ['html5', 'html'] },
  { label: 'CSS3', aliases: ['css3', 'css'] },
  { label: 'Redux', aliases: ['redux'] },
  { label: 'Zustand', aliases: ['zustand'] },
  { label: 'Pinia', aliases: ['pinia'] },
  { label: 'Canvas', aliases: ['canvas'] },
  { label: 'WebGL', aliases: ['webgl', 'three.js', 'threejs'] },
  { label: 'SVG', aliases: ['svg'] },
  { label: 'WebSocket', aliases: ['websocket'] },
  { label: 'SSR', aliases: ['ssr', '服务端渲染'] },
  { label: '微前端', aliases: ['微前端', 'qiankun', 'module federation', '模块联邦'] },
  { label: '前端工程化', aliases: ['前端工程化', '工程化'] },
  { label: 'Core Web Vitals', aliases: ['core web vitals', 'lcp', 'cls', 'inp', '首屏优化'] },
  { label: '无障碍', aliases: ['无障碍', 'wcag', 'a11y', 'accessibility'] },
  { label: 'Electron', aliases: ['electron'] },
  { label: '小程序', aliases: ['小程序', '微信小程序'] },

  // 移动端
  { label: 'Flutter', aliases: ['flutter'] },
  { label: 'React Native', aliases: ['react native', 'rn'] },
  { label: 'iOS', aliases: ['ios', 'uikit', 'swiftui', 'objective-c', 'oc'] },
  { label: 'Android', aliases: ['android', 'jetpack', 'jetpack compose'] },
  { label: '鸿蒙 HarmonyOS', aliases: ['harmonyos', 'arkts', '鸿蒙'] },
  { label: '冷启动优化', aliases: ['冷启动', '启动优化'] },
  { label: '包体瘦身', aliases: ['包体瘦身', '包体积'] },
  { label: 'Crash / ANR 治理', aliases: ['crash', 'anr', '崩溃治理', '稳定性治理'] },

  // 后端框架与通信
  { label: 'Node.js', aliases: ['node.js', 'nodejs', 'node'] },
  { label: 'Spring Boot', aliases: ['spring boot', 'springboot'] },
  { label: 'Spring Cloud', aliases: ['spring cloud', 'springcloud'] },
  { label: 'Gin', aliases: ['gin'] },
  { label: 'NestJS', aliases: ['nestjs', 'nest.js'] },
  { label: 'FastAPI', aliases: ['fastapi'] },
  { label: 'Django', aliases: ['django'] },
  { label: 'gRPC', aliases: ['grpc', 'protobuf'] },
  { label: 'GraphQL', aliases: ['graphql'] },
  { label: 'RESTful API', aliases: ['restful', 'rest api'] },
  { label: 'Netty', aliases: ['netty'] },
  { label: 'Dubbo', aliases: ['dubbo'] },
  { label: 'Prisma', aliases: ['prisma'] },

  // 数据存储与中间件
  { label: 'MySQL', aliases: ['mysql'] },
  { label: 'PostgreSQL', aliases: ['postgresql', 'postgres', 'pg'] },
  { label: 'Redis', aliases: ['redis'] },
  { label: 'MongoDB', aliases: ['mongodb', 'mongo'] },
  { label: 'SQLite', aliases: ['sqlite'] },
  { label: 'Kafka', aliases: ['kafka'] },
  { label: 'RabbitMQ', aliases: ['rabbitmq'] },
  { label: 'RocketMQ', aliases: ['rocketmq'] },
  { label: 'Elasticsearch', aliases: ['elasticsearch'] },
  { label: 'ClickHouse', aliases: ['clickhouse'] },
  { label: '消息队列', aliases: ['消息队列', 'mq'] },

  // 云原生、运维与测试
  { label: 'Docker', aliases: ['docker'] },
  { label: 'Kubernetes', aliases: ['kubernetes', 'k8s'] },
  { label: 'Nginx', aliases: ['nginx'] },
  { label: 'Linux', aliases: ['linux'] },
  { label: 'CI/CD', aliases: ['ci/cd', 'cicd', 'github actions', 'gitlab ci', 'jenkins'] },
  { label: 'Prometheus', aliases: ['prometheus'] },
  { label: 'Grafana', aliases: ['grafana'] },
  { label: 'OpenTelemetry', aliases: ['opentelemetry', '链路追踪', '可观测'] },
  { label: 'AWS', aliases: ['aws'] },
  { label: '阿里云', aliases: ['阿里云'] },
  { label: 'Vitest', aliases: ['vitest'] },
  { label: 'Jest', aliases: ['jest'] },
  { label: 'Playwright', aliases: ['playwright'] },
  { label: 'Monorepo', aliases: ['monorepo', 'pnpm', 'turborepo'] },

  // 架构与通用工程能力
  { label: '微服务', aliases: ['微服务', 'microservice', 'microservices'] },
  { label: '分布式系统', aliases: ['分布式', '分布式系统', '分布式架构'] },
  { label: '高并发', aliases: ['高并发', 'qps', 'tps'] },
  { label: '高可用', aliases: ['高可用', '容灾', '熔断', '降级', '限流'] },
  { label: '分布式事务', aliases: ['分布式事务'] },
  { label: '分布式锁', aliases: ['分布式锁'] },
  { label: '分库分表', aliases: ['分库分表'] },
  { label: '性能优化', aliases: ['性能优化', '性能调优', '慢查询'] },
  { label: '缓存设计', aliases: ['多级缓存', '缓存穿透', '缓存击穿', '缓存雪崩', '缓存'] },
  { label: '架构设计', aliases: ['架构设计', '系统架构', '技术架构'] },
  { label: '自动化测试', aliases: ['自动化测试', '单元测试', 'e2e'] },
  { label: '灰度发布', aliases: ['灰度发布', '金丝雀'] },
  { label: '弱网优化', aliases: ['弱网'] },
  { label: '安全防护', aliases: ['xss', 'csrf', 'oauth', 'jwt', 'rbac', '权限体系'] },
  { label: 'AI / LLM 应用', aliases: ['llm', 'rag', 'agent', '大模型', 'prompt'] },
  { label: '敏捷开发', aliases: ['敏捷', 'scrum', 'kanban', 'okr'] },
  { label: '跨部门协作', aliases: ['跨部门', '跨团队'] },
  { label: '项目管理', aliases: ['项目管理', 'pmp'] }
];

const HIGH_PRIORITY_MARKERS = ['精通', '熟练', '必须', '核心', '深入', '熟悉', '强相关', 'required', 'must', 'expert', 'proficient'];
const IGNORED_DYNAMIC_TOKENS = new Set([
  'http', 'https', 'www', 'com', 'cn', 'net', 'org', 'jd', 'hr', 'ok', 'and', 'the', 'for', 'with',
  'from', 'that', 'this', 'have', 'will', 'your', 'our', 'are', 'you', 'team', 'work', 'experience',
  'years', 'plus', 'good', 'strong', 'skills', 'using', 'based', 'etc', 'pdf', 'doc', 'ppt'
]);

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isAsciiWord(token) {
  return /^[a-z0-9.+#/-]+$/i.test(token);
}

function createAliasRegex(alias) {
  const escaped = escapeRegExp(alias);
  if (isAsciiWord(alias)) {
    // 防止 "go" 匹配到 "good" 或 "ts" 匹配到 "posts"
    return new RegExp(`(?<![a-z0-9_+#])${escaped}(?![a-z0-9_+#])`, 'gi');
  }
  return new RegExp(escaped, 'gi');
}

function countAliasMatches(text, aliases) {
  if (!text) return 0;
  let total = 0;
  for (const alias of aliases) {
    const regex = createAliasRegex(alias);
    const matches = text.match(regex);
    if (matches) total += matches.length;
  }
  return total;
}

function isNearHighPriorityContext(jdText, aliases) {
  const lines = jdText.split(/\r?\n/);
  for (const line of lines) {
    const lowerLine = line.toLowerCase();
    if (!HIGH_PRIORITY_MARKERS.some(marker => lowerLine.includes(marker))) continue;
    if (countAliasMatches(line, aliases) > 0) return true;
  }
  return false;
}

export function serializeResumeForAnalysis(state = {}) {
  const parts = [];
  const p = state.personal || {};
  if (p.title) parts.push(`求职意向: ${p.title}`);
  if (state.summary) parts.push(`自我评价: ${state.summary}`);

  if (Array.isArray(state.experience) && state.experience.length > 0) {
    parts.push('工作经历:');
    state.experience.forEach((exp) => {
      parts.push(`${exp.company || ''} ${exp.role || ''} ${exp.description || ''}`);
    });
  }

  if (Array.isArray(state.projects) && state.projects.length > 0) {
    parts.push('项目经验:');
    state.projects.forEach((proj) => {
      parts.push(`${proj.name || ''} ${proj.role || ''} ${proj.techStack || ''} ${proj.description || ''}`);
    });
  }

  if (Array.isArray(state.skills) && state.skills.length > 0) {
    parts.push('专业技能:');
    state.skills.forEach((sk) => {
      parts.push(`${sk.category || ''}: ${sk.tags || ''}`);
    });
  }

  if (Array.isArray(state.education) && state.education.length > 0) {
    parts.push('教育背景:');
    state.education.forEach((edu) => {
      parts.push(`${edu.institution || ''} ${edu.degree || ''} ${edu.major || ''} ${edu.description || ''}`);
    });
  }

  return parts.join('\n').trim();
}

export function extractJdKeywords(jdText = '') {
  const text = String(jdText || '').trim();
  if (!text) return [];

  const found = [];
  const matchedAliasSet = new Set();

  for (const entry of KEYWORD_CATALOG) {
    const count = countAliasMatches(text, entry.aliases);
    if (count > 0) {
      entry.aliases.forEach(a => matchedAliasSet.add(a.toLowerCase()));
      matchedAliasSet.add(entry.label.toLowerCase());
      const high = count >= 2 || isNearHighPriorityContext(text, entry.aliases);
      found.push({
        keyword: entry.label,
        aliases: entry.aliases,
        countInJd: count,
        priority: high ? 'high' : 'medium'
      });
    }
  }

  // 补充提取 JD 中未收录的英文专有技术词（如 WebRTC / Flink / Spark / OAuth2 / S3 等）
  const dynamicMatches = text.match(/\b[A-Z][A-Za-z0-9.+#/-]{1,20}\b/g) || [];
  const dynamicCounts = new Map();
  for (const rawToken of dynamicMatches) {
    const clean = rawToken.replace(/[.,;:/]+$/, '');
    const lower = clean.toLowerCase();
    if (clean.length < 2 || IGNORED_DYNAMIC_TOKENS.has(lower) || matchedAliasSet.has(lower)) continue;
    // 跳过全大写无意义单字母或纯数字组合
    if (/^\d+$/.test(clean)) continue;
    // 保留含大写缩写/驼峰/点号/井号的技术词，如 WebRTC, GraphQL, C#, OAuth2, AWS
    const looksTechnical = /[A-Z]{2,}|[a-z][A-Z]|[.#+]|\d/.test(clean);
    if (!looksTechnical) continue;
    dynamicCounts.set(clean, (dynamicCounts.get(clean) || 0) + 1);
  }

  for (const [token, count] of dynamicCounts.entries()) {
    found.push({
      keyword: token,
      aliases: [token.toLowerCase()],
      countInJd: count,
      priority: count >= 2 ? 'high' : 'medium'
    });
  }

  // 按优先级与出现频次排序
  found.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority === 'high' ? -1 : 1;
    return b.countInJd - a.countInJd;
  });

  return found.slice(0, 32);
}

export function analyzeJdLocally(jdText, state) {
  const extracted = extractJdKeywords(jdText);
  const resumeText = serializeResumeForAnalysis(state);

  const matchedKeywords = [];
  const missingKeywords = [];

  for (const item of extracted) {
    const resumeHits = countAliasMatches(resumeText, item.aliases);
    if (resumeHits > 0) {
      matchedKeywords.push({
        keyword: item.keyword,
        evidence: `简历中已出现 ${resumeHits} 次`,
        countInJd: item.countInJd
      });
    } else {
      missingKeywords.push({
        keyword: item.keyword,
        priority: item.priority,
        countInJd: item.countInJd,
        reason: item.priority === 'high'
          ? `JD 中高频或核心要求提及（${item.countInJd} 次），当前简历未显式体现`
          : `JD 提及（${item.countInJd} 次），如具备相关经验建议补充`,
        suggestion: `若你具备 ${item.keyword} 实战经验，可在「专业技能」标签或对应项目技术栈与描述中显式补充。`
      });
    }
  }

  const totalKeywords = extracted.length;
  const matchScore = totalKeywords > 0
    ? Math.round((matchedKeywords.length / totalKeywords) * 100)
    : 0;

  const summary = totalKeywords === 0
    ? '未能从 JD 中识别到明确的技术或岗位关键词，请粘贴更完整的岗位职责与任职要求，或配置 API Key 启用 AI 深度分析。'
    : `本地词库共识别 ${totalKeywords} 个关键要求，当前简历已覆盖 ${matchedKeywords.length} 项（匹配度 ${matchScore}%），存在 ${missingKeywords.length} 项潜在关键词缺口。`;

  return {
    mode: 'local',
    matchScore,
    totalKeywords,
    summary,
    matchedKeywords,
    missingKeywords,
    actionPlan: missingKeywords.slice(0, 4).map(
      item => `核对是否具备「${item.keyword}」相关经历；若有，补充到对应项目技术栈或工作成果中`
    ),
    suggestedSkillTags: missingKeywords.slice(0, 8).map(item => item.keyword)
  };
}
