import React, { useState, useEffect } from 'react';
import { FileText, DownloadCloud, Minus, Plus, Maximize2, Loader } from 'lucide-react';
import { useResumeUI } from '../../context/ResumeContext.jsx';
import { useExportPDF } from '../../hooks/useExportPDF.js';
import { ZOOM_MIN, ZOOM_MAX, ZOOM_STEP } from '../../constants/defaultState.js';

export default function PreviewToolbar({ pageCount = 1 }) {
  const { isSyncing, saveFailed, zoom, setZoom, fitScreen, setFitScreen } = useResumeUI();
  const { isExporting, handleExportPDF } = useExportPDF();
  const [zoomInputValue, setZoomInputValue] = useState(`${Math.round(zoom * 100)}%`);

  useEffect(() => {
    setZoomInputValue(`${Math.round(zoom * 100)}%`);
  }, [zoom]);

  const handleZoomIn = () => {
    setFitScreen(false);
    setZoom(prev => Math.min(ZOOM_MAX, Math.round((prev + ZOOM_STEP) * 100) / 100));
  };

  const handleZoomOut = () => {
    setFitScreen(false);
    setZoom(prev => Math.max(ZOOM_MIN, Math.round((prev - ZOOM_STEP) * 100) / 100));
  };

  const handleFitScreen = () => {
    setFitScreen(prev => !prev);
  };

  // 解析"50%"或"50"形式的输入，非法值回退为当前缩放
  const applyZoomInput = () => {
    const raw = zoomInputValue.replace('%', '').trim();
    const num = Number.parseInt(raw, 10);
    const minPercent = Math.round(ZOOM_MIN * 100);
    const maxPercent = Math.round(ZOOM_MAX * 100);
    if (!Number.isNaN(num) && num >= minPercent && num <= maxPercent) {
      setFitScreen(false);
      setZoom(num / 100);
    } else {
      setZoomInputValue(`${Math.round(zoom * 100)}%`);
    }
  };

  const handleZoomInputKeyDown = (e) => {
    if (e.key === 'Enter') {
      applyZoomInput();
      e.target.blur();
    }
  };

  return (
    <div className="preview-toolbar">
      <div className="toolbar-left">
        <span className={`status-indicator ${saveFailed ? 'save-failed' : ''}`}>
          <span className={`pulse-dot ${isSyncing ? 'syncing' : ''} ${saveFailed ? 'error' : ''}`} />
          <span className="status-text">{saveFailed ? '保存失败' : isSyncing ? '保存中...' : '已自动保存'}</span>
        </span>

        <span
          id="page-count"
          className={`page-count-badge ${pageCount > 1 ? 'multi-page' : ''}`}
          title={pageCount > 1 ? `当前简历共 ${pageCount} 页` : '当前简历页数'}
        >
          <FileText size={14} />
          <span>{pageCount} 页</span>
        </span>

        <button
          id="btn-print-preview"
          className="btn btn-primary btn-print-preview"
          title="导出图片版 PDF，排版稳定；如需可选中文字请使用浏览器打印"
          onClick={handleExportPDF}
          disabled={isExporting}
        >
          {isExporting ? (
            <>
              <Loader className="animate-spin" size={14} style={{ marginRight: 6 }} />
              <span>正在导出...</span>
            </>
          ) : (
            <>
              <DownloadCloud size={14} />
              <span>导出 PDF</span>
            </>
          )}
        </button>
      </div>

      <div className="toolbar-right">
        <button
          id="btn-zoom-out"
          className="toolbar-btn"
          title="缩小"
          aria-label="缩小预览"
          onClick={handleZoomOut}
        >
          <Minus size={16} />
        </button>
        <input
          type="text"
          id="zoom-value"
          value={zoomInputValue}
          onChange={(e) => setZoomInputValue(e.target.value)}
          onKeyDown={handleZoomInputKeyDown}
          onBlur={applyZoomInput}
          aria-label="缩放比例"
          title="输入缩放比例后回车确认"
        />
        <button
          id="btn-zoom-in"
          className="toolbar-btn"
          title="放大"
          aria-label="放大预览"
          onClick={handleZoomIn}
        >
          <Plus size={16} />
        </button>
        <div className="divider" />
        <button
          id="btn-fit-screen"
          className={`toolbar-btn ${fitScreen ? 'active' : ''}`}
          title="适应屏幕"
          aria-label="适应屏幕"
          aria-pressed={fitScreen}
          onClick={handleFitScreen}
        >
          <Maximize2 size={16} />
        </button>
      </div>
    </div>
  );
}
