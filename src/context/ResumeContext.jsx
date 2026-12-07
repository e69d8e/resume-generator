import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { DEFAULT_STATE, FORM_CONFIGS, DEFAULT_SECTION_COLUMNS } from '../constants/defaultState.js';
import {
  loadDraftsStore,
  saveDraftsStore,
  createDraftRecord,
  duplicateDraftRecord,
  buildRoleStarterState,
  buildBlankStarterState,
  normalizeDraftRole,
  getDraftRoleMeta
} from '../utils/storage.js';
import { loadAiConfig, saveAiConfig, clearAiConfig, DEFAULT_AI_CONFIG } from '../utils/aiClient.js';
import { updateTagInTagsString } from '../utils/skills.js';
import { generateId } from '../utils/id.js';
import { subscribeToyPageClose } from '../utils/toySdk.js';
import { useToyRuntime } from '../hooks/useToyRuntime.js';

// 数据与 UI 状态拆成两个 Context：简历数据（state/drafts 及其操作）变化频率高，
// UI 状态（缩放/tab/toast/弹窗等）变化频率低。拆分后编辑文本不会让只关心
// UI 的组件跟着重渲染，反之亦然。所有 action 均为稳定引用。
const DataContext = createContext(null);
const UIContext = createContext(null);

function syncActiveStateIntoDrafts(drafts, activeDraftId, currentState, touchUpdatedAt = true) {
  const now = Date.now();
  return drafts.map(draft => (
    draft.id === activeDraftId
      ? { ...draft, data: currentState, updatedAt: touchUpdatedAt ? now : draft.updatedAt }
      : draft
  ));
}

export function ResumeProvider({ children }) {
  const initialStoreRef = useRef(null);
  if (!initialStoreRef.current) {
    initialStoreRef.current = loadDraftsStore();
  }

  const [drafts, setDrafts] = useState(() => initialStoreRef.current.drafts);
  const [activeDraftId, setActiveDraftId] = useState(() => initialStoreRef.current.activeDraftId);
  const [state, setState] = useState(() => {
    const store = initialStoreRef.current;
    const found = store.drafts.find(d => d.id === store.activeDraftId) || store.drafts[0];
    return found ? found.data : structuredClone(DEFAULT_STATE);
  });

  const [zoom, setZoom] = useState(1.0);
  const [fitScreen, setFitScreen] = useState(false);
  const [activeTab, setActiveTab] = useState('tab-content');
  const [isSyncing, setIsSyncing] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [cropModal, setCropModal] = useState({ isOpen: false, imageUrl: '' });
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [draftModalOpen, setDraftModalOpen] = useState(false);
  const [aiModal, setAiModal] = useState({
    isOpen: false,
    tab: 'star',
    targetSection: 'projects',
    targetItemId: ''
  });
  const [aiConfig, setAiConfig] = useState(() => loadAiConfig());

  const { capabilities: toyCapabilities, containerState: toyContainerState } = useToyRuntime();

  const saveTimerRef = useRef(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const draftsRef = useRef(drafts);
  draftsRef.current = drafts;
  const activeDraftIdRef = useRef(activeDraftId);
  activeDraftIdRef.current = activeDraftId;
  const storageWarnedRef = useRef(false);
  const skipNextAutoSaveRef = useRef(false);

  const showToast = useCallback((message, type = 'success', options = {}) => {
    const id = Date.now() + Math.random();
    const duration = options.duration ?? (type === 'error' ? 6000 : 3200);
    setToasts(prev => [...prev, { id, message, type, action: options.action }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, duration);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const persistStore = useCallback((nextDrafts, nextActiveId) => {
    const saved = saveDraftsStore({
      activeDraftId: nextActiveId,
      drafts: nextDrafts
    });
    if (!saved) {
      setSaveFailed(true);
      if (!storageWarnedRef.current) {
        storageWarnedRef.current = true;
        showToast('存储空间不足，最新更改未能保存！请尝试更换更小的头像或清理多余草稿', 'error');
      }
    } else {
      setSaveFailed(false);
      storageWarnedRef.current = false;
    }
    return saved;
  }, [showToast]);

  // Debounced auto-save to localStorage (syncs active draft into drafts store)
  useEffect(() => {
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      setIsSyncing(false);
      return;
    }
    setIsSyncing(true);
    setSaveFailed(false);
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      const syncedDrafts = syncActiveStateIntoDrafts(
        draftsRef.current,
        activeDraftIdRef.current,
        stateRef.current,
        true
      );
      draftsRef.current = syncedDrafts;
      setDrafts(syncedDrafts);
      persistStore(syncedDrafts, activeDraftIdRef.current);
      setIsSyncing(false);
    }, 300);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [state, persistStore]);

  // 关闭/刷新页面时立即落盘，消除防抖窗口内的更改丢失
  useEffect(() => {
    const flushPendingSave = () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        const syncedDrafts = syncActiveStateIntoDrafts(
          draftsRef.current,
          activeDraftIdRef.current,
          stateRef.current,
          true
        );
        draftsRef.current = syncedDrafts;
        saveDraftsStore({
          activeDraftId: activeDraftIdRef.current,
          drafts: syncedDrafts
        });
      }
    };
    window.addEventListener('beforeunload', flushPendingSave);
    window.addEventListener('pagehide', flushPendingSave);
    // B站 App WebView 销毁前尽力落盘（SDK 不保证送达，仅作防抖窗口的补充兜底）
    const offToyPageClose = subscribeToyPageClose(flushPendingSave);
    return () => {
      window.removeEventListener('beforeunload', flushPendingSave);
      window.removeEventListener('pagehide', flushPendingSave);
      offToyPageClose();
    };
  }, []);

  // 立即将挂起编辑同步回草稿表，确保切换/复制/删除草稿前绝不丢失防抖窗口内输入
  const flushActiveDraftInMemory = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const synced = syncActiveStateIntoDrafts(
      draftsRef.current,
      activeDraftIdRef.current,
      stateRef.current,
      false
    );
    draftsRef.current = synced;
    return synced;
  }, []);

  const openCropModal = useCallback((imageUrl) => {
    setCropModal({ isOpen: true, imageUrl });
  }, []);

  const closeCropModal = useCallback(() => {
    setCropModal({ isOpen: false, imageUrl: '' });
  }, []);

  const openQrModal = useCallback(() => {
    setQrModalOpen(true);
  }, []);

  const closeQrModal = useCallback(() => {
    setQrModalOpen(false);
  }, []);

  const openDraftModal = useCallback(() => {
    setDraftModalOpen(true);
  }, []);

  const closeDraftModal = useCallback(() => {
    setDraftModalOpen(false);
  }, []);

  const openAiModal = useCallback((options = {}) => {
    setAiModal(prev => ({
      isOpen: true,
      tab: options.tab || prev.tab || 'star',
      targetSection: options.targetSection || prev.targetSection || 'projects',
      targetItemId: options.targetItemId ?? prev.targetItemId ?? ''
    }));
  }, []);

  const closeAiModal = useCallback(() => {
    setAiModal(prev => ({ ...prev, isOpen: false }));
  }, []);

  const updateAiConfig = useCallback((nextConfig) => {
    const saved = saveAiConfig(nextConfig);
    setAiConfig(loadAiConfig());
    return saved;
  }, []);

  const resetAiConfig = useCallback(() => {
    clearAiConfig();
    setAiConfig({ ...DEFAULT_AI_CONFIG });
  }, []);

  // Multi-draft actions
  const switchDraft = useCallback((targetDraftId) => {
    if (!targetDraftId || targetDraftId === activeDraftIdRef.current) return;
    const syncedDrafts = flushActiveDraftInMemory();
    const target = syncedDrafts.find(d => d.id === targetDraftId);
    if (!target) return;

    skipNextAutoSaveRef.current = true;
    activeDraftIdRef.current = target.id;
    stateRef.current = target.data;
    setDrafts(syncedDrafts);
    setActiveDraftId(target.id);
    setState(target.data);
    persistStore(syncedDrafts, target.id);
    showToast(`已切换至「${target.name}」`, 'info');
  }, [flushActiveDraftInMemory, persistStore, showToast]);

  const createDraft = useCallback(({ name = '', role = 'backend', source = 'template' } = {}) => {
    const syncedDrafts = flushActiveDraftInMemory();
    const currentState = stateRef.current;
    const normalizedRole = normalizeDraftRole(role);
    const roleMeta = getDraftRoleMeta(normalizedRole);

    let initialData;
    if (source === 'clone') {
      initialData = structuredClone(currentState);
      if (normalizedRole !== 'general') {
        initialData.personal = {
          ...initialData.personal,
          title: initialData.personal?.title || roleMeta.defaultTitle
        };
      }
    } else if (source === 'blank') {
      initialData = buildBlankStarterState(normalizedRole, currentState.personal);
    } else {
      initialData = buildRoleStarterState(normalizedRole, currentState.personal, currentState.education);
    }

    const newDraft = createDraftRecord({
      name: name.trim() || `${roleMeta.label}开发简历`,
      role: normalizedRole,
      data: initialData
    });

    const nextDrafts = [newDraft, ...syncedDrafts];
    skipNextAutoSaveRef.current = true;
    draftsRef.current = nextDrafts;
    activeDraftIdRef.current = newDraft.id;
    stateRef.current = newDraft.data;
    setDrafts(nextDrafts);
    setActiveDraftId(newDraft.id);
    setState(newDraft.data);
    persistStore(nextDrafts, newDraft.id);
    showToast(`已创建「${newDraft.name}」并切换为当前编辑`);
    return newDraft;
  }, [flushActiveDraftInMemory, persistStore, showToast]);

  const duplicateDraft = useCallback((sourceDraftId) => {
    const syncedDrafts = flushActiveDraftInMemory();
    const targetId = sourceDraftId || activeDraftIdRef.current;
    const sourceIndex = syncedDrafts.findIndex(d => d.id === targetId);
    const source = sourceIndex >= 0 ? syncedDrafts[sourceIndex] : syncedDrafts[0];
    if (!source) return null;

    const duplicated = duplicateDraftRecord(source, syncedDrafts.map(d => d.name));
    const nextDrafts = [...syncedDrafts];
    nextDrafts.splice(sourceIndex + 1, 0, duplicated);

    skipNextAutoSaveRef.current = true;
    draftsRef.current = nextDrafts;
    activeDraftIdRef.current = duplicated.id;
    stateRef.current = duplicated.data;
    setDrafts(nextDrafts);
    setActiveDraftId(duplicated.id);
    setState(duplicated.data);
    persistStore(nextDrafts, duplicated.id);
    showToast(`已复制生成「${duplicated.name}」`);
    return duplicated;
  }, [flushActiveDraftInMemory, persistStore, showToast]);

  const renameDraft = useCallback((draftId, nextName) => {
    const trimmed = String(nextName || '').trim().slice(0, 60);
    if (!trimmed) return false;
    const syncedDrafts = flushActiveDraftInMemory();
    const nextDrafts = syncedDrafts.map(d => (
      d.id === draftId ? { ...d, name: trimmed, updatedAt: Date.now() } : d
    ));
    draftsRef.current = nextDrafts;
    setDrafts(nextDrafts);
    persistStore(nextDrafts, activeDraftIdRef.current);
    showToast(`草稿已重命名为「${trimmed}」`);
    return true;
  }, [flushActiveDraftInMemory, persistStore, showToast]);

  const updateDraftRole = useCallback((draftId, nextRole) => {
    const normalized = normalizeDraftRole(nextRole);
    const syncedDrafts = flushActiveDraftInMemory();
    const nextDrafts = syncedDrafts.map(d => (
      d.id === draftId ? { ...d, role: normalized, updatedAt: Date.now() } : d
    ));
    draftsRef.current = nextDrafts;
    setDrafts(nextDrafts);
    persistStore(nextDrafts, activeDraftIdRef.current);
  }, [flushActiveDraftInMemory, persistStore]);

  const deleteDraft = useCallback((draftId) => {
    const syncedDrafts = flushActiveDraftInMemory();
    if (syncedDrafts.length <= 1) {
      showToast('至少保留一份简历草稿，无法删除最后一份', 'info');
      return false;
    }

    const index = syncedDrafts.findIndex(d => d.id === draftId);
    if (index < 0) return false;
    const removed = syncedDrafts[index];
    const nextDrafts = syncedDrafts.filter(d => d.id !== draftId);

    const deletingActive = draftId === activeDraftIdRef.current;
    const nextActiveDraft = deletingActive
      ? (nextDrafts[Math.min(index, nextDrafts.length - 1)] || nextDrafts[0])
      : nextDrafts.find(d => d.id === activeDraftIdRef.current) || nextDrafts[0];

    draftsRef.current = nextDrafts;
    setDrafts(nextDrafts);

    if (deletingActive && nextActiveDraft) {
      skipNextAutoSaveRef.current = true;
      activeDraftIdRef.current = nextActiveDraft.id;
      stateRef.current = nextActiveDraft.data;
      setActiveDraftId(nextActiveDraft.id);
      setState(nextActiveDraft.data);
    }

    persistStore(nextDrafts, activeDraftIdRef.current);

    showToast(`已删除「${removed.name}」`, 'info', {
      duration: 6000,
      action: {
        label: '撤销',
        onClick: () => {
          const currentDrafts = flushActiveDraftInMemory();
          if (currentDrafts.some(d => d.id === removed.id)) return;
          const restored = [...currentDrafts];
          restored.splice(Math.min(index, restored.length), 0, removed);
          skipNextAutoSaveRef.current = true;
          draftsRef.current = restored;
          activeDraftIdRef.current = removed.id;
          stateRef.current = removed.data;
          setDrafts(restored);
          setActiveDraftId(removed.id);
          setState(removed.data);
          persistStore(restored, removed.id);
        }
      }
    });
    return true;
  }, [flushActiveDraftInMemory, persistStore, showToast]);

  const resetState = useCallback(() => {
    const reset = structuredClone(DEFAULT_STATE);
    const syncedDrafts = syncActiveStateIntoDrafts(
      draftsRef.current,
      activeDraftIdRef.current,
      reset,
      true
    );
    skipNextAutoSaveRef.current = true;
    draftsRef.current = syncedDrafts;
    stateRef.current = reset;
    setDrafts(syncedDrafts);
    setState(reset);
    persistStore(syncedDrafts, activeDraftIdRef.current);
    showToast('当前版本已重置为默认数据');
  }, [persistStore, showToast]);

  const updatePersonal = useCallback((field, value) => {
    setState(prev => ({
      ...prev,
      personal: { ...prev.personal, [field]: value }
    }));
  }, []);

  const updateSummary = useCallback((value) => {
    setState(prev => ({
      ...prev,
      summary: value
    }));
  }, []);

  const addSubitem = useCallback((sectionType) => {
    const config = FORM_CONFIGS[sectionType];
    if (!config) return;
    const newItem = {
      id: generateId(config.idPrefix),
      ...config.newItem
    };
    setState(prev => ({
      ...prev,
      [sectionType]: [...prev[sectionType], newItem]
    }));
  }, []);

  const updateSubitem = useCallback((sectionType, id, field, value) => {
    setState(prev => ({
      ...prev,
      [sectionType]: prev[sectionType].map(item =>
        item.id === id ? { ...item, [field]: value } : item
      )
    }));
  }, []);

  const updateSkillTag = useCallback((skillId, tagIndex, value) => {
    setState(prev => ({
      ...prev,
      skills: prev.skills.map(item =>
        item.id === skillId
          ? { ...item, tags: updateTagInTagsString(item.tags, tagIndex, value) }
          : item
      )
    }));
  }, []);

  const appendSkillTag = useCallback((tag, preferredCategory = '岗位核心技能') => {
    const cleanTag = String(tag || '').trim();
    if (!cleanTag) return false;

    const currentSkills = stateRef.current.skills || [];
    const exists = currentSkills.some(group =>
      String(group.tags || '')
        .split(',')
        .map(t => t.trim().toLowerCase())
        .includes(cleanTag.toLowerCase())
    );
    if (exists) {
      showToast(`技能栏已包含「${cleanTag}」`, 'info');
      return false;
    }

    setState(prev => {
      const skills = Array.isArray(prev.skills) ? [...prev.skills] : [];
      if (skills.length === 0) {
        return {
          ...prev,
          skills: [{ id: generateId('skill'), category: preferredCategory, tags: cleanTag }]
        };
      }
      const targetIndex = skills.length - 1;
      const target = skills[targetIndex];
      const existingTags = String(target.tags || '').trim();
      skills[targetIndex] = {
        ...target,
        tags: existingTags ? `${existingTags}, ${cleanTag}` : cleanTag
      };
      return { ...prev, skills };
    });

    showToast(`已将「${cleanTag}」添加到专业技能`);
    return true;
  }, [showToast]);

  const deleteSubitem = useCallback((sectionType, id) => {
    const list = stateRef.current[sectionType] || [];
    const index = list.findIndex(item => item.id === id);
    const removed = index >= 0 ? list[index] : null;

    setState(prev => ({
      ...prev,
      [sectionType]: prev[sectionType].filter(item => item.id !== id)
    }));

    if (!removed) return;
    showToast('已删除条目', 'info', {
      duration: 6000,
      action: {
        label: '撤销',
        onClick: () => {
          setState(prev => {
            const current = prev[sectionType] || [];
            if (current.some(item => item.id === removed.id)) return prev;
            const restored = [...current];
            restored.splice(Math.min(index, restored.length), 0, removed);
            return { ...prev, [sectionType]: restored };
          });
        }
      }
    });
  }, [showToast]);

  const moveSubitem = useCallback((sectionType, index, direction) => {
    setState(prev => {
      const list = [...prev[sectionType]];
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= list.length) return prev;
      const [moved] = list.splice(index, 1);
      list.splice(targetIndex, 0, moved);
      return { ...prev, [sectionType]: list };
    });
  }, []);

  const toggleSectionColumn = useCallback((section) => {
    setState(prev => {
      const cols = { ...(prev.sectionColumns || DEFAULT_SECTION_COLUMNS) };
      cols[section] = (cols[section] || 'left') === 'left' ? 'right' : 'left';
      return { ...prev, sectionColumns: cols };
    });
  }, []);

  const toggleSectionVisibility = useCallback((section, isVisible) => {
    setState(prev => ({
      ...prev,
      sectionVisibility: {
        ...prev.sectionVisibility,
        [section]: isVisible
      }
    }));
  }, []);

  const reorderSections = useCallback((fromIndex, toIndex) => {
    setState(prev => {
      const order = [...prev.sectionOrder];
      if (fromIndex < 0 || fromIndex >= order.length || toIndex < 0 || toIndex >= order.length) {
        return prev;
      }
      const [moved] = order.splice(fromIndex, 1);
      order.splice(toIndex, 0, moved);
      return { ...prev, sectionOrder: order };
    });
  }, []);

  const setTheme = useCallback((theme) => {
    setState(prev => ({ ...prev, theme }));
  }, []);

  const setFont = useCallback((font) => {
    setState(prev => ({ ...prev, font }));
  }, []);

  const setSpacing = useCallback((spacing) => {
    setState(prev => ({ ...prev, spacing }));
  }, []);

  const setTemplate = useCallback((template) => {
    setState(prev => ({ ...prev, template }));
  }, []);

  const activeDraft = useMemo(
    () => drafts.find(d => d.id === activeDraftId) || drafts[0],
    [drafts, activeDraftId]
  );

  const dataValue = useMemo(() => ({
    state,
    setState,
    drafts,
    activeDraftId,
    activeDraft,
    switchDraft,
    createDraft,
    duplicateDraft,
    renameDraft,
    updateDraftRole,
    deleteDraft,
    resetState,
    updatePersonal,
    updateSummary,
    addSubitem,
    updateSubitem,
    updateSkillTag,
    appendSkillTag,
    deleteSubitem,
    moveSubitem,
    toggleSectionColumn,
    toggleSectionVisibility,
    reorderSections,
    setTheme,
    setFont,
    setSpacing,
    setTemplate
  }), [
    state,
    drafts,
    activeDraftId,
    activeDraft,
    switchDraft,
    createDraft,
    duplicateDraft,
    renameDraft,
    updateDraftRole,
    deleteDraft,
    resetState,
    updatePersonal,
    updateSummary,
    addSubitem,
    updateSubitem,
    updateSkillTag,
    appendSkillTag,
    deleteSubitem,
    moveSubitem,
    toggleSectionColumn,
    toggleSectionVisibility,
    reorderSections,
    setTheme,
    setFont,
    setSpacing,
    setTemplate
  ]);

  const uiValue = useMemo(() => ({
    zoom,
    setZoom,
    fitScreen,
    setFitScreen,
    activeTab,
    setActiveTab,
    isSyncing,
    saveFailed,
    toasts,
    showToast,
    dismissToast,
    cropModal,
    openCropModal,
    closeCropModal,
    qrModalOpen,
    openQrModal,
    closeQrModal,
    draftModalOpen,
    openDraftModal,
    closeDraftModal,
    aiModal,
    openAiModal,
    closeAiModal,
    aiConfig,
    updateAiConfig,
    resetAiConfig,
    toyCapabilities,
    toyContainerState
  }), [
    zoom,
    fitScreen,
    activeTab,
    isSyncing,
    saveFailed,
    toasts,
    showToast,
    dismissToast,
    cropModal,
    openCropModal,
    closeCropModal,
    qrModalOpen,
    openQrModal,
    closeQrModal,
    draftModalOpen,
    openDraftModal,
    closeDraftModal,
    aiModal,
    openAiModal,
    closeAiModal,
    aiConfig,
    updateAiConfig,
    resetAiConfig,
    toyCapabilities,
    toyContainerState
  ]);

  return (
    <DataContext.Provider value={dataValue}>
      <UIContext.Provider value={uiValue}>
        {children}
      </UIContext.Provider>
    </DataContext.Provider>
  );
}

export function useResumeData() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useResumeData must be used within a ResumeProvider');
  }
  return context;
}

export function useResumeUI() {
  const context = useContext(UIContext);
  if (!context) {
    throw new Error('useResumeUI must be used within a ResumeProvider');
  }
  return context;
}
