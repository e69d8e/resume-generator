import { describe, it, expect, vi, afterEach } from 'vitest';
import { buildPdfFileName, exportToVectorPDF } from '../src/utils/pdfExport.js';

function createMockResumeContainer(name = '张三', pageCount = 2) {
  const container = document.createElement('div');
  container.id = 'resume-container';
  container.style.transform = 'scale(0.85)';

  for (let i = 0; i < pageCount; i++) {
    const page = document.createElement('div');
    page.className = 'resume-page';
    if (i === 0) {
      const h1 = document.createElement('h1');
      h1.className = 'resume-name';
      h1.setAttribute('contenteditable', 'true');
      h1.textContent = name;
      page.appendChild(h1);
    }
    const desc = document.createElement('div');
    desc.setAttribute('contenteditable', 'true');
    desc.textContent = `Page ${i + 1} content`;
    page.appendChild(desc);
    container.appendChild(page);
  }
  document.body.appendChild(container);
  return container;
}

describe('Vector PDF export (@media print)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    document.title = 'Resumify';
    delete document.documentElement.dataset.printingVector;
    vi.restoreAllMocks();
  });

  it('builds clean PDF file names with optional draft label and strips illegal characters', () => {
    const container = createMockResumeContainer('张/三:简历');
    const basic = buildPdfFileName(container, '', '默认简历');
    expect(basic).toMatch(/^张_三_简历_\d{6}$/);

    const withDraft = buildPdfFileName(container, '', '后端开发*春招');
    expect(withDraft).toMatch(/^张_三_简历_后端开发_春招_\d{6}$/);
  });

  it('prepares DOM for native print, sets document.title, and restores state on afterprint', async () => {
    document.title = 'Resumify - 原标题';
    const container = createMockResumeContainer('李四', 2);

    let titleDuringPrint = '';
    let transformDuringPrint = '';
    let editableDuringPrint = '';
    let printingAttrDuringPrint = '';

    const printFn = vi.fn(() => {
      titleDuringPrint = document.title;
      transformDuringPrint = container.style.transform;
      editableDuringPrint = container.querySelector('.resume-name').getAttribute('contenteditable');
      printingAttrDuringPrint = document.documentElement.dataset.printingVector;
      window.dispatchEvent(new Event('afterprint'));
    });

    const result = await exportToVectorPDF(container, {
      draftName: '前端开发',
      printFn
    });

    expect(result).toBe(true);
    expect(printFn).toHaveBeenCalledTimes(1);
    expect(titleDuringPrint).toMatch(/^李四_前端开发_\d{6}$/);
    expect(transformDuringPrint).toBe('none');
    expect(editableDuringPrint).toBe('false');
    expect(printingAttrDuringPrint).toBe('true');

    // afterprint 触发后现场完全恢复
    expect(document.title).toBe('Resumify - 原标题');
    expect(container.style.transform).toBe('scale(0.85)');
    expect(container.querySelector('.resume-name').getAttribute('contenteditable')).toBe('true');
    expect(document.documentElement.dataset.printingVector).toBeUndefined();
  });

  it('restores state safely if printFn throws', async () => {
    document.title = 'Resumify';
    const container = createMockResumeContainer('王五', 1);
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(exportToVectorPDF(container, {
      printFn: () => { throw new Error('print blocked'); }
    })).rejects.toThrow('print blocked');

    expect(consoleSpy).toHaveBeenCalled();
    expect(document.title).toBe('Resumify');
    expect(container.style.transform).toBe('scale(0.85)');
    expect(container.querySelector('.resume-name').getAttribute('contenteditable')).toBe('true');
  });

  it('returns false when container has no resume pages', async () => {
    const empty = document.createElement('div');
    const printFn = vi.fn();
    const result = await exportToVectorPDF(empty, { printFn });
    expect(result).toBe(false);
    expect(printFn).not.toHaveBeenCalled();
  });
});
