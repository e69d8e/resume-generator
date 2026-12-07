import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  FileSearch,
  KeyRound,
  X,
  Eye,
  EyeOff,
  Loader,
  Check,
  Copy,
  Plus,
  AlertCircle,
  ShieldCheck,
  ArrowRight,
  Trash2,
  Zap
} from 'lucide-react';
import { useResumeData, useResumeUI } from '../../context/ResumeContext.jsx';
import { AI_PROVIDER_PRESETS } from '../../constants/defaultState.js';
import { getDraftRoleMeta } from '../../utils/storage.js';
import { analyzeJdLocally } from '../../utils/jdMatcher.js';
import {
  getProviderPreset,
  isAiConfigReady,
  testAiConnection,
  polishExperienceSTAR,
  analyzeJdGapWithAI
} from '../../utils/aiClient.js';

function isPointerOutsideDialog(event, dialog) {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

const MODAL_TABS = [
  { id: 'star', label: 'STAR 润色', icon: Sparkles },
  { id: 'jd', label: 'JD 关键词对比', icon: FileSearch },
  { id: 'settings', label: 'API 设置', icon: KeyRound }
];

const FOCUS_STYLES = [
  { id: 'metrics', label: '量化成果优先' },
  { id: 'tech', label: '技术深度优先' },
  { id: 'concise', label: '精炼控字数' }
];

const PRIORITY_LABELS = {
  high: '高优先',
  medium: '中优先',
  low: '可补充'
};

export default function AiAssistantModal() {
  const { state, activeDraft, updateSubitem, appendSkillTag } = useResumeData();
  const {
    aiModal,
    closeAiModal,
    aiConfig,
    updateAiConfig,
    resetAiConfig,
    showToast
  } = useResumeUI();

  const dialogRef = useRef(null);
  const abortRef = useRef(null);
  const tabRefs = [useRef(null), useRef(null), useRef(null)];
  const titleId = useId();
  const itemSelectId = useId();
  const jdTextareaId = useId();
  const providerId = useId();
  const baseUrlId = useId();
  const modelId = useId();
  const apiKeyId = useId();

  const [activeTab, setActiveTab] = useState('star');

  // STAR tab state
  const [selectedKey, setSelectedKey] = useState('');
  const [focusStyle, setFocusStyle] = useState('metrics');
  const [attachJdKeywords, setAttachJdKeywords] = useState(true);
  const [starLoading, setStarLoading] = useState(false);
  const [starError, setStarError] = useState('');
  const [starResult, setStarResult] = useState(null);
  const [editablePolished, setEditablePolished] = useState('');

  // JD tab state
  const [jdText, setJdText] = useState('');
  const [jdLoading, setJdLoading] = useState(false);
  const [jdError, setJdError] = useState('');
  const [jdResult, setJdResult] = useState(null);
  const [addedSkills, setAddedSkills] = useState(() => new Set());

  // Settings tab state
  const [formConfig, setFormConfig] = useState(() => ({ ...aiConfig }));
  const [showApiKey, setShowApiKey] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [testFeedback, setTestFeedback] = useState(null);

  const experienceOptions = useMemo(() => {
    const projectItems = (state.projects || []).map((item, idx) => ({
      key: `projects:${item.id}`,
      sectionType: 'projects',
      item,
      label: `[项目] ${item.name || `未命名项目 ${idx + 1}`}${item.role ? ` - ${item.role}` : ''}`
    }));
    const workItems = (state.experience || []).map((item, idx) => ({
      key: `experience:${item.id}`,
      sectionType: 'experience',
      item,
      label: `[工作] ${item.company || `未命名公司 ${idx + 1}`}${item.role ? ` - ${item.role}` : ''}`
    }));
    return [...projectItems, ...workItems];
  }, [state.projects, state.experience]);

  const selectedEntry = useMemo(
    () => experienceOptions.find(opt => opt.key === selectedKey) || experienceOptions[0] || null,
    [experienceOptions, selectedKey]
  );

  const configReady = isAiConfigReady(aiConfig);
  const roleMeta = getDraftRoleMeta(activeDraft?.role);
  const targetRoleLabel = state.personal?.title || roleMeta.defaultTitle;

  const jdMissingKeywordNames = useMemo(
    () => (jdResult?.missingKeywords || []).map(item => item.keyword).filter(Boolean),
    [jdResult]
  );

  // Sync dialog open/close and incoming target item when modal opens
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (aiModal.isOpen) {
      setActiveTab(aiModal.tab || 'star');
      setFormConfig({ ...aiConfig });
      setTestFeedback(null);
      if (aiModal.targetSection && aiModal.targetItemId) {
        setSelectedKey(`${aiModal.targetSection}:${aiModal.targetItemId}`);
        setStarResult(null);
        setEditablePolished('');
        setStarError('');
      }
      if (!dialog.open && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
    } else {
      abortRef.current?.abort();
      if (dialog.open) {
        dialog.close();
      }
    }
  }, [aiModal.isOpen, aiModal.tab, aiModal.targetSection, aiModal.targetItemId, aiConfig]);

  // Ensure selectedKey points to an existing item if drafts change
  useEffect(() => {
    if (experienceOptions.length === 0) {
      setSelectedKey('');
      return;
    }
    if (!experienceOptions.some(opt => opt.key === selectedKey)) {
      setSelectedKey(experienceOptions[0].key);
    }
  }, [experienceOptions, selectedKey]);

  // Native <dialog> close sync + Safari closedby fallback
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      abortRef.current?.abort();
      setStarLoading(false);
      setJdLoading(false);
      setTestingConn(false);
      closeAiModal();
    };
    dialog.addEventListener('close', handleClose);

    const supportsClosedBy =
      typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;
    let pressedOutside = false;

    const handlePointerDown = (event) => {
      pressedOutside = isPointerOutsideDialog(event, dialog);
    };
    const handlePointerUp = (event) => {
      if (pressedOutside && isPointerOutsideDialog(event, dialog)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    if (!supportsClosedBy) {
      dialog.addEventListener('pointerdown', handlePointerDown);
      dialog.addEventListener('pointerup', handlePointerUp);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (!supportsClosedBy) {
        dialog.removeEventListener('pointerdown', handlePointerDown);
        dialog.removeEventListener('pointerup', handlePointerUp);
      }
    };
  }, [closeAiModal]);

  const handleTabKeyDown = (e, index) => {
    let next = null;
    if (e.key === 'ArrowRight') next = (index + 1) % MODAL_TABS.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + MODAL_TABS.length) % MODAL_TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = MODAL_TABS.length - 1;
    if (next !== null) {
      e.preventDefault();
      setActiveTab(MODAL_TABS[next].id);
      requestAnimationFrame(() => tabRefs[next].current?.focus());
    }
  };

  const handleCancelRequest = () => {
    abortRef.current?.abort();
  };

  // === STAR Polish Handlers ===
  const handleRunStarPolish = async () => {
    if (!selectedEntry) {
      setStarError('当前简历暂无可润色的项目或工作经历，请先添加条目。');
      return;
    }
    if (!configReady) {
      setStarError('请先在「API 设置」中填入你自己的 API Key。');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStarLoading(true);
    setStarError('');
    try {
      const result = await polishExperienceSTAR(aiConfig, {
        sectionType: selectedEntry.sectionType,
        item: selectedEntry.item,
        targetRole: targetRoleLabel,
        focusStyle,
        jdKeywords: attachJdKeywords ? jdMissingKeywordNames : [],
        signal: controller.signal
      });
      setStarResult(result);
      setEditablePolished(result.polished);
    } catch (err) {
      setStarError(err?.message || 'STAR 润色失败，请检查配置后重试');
    } finally {
      setStarLoading(false);
    }
  };

  const handleApplyPolished = () => {
    if (!selectedEntry || !editablePolished.trim()) return;
    const { sectionType, item } = selectedEntry;
    const previousText = item.description || '';
    const nextText = editablePolished.trim();

    updateSubitem(sectionType, item.id, 'description', nextText);
    showToast('已将 STAR 润色内容应用到简历', 'success', {
      duration: 6000,
      action: {
        label: '撤销',
        onClick: () => updateSubitem(sectionType, item.id, 'description', previousText)
      }
    });
  };

  const handleCopyPolished = async () => {
    if (!editablePolished.trim()) return;
    try {
      await navigator.clipboard?.writeText(editablePolished.trim());
      showToast('已复制润色文本');
    } catch {
      showToast('复制失败，请手动全选复制', 'info');
    }
  };

  // === JD Gap Analysis Handlers ===
  const handleLocalJdScan = () => {
    if (!jdText.trim()) {
      setJdError('请先粘贴目标岗位 JD 内容');
      return;
    }
    setJdError('');
    const report = analyzeJdLocally(jdText, state);
    setJdResult(report);
    setAddedSkills(new Set());
  };

  const handleAiJdAnalysis = async () => {
    if (!jdText.trim()) {
      setJdError('请先粘贴目标岗位 JD 内容');
      return;
    }
    if (!configReady) {
      setJdError('AI 深度对比需要自填 API Key，请先前往「API 设置」填写，或使用下方「本地快速扫描（免 Key）」。');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setJdLoading(true);
    setJdError('');
    try {
      const report = await analyzeJdGapWithAI(aiConfig, {
        jdText,
        state,
        targetRole: targetRoleLabel,
        signal: controller.signal
      });
      setJdResult(report);
      setAddedSkills(new Set());
    } catch (err) {
      setJdError(err?.message || 'JD 对比分析失败，请重试');
    } finally {
      setJdLoading(false);
    }
  };

  const handleAddSkillKeyword = (keyword) => {
    const added = appendSkillTag(keyword);
    if (added) {
      setAddedSkills(prev => {
        const next = new Set(prev);
        next.add(keyword);
        return next;
      });
    }
  };

  // === API Settings Handlers ===
  const handleProviderChange = (nextProviderId) => {
    const preset = getProviderPreset(nextProviderId);
    setFormConfig(prev => ({
      ...prev,
      provider: preset.id,
      baseUrl: preset.id === 'custom' ? prev.baseUrl : preset.baseUrl,
      model: preset.id === 'custom' ? prev.model : preset.defaultModel
    }));
    setTestFeedback(null);
  };

  const handleSaveConfig = (e) => {
    e.preventDefault();
    const ok = updateAiConfig(formConfig);
    if (ok) {
      setTestFeedback({ type: 'success', text: '配置已保存在本机浏览器，未上传至任何服务器。' });
      showToast('AI 接口配置已保存');
    } else {
      setTestFeedback({ type: 'error', text: '保存失败，请检查浏览器存储权限。' });
    }
  };

  const handleTestConnection = async () => {
    if (!isAiConfigReady(formConfig)) {
      setTestFeedback({ type: 'error', text: '请先填写完整的 Base URL、Model 与 API Key。' });
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setTestingConn(true);
    setTestFeedback(null);
    try {
      await testAiConnection(formConfig, { signal: controller.signal });
      updateAiConfig(formConfig);
      setTestFeedback({ type: 'success', text: '连接成功！配置已自动保存，可以开始润色或分析 JD。' });
    } catch (err) {
      setTestFeedback({ type: 'error', text: err?.message || '连接测试失败' });
    } finally {
      setTestingConn(false);
    }
  };

  const handleClearConfig = () => {
    resetAiConfig();
    setFormConfig({
      ...getProviderPreset('deepseek'),
      provider: 'deepseek',
      baseUrl: getProviderPreset('deepseek').baseUrl,
      model: getProviderPreset('deepseek').defaultModel,
      apiKey: '',
      storageMode: 'local'
    });
    setTestFeedback({ type: 'info', text: '已清除本机保存的 API Key。' });
    showToast('已清除 API Key', 'info');
  };

  const currentProviderPreset = getProviderPreset(formConfig.provider);

  return (
    <dialog
      ref={dialogRef}
      className="editorial-dialog ai-assistant-dialog"
      closedby="any"
      aria-labelledby={titleId}
    >
      <div className="editorial-dialog-header">
        <div>
          <h1 id={titleId} className="editorial-dialog-title">AI 辅助润色与 JD 诊断</h1>
          <p className="editorial-dialog-subtitle">
            纯前端 BYOK（自带 API Key）直连模型，零后端成本，不留存你的密钥与简历数据。
          </p>
        </div>
        <form method="dialog">
          <button
            type="submit"
            className="editorial-dialog-close"
            aria-label="关闭 AI 助手弹窗"
            value="close"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </form>
      </div>

      {/* Modal Tabs */}
      <div className="ai-modal-tabs" role="tablist" aria-label="AI 功能切换">
        {MODAL_TABS.map((tab, index) => {
          const Icon = tab.icon;
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={tabRefs[index]}
              id={`ai-tab-btn-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`ai-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              className={`ai-modal-tab-btn ${selected ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{tab.label}</span>
              {tab.id === 'settings' && (
                <span
                  className={`ai-key-dot ${configReady ? 'ready' : ''}`}
                  title={configReady ? '已配置 API Key' : '未配置 API Key'}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: STAR POLISH */}
      <div
        id="ai-panel-star"
        role="tabpanel"
        aria-labelledby="ai-tab-btn-star"
        hidden={activeTab !== 'star'}
        className="ai-modal-panel"
      >
        {!configReady && (
          <div className="ai-callout-banner" role="note">
            <div className="ai-callout-text">
              <KeyRound size={16} aria-hidden="true" />
              <span>尚未配置 API Key，请先填写你自己的模型密钥以启用 STAR 一键润色。</span>
            </div>
            <button
              type="button"
              className="btn btn-secondary ai-callout-btn"
              onClick={() => setActiveTab('settings')}
            >
              去配置 Key
            </button>
          </div>
        )}

        <div className="ai-star-controls">
          <div className="input-group">
            <label htmlFor={itemSelectId}>选择要润色的项目 / 工作经历</label>
            <select
              id={itemSelectId}
              value={selectedEntry?.key || ''}
              onChange={(e) => {
                setSelectedKey(e.target.value);
                setStarResult(null);
                setEditablePolished('');
                setStarError('');
              }}
              disabled={experienceOptions.length === 0}
            >
              {experienceOptions.length === 0 ? (
                <option value="">暂无项目或工作经历，请先在左侧添加</option>
              ) : (
                experienceOptions.map(opt => (
                  <option key={opt.key} value={opt.key}>{opt.label}</option>
                ))
              )}
            </select>
          </div>

          <fieldset className="editorial-radio-group">
            <legend>润色侧重点（目标方向：{targetRoleLabel}）</legend>
            <div className="editorial-radio-pills">
              {FOCUS_STYLES.map(style => (
                <label
                  key={style.id}
                  className={`editorial-radio-pill ${focusStyle === style.id ? 'active' : ''}`}
                >
                  <input
                    type="radio"
                    name="starFocusStyle"
                    value={style.id}
                    checked={focusStyle === style.id}
                    onChange={() => setFocusStyle(style.id)}
                  />
                  <span>{style.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {jdMissingKeywordNames.length > 0 && (
            <label className="ai-inline-checkbox">
              <input
                type="checkbox"
                checked={attachJdKeywords}
                onChange={(e) => setAttachJdKeywords(e.target.checked)}
              />
              <span>
                润色时参考 JD 缺失关键词：{jdMissingKeywordNames.slice(0, 6).join('、')}
              </span>
            </label>
          )}
        </div>

        {selectedEntry && (
          <div className="ai-source-preview">
            <div className="ai-box-label">
              <span>当前原文</span>
              {selectedEntry.sectionType === 'projects' && selectedEntry.item.techStack && (
                <span className="ai-meta-tag">技术栈：{selectedEntry.item.techStack}</span>
              )}
            </div>
            <div className="ai-source-text">
              {selectedEntry.item.description || '（当前描述为空，请先填写基础信息后再润色）'}
            </div>
          </div>
        )}

        <div className="ai-action-row">
          <button
            type="button"
            id="btn-run-star-polish"
            className="btn btn-primary"
            disabled={starLoading || !selectedEntry}
            onClick={handleRunStarPolish}
          >
            {starLoading ? (
              <>
                <Loader className="animate-spin" size={15} aria-hidden="true" />
                <span>正在按 STAR 法则润色...</span>
              </>
            ) : (
              <>
                <Sparkles size={15} aria-hidden="true" />
                <span>一键按 STAR 法则润色</span>
              </>
            )}
          </button>
          {starLoading && (
            <button type="button" className="btn btn-secondary" onClick={handleCancelRequest}>
              取消
            </button>
          )}
        </div>

        {starError && (
          <div className="ai-error-box" role="alert">
            <AlertCircle size={15} aria-hidden="true" />
            <span>{starError}</span>
          </div>
        )}

        {starResult && (
          <div className="ai-result-section" aria-live="polite">
            <div className="input-group">
              <label htmlFor="ai-polished-textarea">
                润色结果（可直接微调占位数据，再一键应用到简历）
              </label>
              <textarea
                id="ai-polished-textarea"
                rows={5}
                value={editablePolished}
                onChange={(e) => setEditablePolished(e.target.value)}
              />
            </div>

            {(starResult.star?.situation || starResult.star?.action || starResult.star?.result) && (
              <div className="ai-star-grid">
                {[
                  ['S · 情境', starResult.star.situation],
                  ['T · 任务', starResult.star.task],
                  ['A · 行动', starResult.star.action],
                  ['R · 成果', starResult.star.result]
                ].filter(([, val]) => val).map(([label, val]) => (
                  <div key={label} className="ai-star-card">
                    <div className="ai-star-card-label">{label}</div>
                    <p>{val}</p>
                  </div>
                ))}
              </div>
            )}

            {(starResult.improvements?.length > 0 || starResult.missingInfo?.length > 0) && (
              <div className="ai-notes-grid">
                {starResult.improvements?.length > 0 && (
                  <div className="ai-note-card">
                    <div className="ai-note-title">优化亮点</div>
                    <ul>
                      {starResult.improvements.map((tip, i) => <li key={i}>{tip}</li>)}
                    </ul>
                  </div>
                )}
                {starResult.missingInfo?.length > 0 && (
                  <div className="ai-note-card warn">
                    <div className="ai-note-title">建议补充真实数据</div>
                    <ul>
                      {starResult.missingInfo.map((tip, i) => <li key={i}>{tip}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div className="ai-result-actions">
              <button
                type="button"
                id="btn-apply-star-result"
                className="btn btn-primary"
                onClick={handleApplyPolished}
              >
                <Check size={15} aria-hidden="true" />
                <span>应用到当前经历</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleCopyPolished}
              >
                <Copy size={15} aria-hidden="true" />
                <span>复制文本</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* TAB 2: JD KEYWORD GAP ANALYSIS */}
      <div
        id="ai-panel-jd"
        role="tabpanel"
        aria-labelledby="ai-tab-btn-jd"
        hidden={activeTab !== 'jd'}
        className="ai-modal-panel"
      >
        <div className="input-group">
          <div className="ai-label-row">
            <label htmlFor={jdTextareaId}>粘贴目标岗位 JD（岗位职责与任职要求）</label>
            <div className="ai-label-meta">
              <span>{jdText.length} 字</span>
              {jdText && (
                <button
                  type="button"
                  className="ai-text-link-btn"
                  onClick={() => {
                    setJdText('');
                    setJdResult(null);
                    setJdError('');
                  }}
                >
                  清空
                </button>
              )}
            </div>
          </div>
          <textarea
            id={jdTextareaId}
            rows={5}
            placeholder="例如：负责高并发后端核心服务研发，精通 Go/Java、MySQL、Redis、Kafka，具备分布式微服务架构与性能调优经验..."
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
          />
        </div>

        <div className="ai-action-row">
          <button
            type="button"
            id="btn-run-jd-ai"
            className="btn btn-primary"
            disabled={jdLoading || !jdText.trim()}
            onClick={handleAiJdAnalysis}
          >
            {jdLoading ? (
              <>
                <Loader className="animate-spin" size={15} aria-hidden="true" />
                <span>AI 正在分析关键词缺口...</span>
              </>
            ) : (
              <>
                <Sparkles size={15} aria-hidden="true" />
                <span>AI 深度对比缺口</span>
              </>
            )}
          </button>
          <button
            type="button"
            id="btn-run-jd-local"
            className="btn btn-secondary"
            disabled={jdLoading || !jdText.trim()}
            onClick={handleLocalJdScan}
          >
            <Zap size={15} aria-hidden="true" />
            <span>本地快速扫描（免 Key）</span>
          </button>
          {jdLoading && (
            <button type="button" className="btn btn-secondary" onClick={handleCancelRequest}>
              取消
            </button>
          )}
        </div>

        {jdError && (
          <div className="ai-error-box" role="alert">
            <AlertCircle size={15} aria-hidden="true" />
            <span>{jdError}</span>
            {!configReady && (
              <button
                type="button"
                className="ai-text-link-btn"
                onClick={() => setActiveTab('settings')}
              >
                去填写 Key
              </button>
            )}
          </div>
        )}

        {jdResult && (
          <div className="ai-jd-report" aria-live="polite">
            <div className="ai-jd-score-card">
              <div className="ai-score-badge">
                <span className="ai-score-number">{jdResult.matchScore}%</span>
                <span className="ai-score-caption">匹配度</span>
              </div>
              <div className="ai-score-detail">
                <div className="ai-score-mode-row">
                  <span className={`ai-mode-pill mode-${jdResult.mode}`}>
                    {jdResult.mode === 'ai' ? 'AI 深度诊断' : '本地词库即时扫描'}
                  </span>
                  <span className="ai-score-counts">
                    已命中 {jdResult.matchedKeywords?.length || 0} · 缺失 {jdResult.missingKeywords?.length || 0}
                  </span>
                </div>
                <p>{jdResult.summary}</p>
              </div>
            </div>

            {jdResult.missingKeywords?.length > 0 && (
              <div className="ai-jd-block">
                <div className="ai-jd-block-header">
                  <h2>关键词缺口（优先核对并补充）</h2>
                </div>
                <div className="ai-gap-list">
                  {jdResult.missingKeywords.map((item, idx) => {
                    const isAdded = addedSkills.has(item.keyword);
                    return (
                      <div key={`${item.keyword}-${idx}`} className="ai-gap-item">
                        <div className="ai-gap-item-top">
                          <div className="ai-gap-item-title">
                            <span className="ai-gap-keyword">{item.keyword}</span>
                            <span className={`ai-priority-pill priority-${item.priority || 'medium'}`}>
                              {PRIORITY_LABELS[item.priority] || '中优先'}
                            </span>
                          </div>
                          <button
                            type="button"
                            className={`ai-add-skill-btn ${isAdded ? 'added' : ''}`}
                            disabled={isAdded}
                            onClick={() => handleAddSkillKeyword(item.keyword)}
                          >
                            {isAdded ? <Check size={12} aria-hidden="true" /> : <Plus size={12} aria-hidden="true" />}
                            <span>{isAdded ? '已加入技能' : '加入技能栏'}</span>
                          </button>
                        </div>
                        {item.reason && <p className="ai-gap-reason">{item.reason}</p>}
                        {item.suggestion && <p className="ai-gap-suggestion">建议：{item.suggestion}</p>}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {jdResult.matchedKeywords?.length > 0 && (
              <div className="ai-jd-block">
                <div className="ai-jd-block-header">
                  <h2>简历已覆盖关键词</h2>
                </div>
                <div className="ai-matched-pills">
                  {jdResult.matchedKeywords.map((item, idx) => (
                    <span
                      key={`${item.keyword}-${idx}`}
                      className="ai-matched-pill"
                      title={item.evidence || '简历已覆盖'}
                    >
                      <Check size={12} aria-hidden="true" />
                      <span>{item.keyword}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {jdResult.actionPlan?.length > 0 && (
              <div className="ai-jd-block">
                <div className="ai-jd-block-header">
                  <h2>针对性修改建议</h2>
                </div>
                <ol className="ai-action-plan-list">
                  {jdResult.actionPlan.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>
            )}

            {jdMissingKeywordNames.length > 0 && experienceOptions.length > 0 && (
              <div className="ai-jd-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setAttachJdKeywords(true);
                    setActiveTab('star');
                  }}
                >
                  <span>带入缺失词去 STAR 润色项目</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* TAB 3: BYOK API SETTINGS */}
      <form
        id="ai-panel-settings"
        role="tabpanel"
        aria-labelledby="ai-tab-btn-settings"
        hidden={activeTab !== 'settings'}
        className="ai-modal-panel"
        onSubmit={handleSaveConfig}
      >
        <div className="ai-privacy-card">
          <ShieldCheck size={18} aria-hidden="true" />
          <div>
            <strong>纯前端直连 · 零后端成本</strong>
            <p>
              你的 API Key 仅存储在本地浏览器中，请求由浏览器直接发往你填写的模型接口（OpenAI 兼容协议），不经过任何中转服务器。
            </p>
          </div>
        </div>

        <div className="ai-settings-grid">
          <div className="input-group">
            <label htmlFor={providerId}>模型服务商预设</label>
            <select
              id={providerId}
              name="provider"
              value={formConfig.provider}
              onChange={(e) => handleProviderChange(e.target.value)}
            >
              {AI_PROVIDER_PRESETS.map(preset => (
                <option key={preset.id} value={preset.id}>{preset.name}</option>
              ))}
            </select>
          </div>

          <div className="input-group">
            <label htmlFor={modelId}>模型名称 (Model)</label>
            <input
              id={modelId}
              name="model"
              type="text"
              required
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={currentProviderPreset.defaultModel || '例如：deepseek-chat / gpt-4o-mini'}
              value={formConfig.model}
              onChange={(e) => setFormConfig(prev => ({ ...prev, model: e.target.value }))}
            />
          </div>

          <div className="input-group full-width">
            <label htmlFor={baseUrlId}>接口地址 (Base URL，OpenAI 兼容 /v1)</label>
            <input
              id={baseUrlId}
              name="baseUrl"
              type="url"
              required
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="https://api.deepseek.com/v1"
              value={formConfig.baseUrl}
              onChange={(e) => setFormConfig(prev => ({ ...prev, baseUrl: e.target.value }))}
            />
          </div>

          <div className="input-group full-width">
            <label htmlFor={apiKeyId}>API Key</label>
            <div className="ai-key-input-wrap">
              <input
                id={apiKeyId}
                name="apiKey"
                type={showApiKey ? 'text' : 'password'}
                required
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={currentProviderPreset.keyPlaceholder}
                value={formConfig.apiKey}
                onChange={(e) => setFormConfig(prev => ({ ...prev, apiKey: e.target.value }))}
              />
              <button
                type="button"
                className="ai-key-toggle-btn"
                aria-pressed={showApiKey}
                aria-label={showApiKey ? '隐藏 API Key' : '显示 API Key'}
                onClick={() => setShowApiKey(prev => !prev)}
              >
                {showApiKey ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <fieldset className="editorial-radio-group full-width">
            <legend>密钥保存方式</legend>
            <div className="editorial-radio-pills">
              <label className={`editorial-radio-pill ${formConfig.storageMode === 'local' ? 'active' : ''}`}>
                <input
                  type="radio"
                  name="storageMode"
                  value="local"
                  checked={formConfig.storageMode === 'local'}
                  onChange={() => setFormConfig(prev => ({ ...prev, storageMode: 'local' }))}
                />
                <span>保存在本机浏览器（localStorage）</span>
              </label>
              <label className={`editorial-radio-pill ${formConfig.storageMode === 'session' ? 'active' : ''}`}>
                <input
                  type="radio"
                  name="storageMode"
                  value="session"
                  checked={formConfig.storageMode === 'session'}
                  onChange={() => setFormConfig(prev => ({ ...prev, storageMode: 'session' }))}
                />
                <span>仅本次会话（关闭标签页清除）</span>
              </label>
            </div>
          </fieldset>
        </div>

        {testFeedback && (
          <div className={`ai-feedback-box type-${testFeedback.type}`} role="status" aria-live="polite">
            {testFeedback.text}
          </div>
        )}

        <div className="ai-settings-actions">
          <button type="submit" className="btn btn-primary">
            <Check size={15} aria-hidden="true" />
            <span>保存配置</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={testingConn}
            onClick={handleTestConnection}
          >
            {testingConn ? (
              <>
                <Loader className="animate-spin" size={15} aria-hidden="true" />
                <span>测试中...</span>
              </>
            ) : (
              <span>测试连接</span>
            )}
          </button>
          <button
            type="button"
            className="btn btn-danger-outline ai-clear-key-btn"
            onClick={handleClearConfig}
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>清除 Key</span>
          </button>
        </div>
      </form>
    </dialog>
  );
}
