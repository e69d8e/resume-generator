import React, { useRef, useEffect, useState, useCallback, useDeferredValue } from 'react';
import { useResumeData, useResumeUI } from '../../context/ResumeContext.jsx';
import ResumePage from './ResumePage.jsx';
import { renderFullResumeHTML, paginateContent } from '../../utils/pagination.js';
import { readEditableText } from '../../utils/domText.js';
import { ZOOM_MIN, ZOOM_MAX, ZOOM_STEP, ZOOM_FIT_CAP } from '../../constants/defaultState.js';

export default function ResumeContainer({ onPageCountChange }) {
  const { state, updatePersonal, updateSummary, updateSubitem, updateSkillTag } = useResumeData();
  const { zoom, setZoom, fitScreen, setFitScreen } = useResumeUI();
  const containerRef = useRef(null);
  const wrapperRef = useRef(null);
  const pagesJsonRef = useRef(null);
  const autoFitDoneRef = useRef(false);

  // 分页计算包含几十次 DOM 挂载测量，成本高：挂载时同步算一次保证首屏正确，
  // 之后跟随 deferred 值低优先级更新，打字不卡输入
  const [pages, setPages] = useState(() => {
    try {
      const { headerHTML, bodyHTML } = renderFullResumeHTML(state);
      const initialPages = paginateContent(headerHTML, bodyHTML, state);
      pagesJsonRef.current = JSON.stringify(initialPages);
      return initialPages;
    } catch {
      return [{ header: '', body: '' }];
    }
  });
  const deferredState = useDeferredValue(state);

  useEffect(() => {
    try {
      const { headerHTML, bodyHTML } = renderFullResumeHTML(deferredState);
      const computedPages = paginateContent(headerHTML, bodyHTML, deferredState);
      // 分页结果未变化时跳过 setState，避免整页 DOM 被无谓重建
      const nextJson = JSON.stringify(computedPages);
      if (nextJson !== pagesJsonRef.current) {
        pagesJsonRef.current = nextJson;
        setPages(computedPages);
      }
      if (onPageCountChange) {
        onPageCountChange(computedPages.length);
      }
    } catch (err) {
      console.warn('Pagination calculation error, falling back to single page:', err);
      const { headerHTML, bodyHTML } = renderFullResumeHTML(deferredState);
      pagesJsonRef.current = null;
      setPages([{ header: headerHTML, body: bodyHTML }]);
      if (onPageCountChange) {
        onPageCountChange(1);
      }
    }
  }, [deferredState, onPageCountChange]);

  // Fit screen logic
  useEffect(() => {
    if (!fitScreen) return;
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    let raf = 0;
    const calculateFit = () => {
      // 扣除预览容器自身的左右 padding。之前固定减 48px，但桌面实际是 40px，
      // 导致“适应屏幕”后左侧仍被裁掉一截。
      const styles = window.getComputedStyle(wrapper);
      const paddingLeft = Number.parseFloat(styles.paddingLeft) || 0;
      const paddingRight = Number.parseFloat(styles.paddingRight) || 0;
      const horizontalPadding = paddingLeft + paddingRight || 48;
      const width = wrapper.clientWidth - horizontalPadding;
      const a4WidthPx = 794; // 210mm at 96 DPI
      if (width > 0) {
        const targetZoom = Math.min(ZOOM_FIT_CAP, Math.max(ZOOM_MIN, width / a4WidthPx));
        setZoom(Math.round(targetZoom * 100) / 100);
      }
    };

    calculateFit();
    // ResizeObserver 同时覆盖窗口缩放与编辑面板宽度变化（tab 切换/折叠）
    if (typeof ResizeObserver === 'undefined') return () => cancelAnimationFrame(raf);
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(calculateFit);
    });
    observer.observe(wrapper);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [fitScreen, setZoom]);

  // 首次可见时若预览列放不下 A4，自动进入“适应屏幕”。
  // 移动端编辑视图里 preview 是隐藏的（clientWidth=0），等它显示后由 ResizeObserver 触发。
  useEffect(() => {
    if (fitScreen || autoFitDoneRef.current) return;
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    let raf = 0;
    const checkInitialFit = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const width = wrapper.clientWidth;
        if (width <= 0) return;
        autoFitDoneRef.current = true;
        if (width < 794 + 80) {
          setFitScreen(true);
        }
      });
    };

    checkInitialFit();
    if (typeof ResizeObserver === 'undefined') return () => cancelAnimationFrame(raf);
    const observer = new ResizeObserver(checkInitialFit);
    observer.observe(wrapper);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [fitScreen, setFitScreen]);

  // Ctrl / Cmd + Wheel zoom
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const handleWheel = (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        setFitScreen(false);
        const delta = e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP;
        setZoom(prev => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round((prev + delta) * 100) / 100)));
      }
    };

    wrapper.addEventListener('wheel', handleWheel, { passive: false });
    return () => wrapper.removeEventListener('wheel', handleWheel);
  }, [setZoom, setFitScreen]);

  const handleContentEditableBlur = useCallback((e) => {
    const target = e.target;
    const path = target.getAttribute('data-path');
    if (!path) return;
    // 必须还原 <br>/块级元素的换行，否则在预览里编辑多行描述会把换行吞掉
    const val = readEditableText(target);
    const parts = path.split('.');
    if (parts.length === 2 && parts[0] === 'personal') {
      updatePersonal(parts[1], val);
    } else if (parts.length === 1 && parts[0] === 'summary') {
      updateSummary(val);
    } else if (parts.length === 3) {
      updateSubitem(parts[0], parts[1], parts[2], val);
    } else if (parts.length === 4 && parts[0] === 'skills' && parts[2] === 'tags') {
      updateSkillTag(parts[1], Number(parts[3]), val);
    }
  }, [updatePersonal, updateSummary, updateSubitem, updateSkillTag]);

  return (
    <div
      ref={wrapperRef}
      className="preview-container"
      role="region"
      aria-label="简历预览"
      tabIndex={0}
    >
      <div
        id="resume-container"
        ref={containerRef}
        className="resume-container"
        style={{
          transform: `scale(${zoom})`,
          transformOrigin: 'top center'
        }}
        onBlur={handleContentEditableBlur}
      >
        {pages.map((p, index) => (
          <ResumePage key={index} pageNumber={index + 1}>
            <div
              className="resume-page-inner"
              dangerouslySetInnerHTML={{ __html: (p.header || '') + (p.body || '') }}
            />
          </ResumePage>
        ))}
      </div>
    </div>
  );
}
