import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ResumeProvider } from '../src/context/ResumeContext.jsx';
import App from '../src/App.jsx';

function renderApp() {
  return render(
    <ResumeProvider>
      <App />
    </ResumeProvider>
  );
}

describe('New Features End-to-End UI Workflows', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('supports native vector PDF export by default and retains image PDF fallback option', async () => {
    const printSpy = vi.fn(() => {
      window.dispatchEvent(new Event('afterprint'));
    });
    vi.stubGlobal('print', printSpy);

    renderApp();

    // 主按钮触发原生矢量打印（@media print）
    const primaryExportBtn = document.getElementById('btn-print');
    fireEvent.click(primaryExportBtn);

    await waitFor(() => {
      expect(printSpy).toHaveBeenCalledTimes(1);
    });

    // 导出模式菜单同时包含矢量可选中模式与图片兼容兜底模式
    expect(document.getElementById('btn-vector-print')).not.toBeNull();
    expect(document.getElementById('btn-image-pdf')).not.toBeNull();
  });

  it('creates role-specific drafts, switches without overwriting, and duplicates with one click', async () => {
    renderApp();

    // 在默认草稿里修改姓名
    const nameInput = screen.getByPlaceholderText('张三');
    fireEvent.change(nameInput, { target: { value: '林深' } });

    // 打开版本管理弹窗
    fireEvent.click(document.getElementById('btn-open-drafts'));
    const dialog = document.querySelector('dialog.draft-manager-dialog');
    expect(dialog.open).toBe(true);

    // 创建一个「后端」岗位草稿
    const draftNameInput = screen.getByLabelText('新版本名称（选填）');
    fireEvent.change(draftNameInput, { target: { value: '后端研发 - 2026春招' } });
    fireEvent.submit(draftNameInput.closest('form'));

    // 切换到新草稿后：保留用户姓名「林深」，同时自动填充后端岗位模板
    await waitFor(() => {
      expect(screen.getByPlaceholderText('张三').value).toBe('林深');
      expect(screen.getAllByText(/高级后端开发工程师/).length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getByText('2 份')).toBeDefined();

    // 一键复制当前草稿
    fireEvent.click(document.getElementById('btn-quick-duplicate-draft'));
    expect(screen.getByText('3 份')).toBeDefined();
    expect(screen.getAllByText('后端研发 - 2026春招 (副本)').length).toBeGreaterThanOrEqual(1);

    // 切回默认简历：原默认简历内容完整保留（资深项目经理），未被新草稿覆盖
    fireEvent.click(document.getElementById('btn-open-drafts'));
    fireEvent.click(screen.getByText('默认简历').closest('button'));
    await waitFor(() => {
      expect(screen.getAllByText(/资深项目经理/).length).toBeGreaterThanOrEqual(1);
    });
  });

  it('opens STAR polish from a project card, applies polished copy, and scans JD gaps offline to add skills', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              polished: '1. 主导数字化平台迁移架构，协调 80+ 研发团队，上线后运营成本下降 20%。',
              star: {
                situation: '传统办公协同效率低',
                task: '6 个月完成全集团迁移',
                action: '制定灰度迁移方案并统筹 80+ 人团队',
                result: '15,000+ 员工无缝切换，成本降 20%'
              },
              improvements: ['明确 STAR 叙事层次'],
              missingInfo: []
            })
          }
        }]
      })
    }));
    vi.stubGlobal('fetch', fetchMock);

    renderApp();

    // 1. 点击项目卡片内的「STAR 润色」按钮
    const starBtns = document.querySelectorAll('.star-polish-inline-btn');
    expect(starBtns.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(starBtns[starBtns.length - 1]);

    const aiDialog = document.querySelector('dialog.ai-assistant-dialog');
    expect(aiDialog.open).toBe(true);

    // 2. 切到 API 设置填写 BYOK Key，并验证密码显隐切换 aria-pressed
    fireEvent.click(document.getElementById('ai-tab-btn-settings'));
    const apiKeyInput = screen.getByLabelText('API Key');
    expect(apiKeyInput.getAttribute('type')).toBe('password');

    const toggleKeyBtn = screen.getByLabelText('显示 API Key');
    expect(toggleKeyBtn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(toggleKeyBtn);
    expect(apiKeyInput.getAttribute('type')).toBe('text');
    expect(screen.getByLabelText('隐藏 API Key').getAttribute('aria-pressed')).toBe('true');

    fireEvent.change(apiKeyInput, { target: { value: 'sk-byok-demo-key' } });
    fireEvent.submit(apiKeyInput.closest('form'));

    // 3. 切回 STAR 润色，执行润色并一键应用到简历
    fireEvent.click(document.getElementById('ai-tab-btn-star'));
    fireEvent.click(document.getElementById('btn-run-star-polish'));

    await waitFor(() => {
      expect(document.getElementById('ai-polished-textarea')).not.toBeNull();
    });
    expect(document.getElementById('ai-polished-textarea').value).toContain('主导数字化平台迁移架构');

    fireEvent.click(document.getElementById('btn-apply-star-result'));
    await waitFor(() => {
      expect(screen.getAllByText(/主导数字化平台迁移架构/).length).toBeGreaterThanOrEqual(1);
    });

    // 4. 切到 JD 关键词对比，执行本地免 Key 扫描并一键把缺失词加入技能栏
    fireEvent.click(document.getElementById('ai-tab-btn-jd'));
    const jdInput = screen.getByLabelText('粘贴目标岗位 JD（岗位职责与任职要求）');
    fireEvent.change(jdInput, {
      target: { value: '岗位要求：精通 Kubernetes、Kafka、Prometheus、Spring Boot 与高并发分布式架构。' }
    });
    fireEvent.click(document.getElementById('btn-run-jd-local'));

    expect(screen.getByText('关键词缺口（优先核对并补充）')).toBeDefined();
    const addSkillButtons = screen.getAllByText('加入技能栏');
    expect(addSkillButtons.length).toBeGreaterThan(0);
    fireEvent.click(addSkillButtons[0].closest('button'));

    // 确认该缺失关键词已回写至简历技能标签
    await waitFor(() => {
      expect(screen.getAllByText('已加入技能').length).toBeGreaterThanOrEqual(1);
    });
  });
});
