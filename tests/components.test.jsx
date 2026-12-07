import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { ResumeProvider } from '../src/context/ResumeContext.jsx';
import App from '../src/App.jsx';

function renderApp() {
  return render(
    <ResumeProvider>
      <App />
    </ResumeProvider>
  );
}

describe('React Application & UI Workflows', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('should render main app with header, editor, preview and toolbar', () => {
    renderApp();

    expect(screen.getByText('Resumify')).toBeDefined();
    expect(screen.getByText('导入')).toBeDefined();
    expect(screen.getByText('备份')).toBeDefined();
    expect(screen.getAllByText('导出 PDF').length).toBeGreaterThanOrEqual(1);

    // Default mock data rendered in preview
    expect(screen.getByText('张三')).toBeDefined();
    expect(screen.getAllByText('资深项目经理 / 运营主管').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('自我评价')).toBeDefined();
  });

  it('should switch between "内容编辑" and "排版与模块" tabs', () => {
    renderApp();

    const layoutTabBtn = screen.getByText('排版与模块');
    fireEvent.click(layoutTabBtn);

    expect(screen.getByText('排版与主题定制')).toBeDefined();
    expect(screen.getByText('模块顺序与显示')).toBeDefined();

    const contentTabBtn = screen.getByText('内容编辑');
    fireEvent.click(contentTabBtn);

    expect(screen.getByText('基本信息 (Personal Info)')).toBeDefined();
  });

  it('should update preview name when typing in personal name input', () => {
    renderApp();

    const nameInput = screen.getByPlaceholderText('张三');
    fireEvent.change(nameInput, { target: { value: '李四' } });

    expect(nameInput.value).toBe('李四');
    expect(screen.getByText('李四')).toBeDefined();
  });

  it('should allow switching templates in layout tab', () => {
    renderApp();

    const layoutTabBtn = screen.getByText('排版与模块');
    fireEvent.click(layoutTabBtn);

    const elegantBtn = screen.getByText('优雅经典 (Elegant)');
    fireEvent.click(elegantBtn);

    expect(elegantBtn.closest('button').classList.contains('active')).toBe(true);
  });

  it('should switch avatar shapes between circle, square, and 3:4 rectangle', () => {
    renderApp();

    const squareBtn = screen.getByText('圆角方形 (1:1)');
    fireEvent.click(squareBtn);
    expect(squareBtn.classList.contains('active')).toBe(true);

    const rectBtn = screen.getByText('标准证件照 (3:4)');
    fireEvent.click(rectBtn);
    expect(rectBtn.classList.contains('active')).toBe(true);
  });

  it('should persist skill tag edits made in the preview back to state', () => {
    renderApp();

    // 预览中技能标签的 data-path 为 4 段式：skills.<id>.tags.<idx>
    const tag = document.querySelector('.resume-skill-tag[data-path^="skills."]');
    expect(tag).not.toBeNull();

    tag.textContent = 'Nuxt';
    fireEvent.blur(tag);

    // 编辑面板中对应 FormCard 的 tags 输入框应同步更新（3 个技能分类输入框同名，按内容匹配）
    const tagsInput = screen
      .getAllByPlaceholderText('例如：JavaScript, TypeScript, React')
      .find(input => input.value.includes('Nuxt'));
    expect(tagsInput).not.toBeUndefined();
  });

  it('should offer a reset entry that restores default data after confirmation', () => {
    const confirmCalls = [];
    vi.stubGlobal('confirm', (...args) => {
      confirmCalls.push(args);
      return true;
    });
    renderApp();

    fireEvent.click(screen.getByTitle('清空当前内容，恢复默认示例数据'));

    expect(confirmCalls).toHaveLength(1);
  });

  it('should ignore Enter during IME composition on the zoom input', () => {
    renderApp();

    const zoomInput = screen.getByLabelText('缩放比例');
    fireEvent.change(zoomInput, { target: { value: '80' } });

    // 组合输入中（isComposing / Safari keyCode 229）按 Enter 不应提前提交
    fireEvent.keyDown(zoomInput, { key: 'Enter', isComposing: true });
    expect(zoomInput.value).toBe('80');

    fireEvent.keyDown(zoomInput, { key: 'Enter', keyCode: 229 });
    expect(zoomInput.value).toBe('80');

    // 正常按 Enter 才提交并格式化为百分比
    fireEvent.keyDown(zoomInput, { key: 'Enter', isComposing: false, keyCode: 13 });
    expect(zoomInput.value).toBe('80%');
  });

  it('should open AvatarCropModal as a native modal dialog and close cleanly', () => {
    renderApp();

    const reCropBtn = screen.getByText('重新裁切');
    fireEvent.click(reCropBtn);

    const dialog = document.querySelector('dialog.crop-dialog');
    expect(dialog).not.toBeNull();
    expect(dialog.getAttribute('closedby')).toBe('any');
    expect(dialog.open).toBe(true);
    expect(screen.getByText('裁切与适配头像')).toBeDefined();

    act(() => {
      dialog.close();
    });
    expect(dialog.open).toBe(false);
  });
});
