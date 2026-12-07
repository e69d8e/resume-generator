export const DEFAULT_SECTION_COLUMNS = {
  summary: 'left',
  experience: 'left',
  projects: 'left',
  skills: 'right',
  education: 'right'
};

// 预览缩放边界（比例值），输入框按百分比 30~150 校验
export const ZOOM_MIN = 0.3;
export const ZOOM_MAX = 1.5;
export const ZOOM_STEP = 0.05;
export const ZOOM_FIT_CAP = 1.2;

export const SPACING_MAP = {
  'spacing-compact': 16,
  'spacing-normal': 20,
  'spacing-comfortable': 26
};

export const SECTION_NAMES = {
  summary: '自我评价',
  experience: '工作经历',
  projects: '项目经验',
  education: '教育背景',
  skills: '专业技能'
};

export const CARD_TITLE_CONFIG = {
  experience: [['company', '新加入公司'], ' - ', ['role', '新职位']],
  education: [['institution', '新加入学校'], ' - ', ['degree', '学历'], ' ', ['major', '']],
  projects: [['name', '新项目名称'], ' - ', ['role', '担任角色']],
  skills: [['category', '新技能分类']]
};

export const FORM_CONFIGS = {
  experience: {
    title: '工作经历',
    icon: 'Briefcase',
    idPrefix: 'exp',
    newItem: { company: '', role: '', startDate: '', endDate: '', description: '' },
    fields: [
      { name: 'company', label: '公司名称', updateTitle: true },
      { name: 'role', label: '工作岗位', updateTitle: true },
      { name: 'startDate', label: '开始时间', placeholder: '例如：2020-03' },
      { name: 'endDate', label: '结束时间', placeholder: '例如：2023-05 或 至今' },
      { name: 'description', label: '工作描述 (支持换行，建议以列表形式描述)', type: 'textarea', rows: 5, placeholder: '1. 主导项目...\n2. 负责开发...', fullWidth: true }
    ]
  },
  education: {
    title: '教育背景',
    icon: 'GraduationCap',
    idPrefix: 'edu',
    newItem: { institution: '', degree: '', major: '', startDate: '', description: '' },
    fields: [
      { name: 'institution', label: '学校 / 机构名称', updateTitle: true },
      { name: 'degree', label: '学位 / 证书', placeholder: '例如：学士 / 硕士', updateTitle: true },
      { name: 'major', label: '专业 / 科系', placeholder: '例如：计算机科学', updateTitle: true },
      { name: 'startDate', label: '起止时间', placeholder: '例如：2016.09 - 2020.06' },
      { name: 'description', label: '教育背景描述 (选填)', type: 'textarea', rows: 3, placeholder: '专业绩点、主修课程、奖学金或在校荣誉等', fullWidth: true }
    ]
  },
  projects: {
    title: '项目经验',
    icon: 'FolderGit2',
    idPrefix: 'proj',
    newItem: { name: '', role: '', link: '', startDate: '', endDate: '', techStack: '', description: '' },
    fields: [
      { name: 'name', label: '项目名称', updateTitle: true },
      { name: 'role', label: '担任角色', placeholder: '例如：项目负责人 / 核心开发', updateTitle: true },
      { name: 'startDate', label: '开始时间', placeholder: '例如：2025-12' },
      { name: 'endDate', label: '结束时间', placeholder: '例如：2026-05 或 至今' },
      { name: 'techStack', label: '技术栈 (选填)', placeholder: '例如：Spring Boot, Redis, Vue3', fullWidth: true },
      { name: 'link', label: '项目链接 (选填)', placeholder: '例如：github.com/username/project', fullWidth: true },
      { name: 'description', label: '项目描述', type: 'textarea', rows: 4, placeholder: '描述该项目背景、您的职责、所用技术及项目成果', fullWidth: true }
    ]
  },
  skills: {
    title: '专业技能',
    icon: 'CheckCircle2',
    idPrefix: 'skill',
    newItem: { category: '', tags: '' },
    fields: [
      { name: 'category', label: '技能分类名称', placeholder: '例如：编程语言 / 办公软件', fullWidth: true, updateTitle: true },
      { name: 'tags', label: '具体技能标签 (英文逗号分隔)', placeholder: '例如：JavaScript, TypeScript, React', fullWidth: true }
    ]
  }
};

export const COLOR_PRESETS = [
  { id: 'theme-navy', name: '玄青蓝', color: '#1e293b', accent: '#486581' },
  { id: 'theme-emerald', name: '松石灰', color: '#1f3a38', accent: '#4a7c76' },
  { id: 'theme-wine', name: '栗壳棕', color: '#382f2d', accent: '#7c655b' },
  { id: 'theme-indigo', name: '灰霁蓝', color: '#1f2d3d', accent: '#576574' },
  { id: 'theme-dark', name: '暗夜黑', color: '#18181b', accent: '#52525b' },
  { id: 'theme-amber', name: '陶土褐', color: '#3d2b27', accent: '#8a6152' },
  { id: 'theme-slate', name: '烟青灰', color: '#262c36', accent: '#5c6b73' },
  { id: 'theme-sand', name: '暖麦杏', color: '#403531', accent: '#8c766b' },
  { id: 'theme-olive', name: '云杉绿', color: '#24332b', accent: '#526e5e' },
  { id: 'theme-rose', name: '干枯玫瑰', color: '#38262a', accent: '#855c65' }
];

export const TEMPLATES = [
  { id: 'modern', name: '现代专业 (Modern)', dotClass: 'modern-dot' },
  { id: 'elegant', name: '优雅经典 (Elegant)', dotClass: 'elegant-dot' },
  { id: 'sidebar', name: '商务侧栏 (Sidebar)', dotClass: 'sidebar-dot' },
  { id: 'geek', name: '极客技术 (Geek)', dotClass: 'geek-dot' },
  { id: 'minimal', name: '极简风格 (Minimal)', dotClass: 'minimal-dot' },
  { id: 'creative', name: '创意先锋 (Creative)', dotClass: 'creative-dot' },
  { id: 'compact', name: '精英商务 (Compact)', dotClass: 'compact-dot' }
];

export const FONTS = [
  { id: 'font-sans', name: '无衬线 / Inter' },
  { id: 'font-serif', name: '衬线 / 宋体' },
  { id: 'font-tech', name: '楷体 / STKaiti' }
];

export const SPACINGS = [
  { id: 'spacing-compact', name: '紧凑 (Compact)' },
  { id: 'spacing-normal', name: '适中 (Normal)' },
  { id: 'spacing-comfortable', name: '宽松 (Comfortable)' }
];

export const AVATAR_SHAPES = [
  { id: 'circle', name: '圆形 (1:1)', aspect: '1:1', radiusClass: 'shape-circle' },
  { id: 'square', name: '圆角方形 (1:1)', aspect: '1:1', radiusClass: 'shape-square' },
  { id: 'rect', name: '标准证件照 (3:4)', aspect: '3:4', radiusClass: 'shape-rect' }
];

export const DRAFT_ROLES = [
  { id: 'backend', label: '后端', defaultTitle: '后端开发工程师', badgeTone: 'backend' },
  { id: 'frontend', label: '前端', defaultTitle: '前端开发工程师', badgeTone: 'frontend' },
  { id: 'mobile', label: '移动端', defaultTitle: '移动端开发工程师', badgeTone: 'mobile' },
  { id: 'fullstack', label: '全栈', defaultTitle: '全栈开发工程师', badgeTone: 'fullstack' },
  { id: 'general', label: '通用', defaultTitle: '资深项目经理 / 运营主管', badgeTone: 'general' }
];

export const AI_PROVIDER_PRESETS = [
  {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    keyPlaceholder: 'sk-...'
  },
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    keyPlaceholder: 'sk-...'
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openai/gpt-4o-mini',
    keyPlaceholder: 'sk-or-v1-...'
  },
  {
    id: 'siliconflow',
    name: '硅基流动 SiliconFlow',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'Qwen/Qwen2.5-72B-Instruct',
    keyPlaceholder: 'sk-...'
  },
  {
    id: 'dashscope',
    name: '通义千问 DashScope',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    defaultModel: 'qwen-plus',
    keyPlaceholder: 'sk-...'
  },
  {
    id: 'zhipu',
    name: '智谱 BigModel',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModel: 'glm-4-flash',
    keyPlaceholder: '填入智谱 API Key'
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-2.5-flash',
    keyPlaceholder: 'AIza...'
  },
  {
    id: 'custom',
    name: '自定义 (OpenAI 兼容)',
    baseUrl: '',
    defaultModel: '',
    keyPlaceholder: '填入 API Key'
  }
];

// 各研发岗位的结构化初始示例，供新建版本时一键套用
export const ROLE_STARTER_PRESETS = {
  backend: {
    template: 'geek',
    personal: { title: '高级后端开发工程师 (Go / Java)' },
    summary: '拥有 5 年高并发分布式系统研发经验，精通 Go / Java 后端架构与 MySQL / Redis / Kafka 性能调优。擅长核心交易链路稳定性治理与微服务拆分，曾主导日均千万级请求网关重构，将 P99 延迟降低 45% 以上。',
    experience: [
      {
        id: 'exp-be-1',
        company: '星云科技有限公司',
        role: '高级后端开发工程师',
        startDate: '2023-03',
        endDate: '至今',
        description: '1. 负责核心订单与库存微服务架构设计与演进，基于 Go + gRPC 重构高并发下单链路，峰值 QPS 提升至 18,000+。\n2. 设计 Redis 多级缓存与 Lua 原子扣减方案，解决大促期间热点 Key 击穿与超卖问题，接口 P99 耗时从 260ms 降至 95ms。\n3. 建设 Prometheus + OpenTelemetry 全链路可观测体系，故障定位平均耗时缩短 60%，核心服务可用性稳定在 99.98%。'
      }
    ],
    projects: [
      {
        id: 'proj-be-1',
        name: '高并发分布式订单与库存中心',
        role: '核心架构 / 主研发',
        link: 'github.com/example/order-engine',
        startDate: '2024-02',
        endDate: '2024-10',
        techStack: 'Go, gRPC, MySQL, Redis, Kafka, Kubernetes',
        description: '针对大促流量激增导致下单阻塞与库存超卖痛点，主导订单链路异步化改造。引入 Kafka 削峰填谷、本地事务表 + 幂等消费保障最终一致性，并通过 MySQL 读写分离与索引覆盖优化慢查询，支撑单日 300 万+ 笔订单平稳履约。'
      }
    ],
    skills: [
      { id: 'skill-be-1', category: '后端语言与框架', tags: 'Go, Java, Spring Boot, Gin, gRPC, RESTful API' },
      { id: 'skill-be-2', category: '数据存储与中间件', tags: 'MySQL, PostgreSQL, Redis, Kafka, Elasticsearch' },
      { id: 'skill-be-3', category: '云原生与工程化', tags: 'Docker, Kubernetes, Prometheus, CI/CD, Linux 调优' }
    ]
  },
  frontend: {
    template: 'modern',
    personal: { title: '高级前端开发工程师 (React / TypeScript)' },
    summary: '拥有 5 年现代 Web 应用与前端工程化经验，深入掌握 React、TypeScript、Vite 及浏览器渲染原理。专注于复杂交互系统架构、Core Web Vitals 性能优化与组件库建设，主导过多个 B 端与 C 端核心产品的体验升级。',
    experience: [
      {
        id: 'exp-fe-1',
        company: '光年互动科技有限公司',
        role: '高级前端开发工程师',
        startDate: '2023-04',
        endDate: '至今',
        description: '1. 主导核心在线文档与可视化工作台前端架构升级，落地 React 19 + TypeScript + Vite 模块联邦方案，构建时间缩短 65%。\n2. 推进全站 Core Web Vitals 专项治理，通过路由分包、关键资源预加载与虚拟列表改造，将首屏 LCP 从 3.4s 优化至 1.3s。\n3. 沉淀企业级 Design System 与 40+ 无障碍基础组件，覆盖 6 条业务线，页面研发交付效率提升 35%。'
      }
    ],
    projects: [
      {
        id: 'proj-fe-1',
        name: '可视化低代码报表与画布编辑器',
        role: '前端负责人',
        link: 'github.com/example/canvas-studio',
        startDate: '2024-03',
        endDate: '2024-11',
        techStack: 'React, TypeScript, Vite, Zustand, Canvas, Web Workers',
        description: '面向数据分析师构建高流畅度拖拽式报表画布。采用局部状态订阅、Web Worker 异步聚合计算与离屏渲染缓存，在千级节点同屏场景下稳定保持 60fps 帧率，用户月活提升 42%。'
      }
    ],
    skills: [
      { id: 'skill-fe-1', category: '前端核心技术', tags: 'TypeScript, JavaScript (ESNext), React, Vue 3, HTML5, CSS3' },
      { id: 'skill-fe-2', category: '工程化与性能', tags: 'Vite, Webpack, Core Web Vitals, Playwright, Vitest, Monorepo' },
      { id: 'skill-fe-3', category: '图形与跨端', tags: 'Canvas, SVG, WebGL, Tailwind CSS, Accessibility (WCAG)' }
    ]
  },
  mobile: {
    template: 'modern',
    personal: { title: '资深移动端开发工程师 (iOS / Android / Flutter)' },
    summary: '拥有 5 年原生及跨平台移动端架构经验，熟练掌握 Swift / Kotlin / Flutter 研发与端侧性能调优。具备冷启动提速、包体瘦身、弱网容灾与崩溃率治理的完整实战经验，支撑百万级 DAU App 稳定迭代。',
    experience: [
      {
        id: 'exp-mb-1',
        company: '极光数科有限公司',
        role: '资深移动端开发工程师',
        startDate: '2023-02',
        endDate: '至今',
        description: '1. 负责核心客户端主框架与 Flutter 混合栈改造，打通原生与 Flutter 双向通信通道，双端需求复用率提升至 75%。\n2. 主导 App 启动与流畅度专项优化，通过异步任务编排、图片解码降采样与首帧预渲染，冷启动耗时降低 38%，卡顿率下降至 0.3% 以下。\n3. 建立灰度发布与 Crash / ANR 自动化监控闭环，线上崩溃率稳定控制在 0.04% 以内。'
      }
    ],
    projects: [
      {
        id: 'proj-mb-1',
        name: '百万 DAU 客户端离线优先架构升级',
        role: '客户端技术负责人',
        link: 'github.com/example/offline-mobile-kit',
        startDate: '2024-01',
        endDate: '2024-09',
        techStack: 'Flutter, Dart, Swift, Kotlin, SQLite, Protobuf',
        description: '解决弱网及地铁通勤场景下页面白屏与数据同步冲突问题。设计本地 SQLite 增量同步引擎与请求队列重试机制，弱网首屏可用时间缩短 55%，客户端包体积同步缩减 22%。'
      }
    ],
    skills: [
      { id: 'skill-mb-1', category: '跨平台与原生开发', tags: 'Flutter, Dart, Swift, Kotlin, React Native, Jetpack Compose' },
      { id: 'skill-mb-2', category: '性能与稳定性', tags: '冷启动优化, 内存泄漏排查, 帧率调优, 包体瘦身, Crash/ANR 治理' },
      { id: 'skill-mb-3', category: '架构与交付', tags: '组件化架构, SQLite, Protobuf, Fastlane, CI/CD, 灰度发布' }
    ]
  },
  fullstack: {
    template: 'geek',
    personal: { title: '全栈开发工程师 (TypeScript / Node.js / React)' },
    summary: '拥有 5 年端到端全栈研发与云原生交付经验，精通 TypeScript 全栈生态（React / Next.js / Node.js / PostgreSQL）。擅长从业务建模、API 设计到前端交互与自动化部署的闭环交付，能够独立推进核心产品从 0 到 1 落地。',
    experience: [
      {
        id: 'exp-fs-1',
        company: '云帆协作科技有限公司',
        role: '高级全栈开发工程师',
        startDate: '2023-05',
        endDate: '至今',
        description: '1. 独立负责 SaaS 协作平台核心模块的前后端设计与交付，采用 React + Node.js (NestJS) + PostgreSQL 架构支撑 500+ 企业客户。\n2. 设计统一 Schema 校验与前后端类型共享机制，接口联调缺陷率下降 50%，新功能迭代周期缩短 30%。\n3. 搭建 Docker + GitHub Actions 自动化测试与零停机发布流水线，实现每日多次安全上线。'
      }
    ],
    projects: [
      {
        id: 'proj-fs-1',
        name: '多租户 SaaS 项目协作与计费平台',
        role: '全栈主研发',
        link: 'github.com/example/saas-workspace',
        startDate: '2024-04',
        endDate: '2024-12',
        techStack: 'TypeScript, React, Node.js, PostgreSQL, Redis, Docker',
        description: '从 0 到 1 搭建企业级多租户工作空间，涵盖 RBAC 权限体系、WebSocket 实时协同编辑与用量计费模块。通过数据库行级隔离与 Redis 缓存热点权限树，将核心接口平均响应时间控制在 80ms 以内。'
      }
    ],
    skills: [
      { id: 'skill-fs-1', category: '前端技术栈', tags: 'TypeScript, React, Next.js, Vite, CSS 架构, 状态管理' },
      { id: 'skill-fs-2', category: '后端与数据库', tags: 'Node.js, NestJS, Go, PostgreSQL, Redis, Prisma, GraphQL' },
      { id: 'skill-fs-3', category: '运维与交付', tags: 'Docker, Nginx, GitHub Actions, AWS/阿里云, 监控告警' }
    ]
  }
};

export const DEFAULT_STATE = {
  personal: {
    name: '张三',
    title: '资深项目经理 / 运营主管',
    avatar: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAAC7UlEQVR42u3cOXbbQBBF0dp/7NypV2OJFEeAAAHOsryHcmQr8HAkq5vo6v+CtwDUv6dD2Pfr6KSbcQQAcAgAkC6Ay+Ckm71cBifdAAAAjgAAAgABgDQB7J10s5fz3kk3+3beO+kGAABwBACQMoDeSTcAyAM49U66AQAAHEEawPOpd9INAADonHQDAAA4gjaAY+ekmzyAL58/AUBl6PcmAeB27LzW/mf0v1Xrjex23HltpRz+dwh13coYXhuCMb42Arsddh69Kcb/hSD47YzxtREY42sjsNuh9YiVNP4rgnh3NMbXRmDXQ+uRKnn8n0W6JwAAwPjKCOw6th6lUACC3NQYXxuBXcfGIxQTQPl3BQAAGF8ZgV3GxksvMoDSbwsAeQBD46UXGkDhtwUAALZeerEBlH1bY3xtBLwAvAAAAAAAdAGch62XXmQApd/WzvuNl15oAIXfFgAAKB9AVAQR7goAAAAAACCQHB8AAHA79WuPVITxI90TAACIBaB0BNFuGRJAqQgi3jEsgNIQRL1haAClIIh8v/AApkYQ/XZ26lZeQ5OMX8Hd7NitvJbuOX4tN6sKwD0g1HarKgHkgFDrjaoG8FEMCneRAfAvGMrfb8du6aQbAOQB7JZOugFAHcBht3TSDQAA4AjiABZOugFAHkC7cNINAADgCNIAxnbhJVTDz6DeWwl3N8bXRmBj++RTpjz+K4Lp7m+Mr43AGF8bgY3Nk08Rg/8BwAQ7GONrIzDG10ZgYzP3e8bAbwFwvz1saOZ+rxj37d1rE2N8bQQAkAewnXvuGPMDCDJvAwAAML4yAhu2M88ZA6YAkG8fAKgD2G9nnivGS1eujQAAAABoA9jMPEeMlgFBhp0AAIBHzxGD5QCQficAAIDxlREAQB1Av3n01DFUvlJvZf360VPHUBkBJN7K+vWDp46hcgJIuxUAAAAAAAAAAAAAAOMLIrBu/eCpY6R8pd7KutVXTx1DZQSQeCsAAAAAAACALIAfHOnFCRkUqm4AAAAASUVORK5CYII=',
    avatarShape: 'circle',
    email: 'zhangsan@example.com',
    phone: '138-1234-5678',
    location: '杭州',
    website: 'zhangsan.me',
    github: '',
    linkedin: 'linkedin.com/in/zhangsan',
    age: '28岁',
    gender: '男',
    arrivalTime: '随时到岗'
  },
  summary: '拥有 8 年大型互联网与跨国企业项目管理与运营经验，持有 PMP 与 ACP 认证。擅长复杂项目从零到一的规划与落地，具备出色的跨部门沟通、风险管理和资源协调能力。主导过多个千万级业务项目的成功交付，通过敏捷转型与运营流程优化，助力团队研发交付效能提升 30% 以上。',
  experience: [
    {
      id: 'exp-1',
      company: '阿里巴巴（杭州）有限公司',
      role: '资深项目经理 / 运营主管',
      startDate: '2023-03',
      endDate: '至今',
      description: '1. 负责阿里云核心业务线的项目全生命周期管理，制定项目里程碑及风险防控方案，确保项目按时交付率提升至 95%。\n2. 引入 Scrum 敏捷开发流程与 OKR 目标管理体系，主导跨部门 100+ 人团队的高效协同，研发交付周期缩短 25%。\n3. 牵头业务运营流程体系优化，梳理并重构了跨团队协作 SOP，降低了 30% 的沟通损耗，显著提升跨区域团队的作战效能。'
    },
    {
      id: 'exp-2',
      company: '字节跳动',
      role: '项目经理 (PMO)',
      startDate: '2021-07',
      endDate: '2023-02',
      description: '1. 主导抖音电商重点营销活动的落地执行，协调产品、研发、设计与运营等多方资源，成功交付多期 S 级电商大促项目。\n2. 建立项目效能度量看板，利用数据分析定位研发与运营流程瓶颈，推动持续改进，促成团队业务指标（GMV）超额完成 15%。\n3. 组织并主持日常站会、迭代计划会、回顾会及风险评审会，解决项目执行过程中的各类障碍与冲突，保障项目平稳运转。'
    }
  ],
  education: [
    {
      id: 'edu-1',
      institution: '华中科技大学',
      degree: '硕士',
      major: '工商管理 (MBA)',
      startDate: '2018-09 - 2021-06',
      description: '专注于企业战略管理与组织行为学研究。荣获校级优秀研究生、一等学业奖学金，担任 MBA 学生会副主席。'
    },
    {
      id: 'edu-2',
      institution: '武汉大学',
      degree: '学士',
      major: '行政管理',
      startDate: '2014-09 - 2018-06',
      description: '连续三年获得校级优秀学生奖学金，全国大学生英语竞赛一等奖，担任院学生会主席。'
    }
  ],
  projects: [
    {
      id: 'proj-1',
      name: '千万级用户数字化转型项目',
      role: '项目总负责人 / PM',
      link: 'zhangsan.me/project-digital',
      startDate: '2024-04',
      endDate: '2024-09',
      techStack: 'Spring Boot, React, Docker, Redis, MySQL',
      description: '主导传统企业向数字化办公平台迁移的整体规划与实施。协调外部供应商及内部研发共 80 余人，历时 6 个月成功上线，实现全集团 15,000+ 员工无缝切换，运营成本降低 20%。'
    },
    {
      id: 'proj-2',
      name: '跨部门敏捷转型与提效工程',
      role: '敏捷教练 (Agile Coach)',
      link: 'zhangsan.me/project-agile',
      startDate: '2024-10',
      endDate: '2025-03',
      techStack: 'Scrum, Jira, OKRs, Confluence',
      description: '针对研发与运营协同效率低下的痛点，制定并推行了量身定制的敏捷协作方案。通过培训与实战带教，帮助 3 个核心团队建立起高效的自组织工作流，项目交付周期中位数从 21 天缩短至 12 天。'
    }
  ],
  skills: [
    {
      id: 'skill-1',
      category: '项目管理核心',
      tags: '项目生命周期管理, 敏捷项目管理 (Scrum/Kanban), 风险评估与控制, 资源协调与预算控制, OKR 目标管理'
    },
    {
      id: 'skill-2',
      category: '运营与数据分析',
      tags: '业务流程优化 (SOP), 数据指标体系建设, 竞品分析, 商业智能 (BI) 工具, 用户行为分析'
    },
    {
      id: 'skill-3',
      category: '职场软实力 & 认证',
      tags: 'PMP 认证, ACP 敏捷认证, 跨部门沟通与冲突解决, 演讲与商业汇报, 团队领导力, 危机处理'
    }
  ],
  sectionOrder: ['summary', 'experience', 'projects', 'education', 'skills'],
  sectionVisibility: {
    personal: true,
    summary: true,
    experience: true,
    education: true,
    projects: true,
    skills: true
  },
  sectionColumns: { ...DEFAULT_SECTION_COLUMNS },
  theme: 'theme-navy',
  font: 'font-sans',
  spacing: 'spacing-normal',
  template: 'modern'
};
