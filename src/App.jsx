import React, { useState } from 'react';
import { Edit3, Eye } from 'lucide-react';
import { useResumeUI } from './context/ResumeContext.jsx';
import EditorHeader from './components/editor/EditorHeader.jsx';
import EditorTabs from './components/editor/EditorTabs.jsx';
import ContentTab from './components/editor/ContentTab.jsx';
import LayoutTab from './components/editor/LayoutTab.jsx';
import PreviewToolbar from './components/preview/PreviewToolbar.jsx';
import ResumeContainer from './components/preview/ResumeContainer.jsx';
import ToastContainer from './components/common/Toast.jsx';
import AvatarCropModal from './components/common/AvatarCropModal.jsx';
import ToyQrModal from './components/common/ToyQrModal.jsx';
import DraftManagerModal from './components/common/DraftManagerModal.jsx';
import AiAssistantModal from './components/common/AiAssistantModal.jsx';

export default function App() {
  const { activeTab, setFitScreen } = useResumeUI();
  const [pageCount, setPageCount] = useState(1);
  const [mobileView, setMobileView] = useState('edit'); // 'edit' | 'preview'

  const handleMobileSwitch = (view) => {
    setMobileView(view);
    if (view === 'preview') setFitScreen(true);
  };

  return (
    <main className={`app-container ${mobileView === 'preview' ? 'active-preview' : ''}`}>
      <a className="skip-link" href="#resume-preview">跳到简历预览</a>

      {/* Mobile Navigation Bar — DOM 放在编辑器之前，键盘用户不必穿过全部表单才能切预览 */}
      <div className="mobile-nav">
        <button
          type="button"
          className={`mobile-nav-btn ${mobileView === 'edit' ? 'active' : ''}`}
          aria-current={mobileView === 'edit' ? 'page' : undefined}
          onClick={() => handleMobileSwitch('edit')}
        >
          <Edit3 size={16} />
          <span>编辑内容</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${mobileView === 'preview' ? 'active' : ''}`}
          aria-current={mobileView === 'preview' ? 'page' : undefined}
          onClick={() => handleMobileSwitch('preview')}
        >
          <Eye size={16} />
          <span>预览简历</span>
        </button>
      </div>

      {/* Left Panel: Editor */}
      <aside className="editor-panel" aria-label="简历编辑器">
        <EditorHeader />
        <EditorTabs />
        {activeTab === 'tab-content' ? <ContentTab /> : <LayoutTab />}
      </aside>

      {/* Right Panel: Live Preview */}
      <section id="resume-preview" className="preview-panel" tabIndex={-1}>
        <PreviewToolbar pageCount={pageCount} />
        <ResumeContainer onPageCountChange={setPageCount} />
      </section>

      {/* Overlays */}
      <ToastContainer />
      <AvatarCropModal />
      <ToyQrModal />
      <DraftManagerModal />
      <AiAssistantModal />
    </main>
  );
}
