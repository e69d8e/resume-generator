import {
  DEFAULT_STATE,
  FORM_CONFIGS,
  SECTION_NAMES,
  TEMPLATES,
  COLOR_PRESETS,
  FONTS,
  SPACINGS,
  AVATAR_SHAPES,
  DRAFT_ROLES,
  ROLE_STARTER_PRESETS
} from '../constants/defaultState.js';
import { generateId } from './id.js';

const STORAGE_KEY = 'resumify_state';
const STORAGE_VERSION = 1;
export const DRAFTS_STORAGE_KEY = 'resumify_drafts_v1';
const DRAFTS_STORAGE_VERSION = 1;

const SECTION_KEYS = Object.keys(SECTION_NAMES);
// 导入文件必须至少命中两个已知字段，避免把任意 JSON（甚至 localStorage 的
// {version,data} 包装）当成简历数据，导致"导入成功"但内容被静默重置
const RESUME_KEYS = [
  'personal', 'summary', 'experience', 'education', 'projects', 'skills',
  'sectionOrder', 'sectionVisibility', 'sectionColumns', 'theme', 'font', 'spacing', 'template'
];
const VALID_TEMPLATES = TEMPLATES.map(t => t.id);
const VALID_THEMES = COLOR_PRESETS.map(t => t.id);
const VALID_FONTS = FONTS.map(f => f.id);
const VALID_SPACINGS = SPACINGS.map(s => s.id);
const VALID_AVATAR_SHAPES = AVATAR_SHAPES.map(s => s.id);
const VALID_DRAFT_ROLES = DRAFT_ROLES.map(r => r.id);

function coerceText(value) {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

function pickEnum(value, validIds, fallback) {
  return validIds.includes(value) ? value : fallback;
}

// 导入数据不可信：只保留已知字段并强制转字符串，字段缺失时保留默认值
function sanitizePersonal(loadedPersonal, basePersonal) {
  const personal = { ...basePersonal };
  Object.keys(basePersonal).forEach(field => {
    if (!(field in loadedPersonal)) return;
    if (field === 'avatarShape') {
      personal.avatarShape = pickEnum(loadedPersonal[field], VALID_AVATAR_SHAPES, basePersonal.avatarShape);
    } else {
      personal[field] = coerceText(loadedPersonal[field]);
    }
  });
  return personal;
}

// 数组条目过滤非对象元素、补齐缺失或重复的 id，避免 data-path / React key 出现 undefined
function sanitizeSection(loadedItems, sectionKey) {
  if (!Array.isArray(loadedItems)) return null;
  const config = FORM_CONFIGS[sectionKey];
  const fields = config ? Object.keys(config.newItem) : null;
  const seenIds = new Set();
  const items = [];
  loadedItems.forEach((raw, index) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
    const item = {};
    if (fields) {
      fields.forEach(f => { item[f] = coerceText(raw[f]); });
    } else {
      Object.keys(raw).forEach(f => { item[f] = coerceText(raw[f]); });
    }
    const rawId = typeof raw.id === 'string' ? raw.id : '';
    item.id = rawId && !seenIds.has(rawId) ? rawId : generateId(config ? config.idPrefix : sectionKey);
    seenIds.add(item.id);
    items.push(item);
  });
  return items;
}

export function mergeState(baseState, loadedState) {
  if (!loadedState || typeof loadedState !== 'object') {
    return structuredClone(baseState);
  }
  const result = structuredClone(baseState);

  if (loadedState.personal && typeof loadedState.personal === 'object' && !Array.isArray(loadedState.personal)) {
    result.personal = sanitizePersonal(loadedState.personal, result.personal);
  }

  if (typeof loadedState.summary === 'string') {
    result.summary = loadedState.summary;
  }

  ['experience', 'education', 'projects', 'skills'].forEach(sec => {
    const sanitized = sanitizeSection(loadedState[sec], sec);
    if (sanitized !== null) {
      result[sec] = sanitized;
    }
  });

  if (Array.isArray(loadedState.sectionOrder)) {
    const order = [...new Set(loadedState.sectionOrder.filter(key => SECTION_KEYS.includes(key)))];
    // 补齐缺失项：SectionSorter 只渲染 order 中的模块，缺失的模块将永远无法在界面上恢复
    SECTION_KEYS.forEach(key => {
      if (!order.includes(key)) order.push(key);
    });
    if (order.length > 0) {
      result.sectionOrder = order;
    }
  }

  if (loadedState.sectionVisibility && typeof loadedState.sectionVisibility === 'object') {
    const visibility = { ...result.sectionVisibility };
    SECTION_KEYS.forEach(key => {
      if (key in loadedState.sectionVisibility) {
        visibility[key] = loadedState.sectionVisibility[key] !== false;
      }
    });
    result.sectionVisibility = visibility;
  }

  if (loadedState.sectionColumns && typeof loadedState.sectionColumns === 'object') {
    const columns = { ...result.sectionColumns };
    SECTION_KEYS.forEach(key => {
      if (key in loadedState.sectionColumns) {
        columns[key] = loadedState.sectionColumns[key] === 'right' ? 'right' : 'left';
      }
    });
    result.sectionColumns = columns;
  }

  result.theme = pickEnum(loadedState.theme, VALID_THEMES, result.theme);
  result.font = pickEnum(loadedState.font, VALID_FONTS, result.font);
  result.spacing = pickEnum(loadedState.spacing, VALID_SPACINGS, result.spacing);
  result.template = pickEnum(loadedState.template, VALID_TEMPLATES, result.template);

  return result;
}

export function isResumeStateLike(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  // 未命名字段的空对象（如 {}) 不算简历数据
  return RESUME_KEYS.filter(key => key in value).length >= 2;
}

// 导入入口：兼容 { version, data } 包装与本工具导出的裸 state；无法识别时返回 null，
// 由调用方提示错误并保留用户现有数据
export function parseImportedState(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const payload = parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data) && 'version' in parsed
    ? parsed.data
    : parsed;
  if (!isResumeStateLike(payload)) return null;
  return mergeState(DEFAULT_STATE, payload);
}

export function loadStateFromLocalStorage() {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const item = localStorage.getItem(STORAGE_KEY);
    if (!item) return DEFAULT_STATE;
    const parsed = JSON.parse(item);
    // v1 起存储格式为 { version, data }；旧格式（裸 state 对象）继续兼容读取
    const loadedState = parsed && parsed.version === STORAGE_VERSION ? parsed.data : parsed;
    return mergeState(DEFAULT_STATE, loadedState);
  } catch (err) {
    console.warn('Failed to load state from localStorage:', err);
    return DEFAULT_STATE;
  }
}

export function saveStateToLocalStorage(state) {
  if (typeof window === 'undefined') return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, data: state }));
    return true;
  } catch (err) {
    console.error('Failed to save state to localStorage:', err);
    return false;
  }
}

export function exportStateAsJSON(state, draftName = '') {
  const jsonStr = JSON.stringify(state, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeName = (state?.personal?.name || 'resume').replace(/[\\/:*?"<>|]/g, '_').trim() || 'resume';
  const safeDraft = draftName ? `_${draftName.replace(/[\\/:*?"<>|]/g, '_').trim()}` : '';
  a.download = `${safeName}${safeDraft}_data.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ==========================================
// MULTI-DRAFT VERSION MANAGEMENT STORAGE
// ==========================================

export function normalizeDraftRole(role) {
  return VALID_DRAFT_ROLES.includes(role) ? role : 'general';
}

export function getDraftRoleMeta(role) {
  const normalized = normalizeDraftRole(role);
  return DRAFT_ROLES.find(r => r.id === normalized) || DRAFT_ROLES[DRAFT_ROLES.length - 1];
}

function rekeyItems(items, prefix) {
  return (items || []).map(item => ({
    ...item,
    id: generateId(prefix)
  }));
}

// 基于岗位生成初始简历数据，保留用户当前个人联系信息与头像，免去重复填写
export function buildRoleStarterState(role, basePersonal = null, baseEducation = null) {
  const normalizedRole = normalizeDraftRole(role);
  const roleMeta = getDraftRoleMeta(normalizedRole);
  const preset = ROLE_STARTER_PRESETS[normalizedRole];
  const base = structuredClone(DEFAULT_STATE);

  if (basePersonal && typeof basePersonal === 'object') {
    base.personal = sanitizePersonal(basePersonal, base.personal);
  }
  if (Array.isArray(baseEducation) && baseEducation.length > 0) {
    base.education = rekeyItems(baseEducation, 'edu');
  }

  if (!preset) {
    base.personal.title = basePersonal?.title || roleMeta.defaultTitle;
    return base;
  }

  return mergeState(DEFAULT_STATE, {
    ...base,
    template: preset.template || base.template,
    personal: {
      ...base.personal,
      title: preset.personal?.title || roleMeta.defaultTitle
    },
    summary: preset.summary ?? base.summary,
    experience: rekeyItems(preset.experience, 'exp'),
    projects: rekeyItems(preset.projects, 'proj'),
    skills: rekeyItems(preset.skills, 'skill')
  });
}

export function buildBlankStarterState(role, basePersonal = null) {
  const normalizedRole = normalizeDraftRole(role);
  const roleMeta = getDraftRoleMeta(normalizedRole);
  const base = structuredClone(DEFAULT_STATE);

  if (basePersonal && typeof basePersonal === 'object') {
    base.personal = sanitizePersonal(basePersonal, base.personal);
  }
  base.personal.title = roleMeta.defaultTitle;
  base.summary = '';
  base.experience = [];
  base.projects = [];
  base.education = [];
  base.skills = [];
  return base;
}

export function createDraftRecord({ name, role = 'general', data } = {}) {
  const now = Date.now();
  const normalizedRole = normalizeDraftRole(role);
  const roleMeta = getDraftRoleMeta(normalizedRole);
  const safeName = typeof name === 'string' && name.trim()
    ? name.trim().slice(0, 60)
    : `${roleMeta.label}简历`;

  return {
    id: generateId('draft'),
    name: safeName,
    role: normalizedRole,
    createdAt: now,
    updatedAt: now,
    data: mergeState(DEFAULT_STATE, data)
  };
}

export function buildUniqueCopyName(baseName, existingNames = []) {
  const cleanBase = (typeof baseName === 'string' && baseName.trim() ? baseName.trim() : '简历')
    .replace(/\s*\(副本(?:\s+\d+)?\)$/, '');
  const existingSet = new Set(existingNames.map(n => String(n || '').trim()));

  let candidate = `${cleanBase} (副本)`;
  if (!existingSet.has(candidate)) return candidate;

  let index = 2;
  while (existingSet.has(`${cleanBase} (副本 ${index})`)) {
    index += 1;
  }
  return `${cleanBase} (副本 ${index})`;
}

export function duplicateDraftRecord(draft, existingNames = []) {
  const now = Date.now();
  const clonedData = mergeState(DEFAULT_STATE, draft?.data || DEFAULT_STATE);
  return {
    id: generateId('draft'),
    name: buildUniqueCopyName(draft?.name || '简历', existingNames),
    role: normalizeDraftRole(draft?.role),
    createdAt: now,
    updatedAt: now,
    data: clonedData
  };
}

function sanitizeDraftRecord(raw, seenIds) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const rawId = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : '';
  const id = rawId && !seenIds.has(rawId) ? rawId : generateId('draft');
  seenIds.add(id);

  const role = normalizeDraftRole(raw.role);
  const roleMeta = getDraftRoleMeta(role);
  const name = typeof raw.name === 'string' && raw.name.trim()
    ? raw.name.trim().slice(0, 60)
    : `${roleMeta.label}简历`;

  const now = Date.now();
  const createdAt = Number.isFinite(raw.createdAt) ? raw.createdAt : now;
  const updatedAt = Number.isFinite(raw.updatedAt) ? raw.updatedAt : createdAt;

  return {
    id,
    name,
    role,
    createdAt,
    updatedAt,
    data: mergeState(DEFAULT_STATE, raw.data)
  };
}

function createInitialStoreFromSingleState(singleState) {
  const now = Date.now();
  const initialDraft = {
    id: 'draft-default',
    name: '默认简历',
    role: 'general',
    createdAt: now,
    updatedAt: now,
    data: mergeState(DEFAULT_STATE, singleState)
  };
  return {
    version: DRAFTS_STORAGE_VERSION,
    activeDraftId: initialDraft.id,
    drafts: [initialDraft]
  };
}

export function loadDraftsStore() {
  if (typeof window === 'undefined') {
    return createInitialStoreFromSingleState(DEFAULT_STATE);
  }
  try {
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.drafts) && parsed.drafts.length > 0) {
        const seenIds = new Set();
        const drafts = parsed.drafts
          .map(item => sanitizeDraftRecord(item, seenIds))
          .filter(Boolean);
        if (drafts.length > 0) {
          const activeExists = drafts.some(d => d.id === parsed.activeDraftId);
          return {
            version: DRAFTS_STORAGE_VERSION,
            activeDraftId: activeExists ? parsed.activeDraftId : drafts[0].id,
            drafts
          };
        }
      }
    }
  } catch (err) {
    console.warn('Failed to load drafts store from localStorage:', err);
  }

  // 首次升级或无多草稿记录时，无损迁移旧单份简历 resumify_state
  const legacyState = loadStateFromLocalStorage();
  return createInitialStoreFromSingleState(legacyState);
}

export function saveDraftsStore(store) {
  if (typeof window === 'undefined' || !store || !Array.isArray(store.drafts) || store.drafts.length === 0) {
    return false;
  }
  try {
    const payload = {
      version: DRAFTS_STORAGE_VERSION,
      activeDraftId: store.activeDraftId,
      drafts: store.drafts
    };
    localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.error('Failed to save drafts store to localStorage:', err);
    return false;
  }

  // 尽力同步当前活跃草稿到单份存储键，兼容外部依赖或旧版读取（不因镜像配额而判主存储失败）
  try {
    const active = store.drafts.find(d => d.id === store.activeDraftId) || store.drafts[0];
    if (active?.data) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, data: active.data }));
    }
  } catch {
    // 忽略镜像键写入失败
  }

  return true;
}
