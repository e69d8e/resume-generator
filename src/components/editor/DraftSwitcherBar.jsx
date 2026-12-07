import React from 'react';
import { Copy, Layers, ChevronDown } from 'lucide-react';
import { useResumeData, useResumeUI } from '../../context/ResumeContext.jsx';
import { getDraftRoleMeta } from '../../utils/storage.js';

export default function DraftSwitcherBar() {
  const { drafts, activeDraft, duplicateDraft } = useResumeData();
  const { openDraftModal } = useResumeUI();

  const roleMeta = getDraftRoleMeta(activeDraft?.role);

  return (
    <div className="draft-switcher-bar" aria-label="简历版本切换">
      <button
        type="button"
        id="btn-open-drafts"
        className="draft-switcher-trigger"
        title="切换或管理多岗位简历草稿"
        onClick={openDraftModal}
      >
        <span className={`draft-role-badge role-${roleMeta.badgeTone}`}>
          {roleMeta.label}
        </span>
        <span className="draft-switcher-name">{activeDraft?.name || '默认简历'}</span>
        <span className="draft-switcher-count" aria-label={`共 ${drafts.length} 份简历草稿`}>
          {drafts.length} 份
        </span>
        <ChevronDown size={14} className="draft-switcher-chevron" aria-hidden="true" />
      </button>

      <div className="draft-switcher-actions">
        <button
          type="button"
          id="btn-quick-duplicate-draft"
          className="draft-quick-btn"
          title="一键复制当前草稿为新版本"
          aria-label="一键复制当前草稿"
          onClick={() => duplicateDraft(activeDraft?.id)}
        >
          <Copy size={14} aria-hidden="true" />
          <span>复制</span>
        </button>
        <button
          type="button"
          id="btn-manage-drafts"
          className="draft-quick-btn"
          title="新建岗位草稿或管理版本"
          aria-label="管理草稿版本"
          onClick={openDraftModal}
        >
          <Layers size={14} aria-hidden="true" />
          <span>版本</span>
        </button>
      </div>
    </div>
  );
}
