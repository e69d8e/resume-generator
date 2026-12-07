import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DEFAULT_STATE } from '../src/constants/defaultState.js';
import {
  DRAFTS_STORAGE_KEY,
  saveStateToLocalStorage,
  loadDraftsStore,
  saveDraftsStore,
  createDraftRecord,
  duplicateDraftRecord,
  buildUniqueCopyName,
  buildRoleStarterState,
  buildBlankStarterState
} from '../src/utils/storage.js';

describe('Multi-draft version storage & role presets', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('migrates legacy single-resume resumify_state losslessly into drafts store', () => {
    const legacy = structuredClone(DEFAULT_STATE);
    legacy.personal.name = '老用户王明';
    saveStateToLocalStorage(legacy);

    const store = loadDraftsStore();
    expect(store.drafts).toHaveLength(1);
    expect(store.activeDraftId).toBe(store.drafts[0].id);
    expect(store.drafts[0].data.personal.name).toBe('老用户王明');
  });

  it('builds role-tailored starter states for backend, frontend, mobile, and fullstack while preserving personal info', () => {
    const customPersonal = {
      ...DEFAULT_STATE.personal,
      name: '林深',
      email: 'linshen@dev.io',
      phone: '139-0000-1111'
    };

    for (const role of ['backend', 'frontend', 'mobile', 'fullstack']) {
      const built = buildRoleStarterState(role, customPersonal);
      expect(built.personal.name).toBe('林深');
      expect(built.personal.email).toBe('linshen@dev.io');
      expect(built.personal.phone).toBe('139-0000-1111');
      expect(built.experience.length).toBeGreaterThan(0);
      expect(built.projects.length).toBeGreaterThan(0);
      expect(built.skills.length).toBeGreaterThan(0);
    }

    const backendState = buildRoleStarterState('backend', customPersonal);
    expect(backendState.personal.title).toContain('后端');
    const mobileState = buildRoleStarterState('mobile', customPersonal);
    expect(mobileState.personal.title).toContain('移动端');
  });

  it('builds blank starter state keeping personal contact info', () => {
    const blank = buildBlankStarterState('fullstack', { ...DEFAULT_STATE.personal, name: '陈墨' });
    expect(blank.personal.name).toBe('陈墨');
    expect(blank.personal.title).toContain('全栈');
    expect(blank.summary).toBe('');
    expect(blank.experience).toEqual([]);
    expect(blank.projects).toEqual([]);
    expect(blank.skills).toEqual([]);
  });

  it('duplicates drafts with unique incrementing copy names and independent deep clones', () => {
    const original = createDraftRecord({
      name: '后端开发',
      role: 'backend',
      data: buildRoleStarterState('backend')
    });

    const copy1 = duplicateDraftRecord(original, ['后端开发']);
    expect(copy1.name).toBe('后端开发 (副本)');
    expect(copy1.id).not.toBe(original.id);
    expect(copy1.role).toBe('backend');

    const copy2 = duplicateDraftRecord(copy1, ['后端开发', '后端开发 (副本)']);
    expect(copy2.name).toBe('后端开发 (副本 2)');

    // 深拷贝隔离：修改副本不影响原稿
    copy1.data.personal.name = '已修改副本';
    expect(original.data.personal.name).not.toBe('已修改副本');
    expect(buildUniqueCopyName('前端简历', ['前端简历', '前端简历 (副本)', '前端简历 (副本 2)'])).toBe('前端简历 (副本 3)');
  });

  it('round-trips multiple drafts, sanitizes corrupt entries, and reports quota errors', () => {
    const d1 = createDraftRecord({ name: '后端主版', role: 'backend', data: buildRoleStarterState('backend') });
    const d2 = createDraftRecord({ name: '前端特供', role: 'frontend', data: buildRoleStarterState('frontend') });

    expect(saveDraftsStore({ activeDraftId: d2.id, drafts: [d1, d2] })).toBe(true);

    const loaded = loadDraftsStore();
    expect(loaded.drafts).toHaveLength(2);
    expect(loaded.activeDraftId).toBe(d2.id);
    expect(loaded.drafts[0].role).toBe('backend');
    expect(loaded.drafts[1].role).toBe('frontend');

    // 破坏性数据消毒：未知 role 回退 general、无效 activeDraftId 回退首项
    localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify({
      version: 1,
      activeDraftId: 'non-existent',
      drafts: [
        { id: 'dup', name: '第一份', role: 'unknown-role', data: { personal: { name: 'A' } } },
        { id: 'dup', name: '第二份', role: 'mobile', data: { personal: { name: 'B' } } }
      ]
    }));
    const repaired = loadDraftsStore();
    expect(repaired.drafts).toHaveLength(2);
    expect(repaired.drafts[0].role).toBe('general');
    expect(repaired.drafts[0].id).not.toBe(repaired.drafts[1].id);
    expect(repaired.activeDraftId).toBe(repaired.drafts[0].id);

    // 配额失败返回 false
    const quotaError = Object.assign(new Error('QuotaExceededError'), { name: 'QuotaExceededError' });
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => { throw quotaError; },
      removeItem: () => {},
      clear: () => {}
    });
    expect(saveDraftsStore({ activeDraftId: d1.id, drafts: [d1] })).toBe(false);
    expect(consoleSpy).toHaveBeenCalled();
  });
});
