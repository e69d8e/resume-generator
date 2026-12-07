import React, { useState, useEffect } from 'react';
import { FileText, DownloadCloud, ImageDown, Share2, QrCode, Minus, Plus, Maximize2, Loader, FileImage } from 'lucide-react';
import { useResumeUI } from '../../context/ResumeContext.jsx';
import { useExportPDF } from '../../hooks/useExportPDF.js';
import { ZOOM_MIN, ZOOM_MAX, ZOOM_STEP } from '../../constants/defaultState.js';

export default function PreviewToolbar({ pageCount = 1 }) {
  const {
    isSyncing,
    saveFailed,
    zoom,
    setZoom,
    fitScreen,
    setFitScreen,
    toyCapabilities,
    openQrModal
  } = useResumeUI();
  const {
    isExporting,
    isAppAlbumPrimary,
    canSharePicture,
    handleExportVectorPDF,
    handleExportImagePDF,
    handleSaveToAlbum,
    handleShareResumeImage
  } = useExportPDF();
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
      e.preventDefault();
      // 输入法组合态（含 Safari keyCode === 229 事件乱序兜底）不提前触发提交
      if (e.nativeEvent?.isComposing || e.isComposing || e.keyCode === 229 || e.nativeEvent?.keyCode === 229) {
        return;
      }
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
          type="button"
          id="btn-print-preview"
          className="btn btn-primary btn-print-preview"
          title={isAppAlbumPrimary ? '将简历图片保存到系统相册' : '原生矢量 PDF 导出（文字可选中、ATS 友好）'}
          onClick={isAppAlbumPrimary ? handleSaveToAlbum : () => handleExportVectorPDF()}
          disabled={isExporting}
        >
          {isExporting ? (
            <>
              <Loader className="animate-spin" size={14} style={{ marginRight: 6 }} aria-hidden="true" />
              <span>{isAppAlbumPrimary ? '正在保存...' : '正在导出...'}</span>
            </>
          ) : isAppAlbumPrimary ? (
            <>
              <ImageDown size={14} aria-hidden="true" />
              <span>保存图片</span>
            </>
          ) : (
            <>
              <DownloadCloud size={14} aria-hidden="true" />
              <span>导出 PDF</span>
            </>
          )}
        </button>

        {!isAppAlbumPrimary && (
          <button
            type="button"
            id="btn-image-pdf-preview"
            className="toolbar-btn btn-image-pdf-preview"
            title="图片版 PDF（兼容兜底，直接下载）"
            aria-label="导出图片版 PDF（兼容兜底）"
            onClick={() => handleExportImagePDF()}
            disabled={isExporting}
          >
            <FileImage size={15} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="toolbar-right">
        {canSharePicture && (
          <button
            id="btn-share-resume-img"
            className="toolbar-btn"
            title="分享简历图片"
            aria-label="分享简历图片"
            onClick={handleShareResumeImage}
            disabled={isExporting}
          >
            <Share2 size={16} aria-hidden="true" />
          </button>
        )}
        {toyCapabilities.canGetQrCode && (
          <button
            id="btn-preview-toy-qr"
            className="toolbar-btn"
            title="跨端扫码打开"
            aria-label="跨端扫码打开"
            onClick={openQrModal}
          >
            <QrCode size={16} aria-hidden="true" />
          </button>
        )}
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
