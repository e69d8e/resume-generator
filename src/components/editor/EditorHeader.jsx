import React, { useEffect, useId, useRef, useState } from 'react';
import {
  Upload,
  Download,
  DownloadCloud,
  ImageDown,
  Loader,
  RotateCcw,
  Printer,
  QrCode,
  Sparkles,
  ChevronDown,
  FileImage
} from 'lucide-react';
import { useResumeData, useResumeUI } from '../../context/ResumeContext.jsx';
import { exportStateAsJSON, parseImportedState } from '../../utils/storage.js';
import { isAiConfigReady } from '../../utils/aiClient.js';
import { useExportPDF } from '../../hooks/useExportPDF.js';
import SpikeMark from '../common/SpikeMark.jsx';
import DraftSwitcherBar from './DraftSwitcherBar.jsx';

export default function EditorHeader() {
  const { state, activeDraft, setState, resetState } = useResumeData();
  const { showToast, toyCapabilities, openQrModal, openAiModal, aiConfig } = useResumeUI();
  const fileInputRef = useRef(null);
  const exportPopoverRef = useRef(null);
  const exportGroupRef = useRef(null);
  const exportPopoverId = useId();
  const [fallbackPopoverOpen, setFallbackPopoverOpen] = useState(false);

  const {
    isExporting: isExportingPDF,
    isAppAlbumPrimary,
    handleExportVectorPDF,
    handleExportImagePDF,
    handleSaveToAlbum
  } = useExportPDF();

  const supportsNativePopover =
    typeof HTMLElement !== 'undefined' && Object.hasOwn(HTMLElement.prototype, 'popover');

  // 非原生 popover 环境（旧浏览器 / 测试环境）的外部点击与 Esc 关闭兜底
  useEffect(() => {
    if (supportsNativePopover || !fallbackPopoverOpen) return;
    const handleOutsideClick = (e) => {
      if (exportGroupRef.current && !exportGroupRef.current.contains(e.target)) {
        setFallbackPopoverOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setFallbackPopoverOpen(false);
    };
    document.addEventListener('pointerdown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [supportsNativePopover, fallbackPopoverOpen]);

  const closeExportPopover = () => {
    const el = exportPopoverRef.current;
    if (supportsNativePopover && el && typeof el.hidePopover === 'function') {
      try {
        el.hidePopover();
      } catch {
        // ignore if already hidden
      }
    }
    setFallbackPopoverOpen(false);
  };

  const handleToggleExportPopover = () => {
    if (supportsNativePopover) return; // 原生 popoverTarget 自动切换
    setFallbackPopoverOpen(prev => !prev);
  };

  const handleImportClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      let merged = null;
      try {
        merged = parseImportedState(JSON.parse(event.target.result));
      } catch (err) {
        console.error('Import failed:', err);
      }
      if (!merged) {
        // 旧行为：任何 JSON 都能"导入成功"并静默换成默认示例数据，等于丢稿
        showToast('无法识别的简历数据文件，请使用本工具“备份”下载的 JSON', 'error');
        return;
      }
      if (!window.confirm('导入会覆盖当前草稿内容，建议先“备份”下载 JSON 或复制一份新草稿。确定继续吗？')) return;
      setState(merged);
      showToast('数据导入成功！');
    };
    reader.onerror = () => {
      showToast('文件读取失败，请重试', 'error');
    };
    reader.readAsText(file);
  };

  const handleExportJSON = () => {
    if (toyCapabilities.inToyApp) {
      showToast(
        'App 内暂不支持直接下载 JSON，可扫码在电脑端打开后备份',
        'info',
        toyCapabilities.canGetQrCode
          ? { duration: 6000, action: { label: '跨端扫码', onClick: openQrModal } }
          : { duration: 5000 }
      );
      return;
    }
    exportStateAsJSON(state, activeDraft?.name || '');
    showToast('JSON 备份已下载');
  };

  const handleReset = () => {
    if (window.confirm('确定要清空当前草稿内容并恢复默认示例数据吗？其他草稿版本不受影响。')) {
      resetState();
    }
  };

  const draftName = activeDraft?.name || '';
  const aiReady = isAiConfigReady(aiConfig);

  return (
    <header className="editor-header">
      <div className="editor-header-top">
        <div className="logo">
          <SpikeMark className="logo-icon" size={26} />
          <h1>Resumify</h1>
        </div>
        <button
          type="button"
          id="btn-ai-assistant"
          className={`btn btn-secondary ai-trigger-btn ${aiReady ? 'is-ready' : ''}`}
          title="BYOK AI 润色（STAR 法则）与 JD 关键词缺口对比"
          onClick={() => openAiModal({ tab: 'star' })}
        >
          <Sparkles size={15} aria-hidden="true" />
          <span>AI 润色 · JD</span>
          {aiReady && <span className="ai-ready-dot" aria-label="已配置 API Key" />}
        </button>
      </div>

      <DraftSwitcherBar />

      <div className="header-actions">
        <button
          type="button"
          id="btn-import"
          className="btn btn-secondary"
          title="导入 JSON 数据到当前草稿"
          onClick={handleImportClick}
        >
          <Upload size={16} aria-hidden="true" />
          <span>导入</span>
        </button>
        <button
          type="button"
          id="btn-export"
          className="btn btn-secondary"
          title="导出当前草稿为 JSON 备份"
          onClick={handleExportJSON}
        >
          <Download size={16} aria-hidden="true" />
          <span>备份</span>
        </button>
        <button
          type="button"
          id="btn-reset"
          className="btn btn-secondary"
          title="清空当前内容，恢复默认示例数据"
          onClick={handleReset}
        >
          <RotateCcw size={16} aria-hidden="true" />
          <span>重置</span>
        </button>
        {toyCapabilities.canGetQrCode && (
          <button
            type="button"
            id="btn-toy-qr"
            className="btn btn-secondary btn-icon-square"
            title="跨端扫码打开（电脑导出 PDF / 手机预览）"
            aria-label="跨端扫码打开"
            onClick={openQrModal}
          >
            <QrCode size={16} aria-hidden="true" />
          </button>
        )}

        {isAppAlbumPrimary ? (
          <button
            type="button"
            id="btn-print"
            className="btn btn-primary"
            title="将简历逐页保存为图片到系统相册"
            onClick={handleSaveToAlbum}
            disabled={isExportingPDF}
          >
            {isExportingPDF ? (
              <>
                <Loader className="animate-spin" size={16} aria-hidden="true" />
                <span>正在保存...</span>
              </>
            ) : (
              <>
                <ImageDown size={16} aria-hidden="true" />
                <span>保存图片</span>
              </>
            )}
          </button>
        ) : (
          <div ref={exportGroupRef} className="export-split-group">
            <button
              type="button"
              id="btn-print"
              className="btn btn-primary export-split-main"
              title="原生矢量 PDF 导出（文字可选中、ATS 可解析、体积小）"
              onClick={() => handleExportVectorPDF(draftName)}
              disabled={isExportingPDF}
            >
              {isExportingPDF ? (
                <>
                  <Loader className="animate-spin" size={16} aria-hidden="true" />
                  <span>正在导出...</span>
                </>
              ) : (
                <>
                  <DownloadCloud size={16} aria-hidden="true" />
                  <span>导出 PDF</span>
                </>
              )}
            </button>
            <button
              type="button"
              id="btn-export-options"
              className="btn btn-primary export-split-caret"
              title="切换导出模式（矢量可选中 / 图片兼容兜底）"
              aria-label="选择 PDF 导出模式"
              popoverTarget={exportPopoverId}
              aria-expanded={!supportsNativePopover ? fallbackPopoverOpen : undefined}
              disabled={isExportingPDF}
              onClick={handleToggleExportPopover}
            >
              <ChevronDown size={15} aria-hidden="true" />
            </button>

            <div
              ref={exportPopoverRef}
              id={exportPopoverId}
              popover="auto"
              className={`export-mode-popover ${fallbackPopoverOpen ? 'is-fallback-open' : ''}`}
            >
              <div className="export-popover-heading">选择 PDF 导出模式</div>
              <button
                type="button"
                id="btn-vector-print"
                className="export-option-item recommended"
                onClick={() => {
                  closeExportPopover();
                  handleExportVectorPDF(draftName);
                }}
              >
                <div className="export-option-icon">
                  <Printer size={16} aria-hidden="true" />
                </div>
                <div className="export-option-body">
                  <div className="export-option-title">
                    <span>矢量可选中 PDF</span>
                    <span className="export-option-badge">ATS 推荐</span>
                  </div>
                  <p className="export-option-desc">
                    基于 @media print 原生矢量排版，文字可复制检索、文件极小。在打印窗口选「另存为 PDF」即可。
                  </p>
                </div>
              </button>

              <button
                type="button"
                id="btn-image-pdf"
                className="export-option-item"
                onClick={() => {
                  closeExportPopover();
                  handleExportImagePDF(draftName);
                }}
              >
                <div className="export-option-icon">
                  <FileImage size={16} aria-hidden="true" />
                </div>
                <div className="export-option-body">
                  <div className="export-option-title">
                    <span>图片版 PDF</span>
                    <span className="export-option-badge subtle">兼容兜底</span>
                  </div>
                  <p className="export-option-desc">
                    html2canvas + jsPDF 一键直下，排版像素级一致，适合浏览器打印受限时的兼容兜底。
                  </p>
                </div>
              </button>
            </div>
          </div>
        )}

        <input
          type="file"
          ref={fileInputRef}
          accept=".json"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
      </div>
    </header>
  );
}
