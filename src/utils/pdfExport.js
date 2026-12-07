import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import {
  TOY_ALBUM_MAX_BASE64_CHARS,
  TOY_SHARE_PIC_MAX_BASE64_CHARS,
  saveImageToToyAlbum,
  sharePictureViaToy
} from './toySdk.js';

// 模块级互斥：两个导出入口同屏可见，防止并发导出时互相改写
// transform/contenteditable 导致对方截图被污染
let isExporting = false;

const JPEG_QUALITY_STEPS = [0.92, 0.84, 0.75, 0.65, 0.55];

// 文件名优先从预览 DOM 取，避免为了拿姓名而订阅整个简历数据 Context
function resolveResumeName(resumeContainerEl, fallback) {
  const el = resumeContainerEl?.querySelector('.resume-name, .continuation-name');
  const text = (el?.textContent || '').trim();
  return text || fallback || 'resume';
}

export function buildPdfFileName(resumeContainerEl, resumeName = '', draftName = '') {
  const baseName = resolveResumeName(resumeContainerEl, resumeName);
  const now = new Date();
  const dateStr = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const sanitize = (str) => String(str || '').replace(/[\\/:*?"<>|]/g, '_').trim();
  const safeBase = sanitize(baseName) || 'resume';
  const safeDraft = sanitize(draftName);
  const namePart = safeDraft && safeDraft !== '默认简历' && !safeBase.includes(safeDraft)
    ? `${safeBase}_${safeDraft}`
    : safeBase;
  return `${namePart}_${dateStr}`;
}

// 原生 @media print 矢量 PDF 导出：文字可选中、可检索、ATS 友好、体积小
export async function exportToVectorPDF(resumeContainerEl, options = {}) {
  const { resumeName = '', draftName = '', printFn } = options;
  const invokePrint = typeof printFn === 'function'
    ? printFn
    : (typeof window !== 'undefined' && typeof window.print === 'function' ? () => window.print() : null);

  if (!resumeContainerEl || !invokePrint || isExporting) {
    return false;
  }

  const pages = resumeContainerEl.querySelectorAll('.resume-page');
  if (!pages || pages.length === 0) {
    return false;
  }

  isExporting = true;

  const originalTitle = typeof document !== 'undefined' ? document.title : '';
  const originalTransform = resumeContainerEl.style.transform;
  const editables = resumeContainerEl.querySelectorAll('[contenteditable="true"]');
  const rootEl = typeof document !== 'undefined' ? document.documentElement : null;

  if (typeof document !== 'undefined' && document.activeElement && typeof document.activeElement.blur === 'function') {
    document.activeElement.blur();
  }

  let cleanedUp = false;
  let fallbackTimer = null;

  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('afterprint', cleanup);
    }
    if (typeof document !== 'undefined') {
      document.title = originalTitle;
    }
    editables.forEach(el => {
      el.setAttribute('contenteditable', 'true');
    });
    resumeContainerEl.style.transform = originalTransform;
    if (rootEl) {
      delete rootEl.dataset.printingVector;
    }
    isExporting = false;
  };

  try {
    const fileStem = buildPdfFileName(resumeContainerEl, resumeName, draftName);
    if (typeof document !== 'undefined') {
      document.title = fileStem;
    }
    if (rootEl) {
      rootEl.dataset.printingVector = 'true';
    }
    resumeContainerEl.style.transform = 'none';
    editables.forEach(el => {
      el.setAttribute('contenteditable', 'false');
    });

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise(resolve => setTimeout(resolve, 400))
      ]).catch(() => {});
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('afterprint', cleanup, { once: true });
    }

    invokePrint();

    // 桌面浏览器在打印对话框关闭后同步返回；若环境未触发 afterprint，300ms 后兜底恢复现场
    fallbackTimer = setTimeout(cleanup, 300);
    return true;
  } catch (err) {
    cleanup();
    console.error('Vector PDF export failed:', err);
    throw err;
  }
}

// 将 canvas 编码为不超过字符上限的 JPEG data URL（口径含 data:image/jpeg;base64, 前缀，与 Toy SDK 一致）
export function encodeCanvasWithinBudget(canvas, maxBase64Chars = TOY_SHARE_PIC_MAX_BASE64_CHARS) {
  if (!canvas || typeof canvas.toDataURL !== 'function') return null;
  for (const quality of JPEG_QUALITY_STEPS) {
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length <= maxBase64Chars) {
      return dataUrl;
    }
  }
  return null;
}

async function withCaptureReady(resumeContainerEl, task) {
  if (!resumeContainerEl || isExporting) return null;
  isExporting = true;

  const originalTransform = resumeContainerEl.style.transform;
  resumeContainerEl.style.transform = 'none';

  // 移动端处于“编辑”Tab 时预览面板为 display: none，临时加导出捕获类移到屏幕外完成布局
  const appContainer = resumeContainerEl.closest?.('.app-container');
  const previewPanel = resumeContainerEl.closest?.('.preview-panel');
  const needsHiddenPanelReveal = Boolean(
    appContainer && previewPanel && previewPanel.offsetWidth === 0
  );
  if (needsHiddenPanelReveal) {
    appContainer.classList.add('exporting-capture');
  }

  const editables = resumeContainerEl.querySelectorAll('[contenteditable="true"]');
  editables.forEach(el => {
    el.setAttribute('contenteditable', 'false');
  });

  try {
    await new Promise(r => setTimeout(r, 150));
    const pages = resumeContainerEl.querySelectorAll('.resume-page');
    if (!pages || pages.length === 0) return null;
    return await task(pages);
  } finally {
    editables.forEach(el => {
      el.setAttribute('contenteditable', 'true');
    });
    if (needsHiddenPanelReveal) {
      appContainer.classList.remove('exporting-capture');
    }
    resumeContainerEl.style.transform = originalTransform;
    isExporting = false;
  }
}

export async function exportToPDF(resumeContainerEl, resumeName = '', draftName = '') {
  try {
    const result = await withCaptureReady(resumeContainerEl, async (pages) => {
      const pdf = new jsPDF('p', 'mm', 'a4');

      for (let i = 0; i < pages.length; i++) {
        const canvas = await html2canvas(pages[i], {
          scale: 3,
          useCORS: true,
          backgroundColor: '#ffffff',
          logging: false
        });

        const imgData = canvas.toDataURL('image/png');
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, 0, 210, 297);
      }

      const fileStem = buildPdfFileName(resumeContainerEl, resumeName, draftName);
      pdf.save(`${fileStem}.pdf`);
      return true;
    });
    return Boolean(result);
  } catch (err) {
    console.error('PDF export failed:', err);
    throw err;
  }
}

// 逐页截图并严格控体积（默认目标 2MB，兼顾 saveImageToAlbum 体验建议与 sharePicture 2MB 上限）
export async function captureResumeImages(resumeContainerEl, options = {}) {
  const {
    maxBase64Chars = TOY_SHARE_PIC_MAX_BASE64_CHARS,
    hardMaxBase64Chars = TOY_ALBUM_MAX_BASE64_CHARS,
    initialScale = 2,
    fallbackScale = 1.5,
    maxPages = Infinity,
    captureCanvas = (pageEl, scale) => html2canvas(pageEl, {
      scale,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false
    })
  } = options;

  const images = await withCaptureReady(resumeContainerEl, async (pages) => {
    const count = Math.min(pages.length, maxPages);
    const results = [];

    for (let i = 0; i < count; i++) {
      let canvas = await captureCanvas(pages[i], initialScale);
      let dataUrl = encodeCanvasWithinBudget(canvas, maxBase64Chars);

      if (!dataUrl) {
        canvas = await captureCanvas(pages[i], fallbackScale);
        dataUrl = encodeCanvasWithinBudget(canvas, maxBase64Chars);
      }

      // 若目标 2MB 仍超限，对允许 5MB 硬上限的相册保存再做一次兜底编码
      if (!dataUrl && hardMaxBase64Chars > maxBase64Chars) {
        dataUrl = encodeCanvasWithinBudget(canvas, hardMaxBase64Chars);
      }

      if (!dataUrl) {
        const err = new Error(`第 ${i + 1} 页图片体积超过平台限制，请压缩头像或精简内容后重试`);
        err.type = 'invalid_param';
        throw err;
      }

      results.push(dataUrl);
    }

    return results;
  });

  return images || [];
}

export async function exportToToyAlbum(resumeContainerEl, options = {}) {
  const {
    saveFn = saveImageToToyAlbum,
    hintMsg = '需要相册权限以保存简历图片',
    captureCanvas
  } = options;

  const images = await captureResumeImages(resumeContainerEl, {
    maxBase64Chars: TOY_SHARE_PIC_MAX_BASE64_CHARS,
    hardMaxBase64Chars: TOY_ALBUM_MAX_BASE64_CHARS,
    captureCanvas
  });

  if (images.length === 0) {
    return { savedCount: 0, totalPages: 0 };
  }

  let savedCount = 0;
  for (const dataUrl of images) {
    await saveFn(dataUrl, hintMsg);
    savedCount += 1;
  }

  return { savedCount, totalPages: images.length };
}

export async function shareResumeImageToToy(resumeContainerEl, options = {}) {
  const { shareFn = sharePictureViaToy, captureCanvas } = options;

  // sharePicture 仅接收单张图片且严格 2MB 上限，默认分享首页简历图
  const images = await captureResumeImages(resumeContainerEl, {
    maxBase64Chars: TOY_SHARE_PIC_MAX_BASE64_CHARS,
    hardMaxBase64Chars: TOY_SHARE_PIC_MAX_BASE64_CHARS,
    maxPages: 1,
    captureCanvas
  });

  if (images.length === 0) return false;
  await shareFn(images[0]);
  return true;
}
