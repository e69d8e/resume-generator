import React, { useRef } from 'react';
import { Edit3, Layout } from 'lucide-react';
import { useResumeUI } from '../../context/ResumeContext.jsx';

const TABS = [
  { id: 'tab-content', buttonId: 'tab-btn-content', label: '内容编辑', title: '编辑简历数据内容', icon: Edit3 },
  { id: 'tab-layout', buttonId: 'tab-btn-layout', label: '排版与模块', title: '定制简历外观排版', icon: Layout }
];

export default function EditorTabs() {
  const { activeTab, setActiveTab } = useResumeUI();
  const tabRefs = [useRef(null), useRef(null)];

  const activateTab = (index) => {
    const tab = TABS[index];
    setActiveTab(tab.id);
    requestAnimationFrame(() => tabRefs[index].current?.focus());
  };

  const handleKeyDown = (e, index) => {
    let next = null;
    if (e.key === 'ArrowRight') next = (index + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TABS.length - 1;
    if (next !== null) {
      e.preventDefault();
      activateTab(next);
    }
  };

  return (
    <div className="editor-tabs" role="tablist" aria-label="编辑器标签页">
      {TABS.map((tab, index) => {
        const Icon = tab.icon;
        const selected = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            ref={tabRefs[index]}
            id={tab.buttonId}
            className={`tab-btn ${selected ? 'active' : ''}`}
            role="tab"
            aria-selected={selected}
            aria-controls={tab.id}
            tabIndex={selected ? 0 : -1}
            title={tab.title}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, index)}
          >
            <Icon size={16} />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
