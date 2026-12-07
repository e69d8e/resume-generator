import { useState, useCallback } from 'react';
import {
  exportToPDF,
  exportToVectorPDF,
  exportToToyAlbum,
  shareResumeImageToToy
} from '../utils/pdfExport.js';
import { useResumeUI } from '../context/ResumeContext.jsx';

// EditorHeader 与 PreviewToolbar 共用的导出逻辑，统一 loading 状态、
// 错误提示与容器缺失提示；默认提供原生 @media print 矢量导出，保留图片导出作兼容兜底；
// 在 B站 App 内支持保存到相册与分享简历图。
export function useExportPDF() {
  const { showToast, toyCapabilities } = useResumeUI();
  const [isExporting, setIsExporting] = useState(false);

  const handleExportImagePDF = useCallback(async (draftName = '') => {
    if (isExporting) return;
    const container = document.getElementById('resume-container');
    if (!container) {
      showToast('未找到简历预览区域！', 'error');
      return;
    }
    setIsExporting(true);
    try {
      await exportToPDF(container, '', draftName);
      showToast('图片版 PDF 导出成功！');
    } catch (err) {
      console.error('PDF export failed:', err);
      showToast('图片版 PDF 导出失败，请重试！', 'error');
    } finally {
      setIsExporting(false);
    }
  }, [isExporting, showToast]);

  const handleExportVectorPDF = useCallback(async (draftName = '') => {
    if (isExporting) return;
    const container = document.getElementById('resume-container');
    if (!container) {
      showToast('未找到简历预览区域！', 'error');
      return;
    }
    if (typeof window === 'undefined' || typeof window.print !== 'function') {
      showToast('当前环境不支持原生打印，已切换为图片版 PDF 导出', 'info');
      return handleExportImagePDF(draftName);
    }
    setIsExporting(true);
    try {
      showToast('请在打印窗口选择「另存为 PDF」导出可选中矢量简历（ATS 友好）', 'info', { duration: 5500 });
      await exportToVectorPDF(container, { draftName });
    } catch (err) {
      console.error('Vector PDF export failed:', err);
      showToast('原生矢量打印调用失败，可切换「图片版 PDF」兜底导出', 'error');
    } finally {
      setIsExporting(false);
    }
  }, [isExporting, showToast, handleExportImagePDF]);

  const handleSaveToAlbum = useCallback(async () => {
    if (isExporting) return;
    const container = document.getElementById('resume-container');
    if (!container) {
      showToast('未找到简历预览区域！', 'error');
      return;
    }
    setIsExporting(true);
    try {
      const { savedCount, totalPages } = await exportToToyAlbum(container);
      if (savedCount === 0) {
        showToast('未找到可保存的简历页面', 'error');
      } else if (totalPages > 1) {
        showToast(`已将全部 ${savedCount} 页简历图片保存到相册`);
      } else {
        showToast('简历图片已保存到相册');
      }
    } catch (err) {
      console.error('Save resume to album failed:', err);
      const msg = err?.type === 'invalid_param'
        ? (err.message || '图片体积超限，请更换更小头像后重试')
        : '保存到相册失败，请检查相册权限后重试';
      showToast(msg, 'error');
    } finally {
      setIsExporting(false);
    }
  }, [isExporting, showToast]);

  const handleShareResumeImage = useCallback(async () => {
    if (isExporting) return;
    const container = document.getElementById('resume-container');
    if (!container) {
      showToast('未找到简历预览区域！', 'error');
      return;
    }
    setIsExporting(true);
    try {
      const ok = await shareResumeImageToToy(container);
      if (!ok) {
        showToast('未找到可分享的简历页面', 'error');
      }
    } catch (err) {
      console.error('Share resume image failed:', err);
      showToast('分享简历图片失败，请重试', 'error');
    } finally {
      setIsExporting(false);
    }
  }, [isExporting, showToast]);

  return {
    isExporting,
    isAppAlbumPrimary: Boolean(toyCapabilities?.canSaveImageToAlbum),
    canSharePicture: Boolean(toyCapabilities?.canSharePicture),
    handleExportPDF: handleExportVectorPDF,
    handleExportVectorPDF,
    handleExportImagePDF,
    handleSaveToAlbum,
    handleShareResumeImage
  };
}
