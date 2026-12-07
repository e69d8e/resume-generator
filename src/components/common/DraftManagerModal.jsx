import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Copy, Pencil, Plus, Trash2, Check, X, FileText } from 'lucide-react';
import { useResumeData, useResumeUI } from '../../context/ResumeContext.jsx';
import { DRAFT_ROLES, TEMPLATES } from '../../constants/defaultState.js';
import { getDraftRoleMeta } from '../../utils/storage.js';

function isPointerOutsideDialog(event, dialog) {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

function isImeComposing(event) {
  return Boolean(
    event.nativeEvent?.isComposing ||
    event.isComposing ||
    event.keyCode === 229 ||
    event.nativeEvent?.keyCode === 229
  );
}

function formatUpdatedAt(ts) {
  if (!Number.isFinite(ts)) return '';
  const diff = Date.now() - ts;
  if (diff < 60_000) return '刚刚更新';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const CREATE_SOURCES = [
  { id: 'template', label: '岗位示例模板', desc: '套用该方向精选内容并保留你的联系方式' },
  { id: 'clone', label: '复制当前草稿', desc: '完整继承当前内容，便于按岗位微调' },
  { id: 'blank', label: '空白草稿', desc: '仅保留基本信息，其余模块从零填写' }
];

export default function DraftManagerModal() {
  const {
    drafts,
    activeDraftId,
    switchDraft,
    createDraft,
    duplicateDraft,
    renameDraft,
    updateDraftRole,
    deleteDraft
  } = useResumeData();
  const { draftModalOpen, closeDraftModal } = useResumeUI();

  const dialogRef = useRef(null);
  const titleId = useId();
  const createNameId = useId();

  const [roleFilter, setRoleFilter] = useState('all');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('backend');
  const [newSource, setNewSource] = useState('template');
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState('');

  // 原生 <dialog> 顶层打开/关闭同步
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (draftModalOpen) {
      if (!dialog.open && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [draftModalOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      setRenamingId(null);
      closeDraftModal();
    };
    dialog.addEventListener('close', handleClose);

    // 对尚未支持 closedby="any" 的浏览器（Safari 等）提供坐标级轻触外部关闭兜底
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
  }, [closeDraftModal]);

  const roleCounts = useMemo(() => {
    const counts = { all: drafts.length };
    DRAFT_ROLES.forEach(r => { counts[r.id] = 0; });
    drafts.forEach(d => {
      const key = d.role in counts ? d.role : 'general';
      counts[key] += 1;
    });
    return counts;
  }, [drafts]);

  const filteredDrafts = useMemo(() => {
    if (roleFilter === 'all') return drafts;
    return drafts.filter(d => d.role === roleFilter);
  }, [drafts, roleFilter]);

  const templateNameMap = useMemo(() => {
    const map = {};
    TEMPLATES.forEach(t => { map[t.id] = t.name.split(' ')[0]; });
    return map;
  }, []);

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    createDraft({ name: newName, role: newRole, source: newSource });
    setNewName('');
    if (roleFilter !== 'all' && roleFilter !== newRole) {
      setRoleFilter('all');
    }
  };

  const startRename = (draft) => {
    setRenamingId(draft.id);
    setRenameValue(draft.name);
  };

  const commitRename = (draftId) => {
    if (renameValue.trim()) {
      renameDraft(draftId, renameValue);
    }
    setRenamingId(null);
  };

  const handleRenameKeyDown = (e, draftId) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (isImeComposing(e)) return;
      commitRename(draftId);
    } else if (e.key === 'Escape') {
      // 阻止 Esc 穿透关闭整个 dialog，仅退出重命名态
      e.preventDefault();
      e.stopPropagation();
      setRenamingId(null);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="editorial-dialog draft-manager-dialog"
      closedby="any"
      aria-labelledby={titleId}
    >
      <div className="editorial-dialog-header">
        <div>
          <h1 id={titleId} className="editorial-dialog-title">简历版本管理</h1>
          <p className="editorial-dialog-subtitle">
            按岗位（后端 / 前端 / 移动端 / 全栈）维护独立草稿，支持一键复制，互不覆盖。
          </p>
        </div>
        <form method="dialog">
          <button
            type="submit"
            className="editorial-dialog-close"
            aria-label="关闭版本管理弹窗"
            value="close"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </form>
      </div>

      {/* 新建岗位草稿 */}
      <form className="draft-create-box" onSubmit={handleCreateSubmit} aria-label="新建岗位简历草稿">
        <div className="draft-create-row">
          <div className="input-group draft-name-field">
            <label htmlFor={createNameId}>新版本名称（选填）</label>
            <input
              id={createNameId}
              name="draftName"
              type="text"
              maxLength={60}
              placeholder={`例如：${getDraftRoleMeta(newRole).label}开发 - 2026春招`}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary draft-create-submit">
            <Plus size={16} aria-hidden="true" />
            <span>新建草稿</span>
          </button>
        </div>

        <div className="draft-create-options">
          <fieldset className="editorial-radio-group">
            <legend>目标岗位</legend>
            <div className="editorial-radio-pills">
              {DRAFT_ROLES.map(role => (
                <label
                  key={role.id}
                  className={`editorial-radio-pill ${newRole === role.id ? 'active' : ''}`}
                >
                  <input
                    type="radio"
                    name="draftRole"
                    value={role.id}
                    checked={newRole === role.id}
                    onChange={() => setNewRole(role.id)}
                  />
                  <span>{role.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="editorial-radio-group">
            <legend>初始内容来源</legend>
            <div className="editorial-radio-pills">
              {CREATE_SOURCES.map(src => (
                <label
                  key={src.id}
                  className={`editorial-radio-pill ${newSource === src.id ? 'active' : ''}`}
                  title={src.desc}
                >
                  <input
                    type="radio"
                    name="draftSource"
                    value={src.id}
                    checked={newSource === src.id}
                    onChange={() => setNewSource(src.id)}
                  />
                  <span>{src.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </form>

      {/* 岗位筛选栏 */}
      <div className="draft-filter-bar" role="group" aria-label="按岗位筛选草稿">
        <button
          type="button"
          className={`draft-filter-pill ${roleFilter === 'all' ? 'active' : ''}`}
          aria-pressed={roleFilter === 'all'}
          onClick={() => setRoleFilter('all')}
        >
          全部 ({roleCounts.all})
        </button>
        {DRAFT_ROLES.map(role => (
          <button
            key={role.id}
            type="button"
            className={`draft-filter-pill ${roleFilter === role.id ? 'active' : ''}`}
            aria-pressed={roleFilter === role.id}
            onClick={() => setRoleFilter(role.id)}
          >
            {role.label} ({roleCounts[role.id]})
          </button>
        ))}
      </div>

      {/* 草稿列表 */}
      <div className="draft-list" role="list">
        {filteredDrafts.length === 0 ? (
          <div className="draft-empty-state">
            <FileText size={24} aria-hidden="true" />
            <p>该岗位下还没有简历草稿，可在上方直接新建一份。</p>
          </div>
        ) : (
          filteredDrafts.map(draft => {
            const isActive = draft.id === activeDraftId;
            const roleMeta = getDraftRoleMeta(draft.role);
            const isRenaming = renamingId === draft.id;

            return (
              <div
                key={draft.id}
                role="listitem"
                className={`draft-card ${isActive ? 'is-active' : ''}`}
              >
                <div className="draft-card-main">
                  <div className="draft-card-top">
                    <select
                      className={`draft-role-select role-${roleMeta.badgeTone}`}
                      aria-label={`修改「${draft.name}」的目标岗位`}
                      value={draft.role}
                      onChange={(e) => updateDraftRole(draft.id, e.target.value)}
                    >
                      {DRAFT_ROLES.map(r => (
                        <option key={r.id} value={r.id}>{r.label}</option>
                      ))}
                    </select>

                    {isRenaming ? (
                      <div className="draft-rename-inline">
                        <input
                          type="text"
                          value={renameValue}
                          maxLength={60}
                          autoFocus
                          aria-label="编辑草稿名称"
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => handleRenameKeyDown(e, draft.id)}
                        />
                        <button
                          type="button"
                          className="draft-icon-btn confirm"
                          aria-label="保存名称"
                          onClick={() => commitRename(draft.id)}
                        >
                          <Check size={14} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="draft-icon-btn"
                          aria-label="取消重命名"
                          onClick={() => setRenamingId(null)}
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="draft-card-title-btn"
                        onClick={() => {
                          if (!isActive) switchDraft(draft.id);
                          closeDraftModal();
                        }}
                      >
                        <span className="draft-card-title">{draft.name}</span>
                        {isActive && <span className="draft-active-pill">当前编辑</span>}
                      </button>
                    )}
                  </div>

                  <div className="draft-card-meta">
                    <span>{draft.data?.personal?.title || '未填写求职意向'}</span>
                    <span>模板：{templateNameMap[draft.data?.template] || draft.data?.template}</span>
                    <span>{formatUpdatedAt(draft.updatedAt)}</span>
                  </div>
                </div>

                <div className="draft-card-actions">
                  {!isActive && (
                    <button
                      type="button"
                      className="btn btn-secondary draft-action-sm"
                      onClick={() => {
                        switchDraft(draft.id);
                        closeDraftModal();
                      }}
                    >
                      切换
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary draft-action-sm"
                    title="一键复制此草稿"
                    onClick={() => duplicateDraft(draft.id)}
                  >
                    <Copy size={13} aria-hidden="true" />
                    <span>复制</span>
                  </button>
                  <button
                    type="button"
                    className="draft-icon-btn"
                    title="重命名"
                    aria-label={`重命名「${draft.name}」`}
                    onClick={() => startRename(draft)}
                  >
                    <Pencil size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="draft-icon-btn danger"
                    title={drafts.length <= 1 ? '至少保留一份简历草稿' : '删除此草稿'}
                    aria-label={`删除「${draft.name}」`}
                    disabled={drafts.length <= 1}
                    onClick={() => deleteDraft(draft.id)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </dialog>
  );
}
