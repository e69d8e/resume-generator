import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  DEFAULT_TOY_CAPABILITIES,
  TOY_ALBUM_MAX_BASE64_CHARS,
  TOY_SHARE_PIC_MAX_BASE64_CHARS,
  detectToyCapabilities,
  applyToySafeAreaCSS,
  clearToySafeAreaCSS,
  saveImageToToyAlbum,
  sharePictureViaToy,
  requestToyQrCode
} from '../src/utils/toySdk.js';
import { encodeCanvasWithinBudget, exportToToyAlbum } from '../src/utils/pdfExport.js';
import { ResumeProvider } from '../src/context/ResumeContext.jsx';
import App from '../src/App.jsx';

describe('Toy JS SDK adapter & export safeguards', () => {
  afterEach(() => {
    delete window.toy;
    clearToySafeAreaCSS();
    vi.restoreAllMocks();
  });

  it('returns default disabled capabilities when window.toy is absent', async () => {
    const caps = await detectToyCapabilities();
    expect(caps).toEqual(DEFAULT_TOY_CAPABILITIES);
  });

  it('detects App vs Web capabilities accurately via toy.isSupport', async () => {
    window.toy = {
      isSupport: vi.fn(async (ability) => ability === 'getQrCode')
    };
    const webCaps = await detectToyCapabilities();
    expect(webCaps.sdkAvailable).toBe(true);
    expect(webCaps.inToyApp).toBe(false);
    expect(webCaps.canGetQrCode).toBe(true);
    expect(webCaps.canSaveImageToAlbum).toBe(false);

    window.toy = {
      isSupport: vi.fn(async (ability) =>
        ['saveImageToAlbum', 'sharePicture', 'share', 'getQrCode', 'getContainerState', 'onContainerChange', 'onPageClose'].includes(ability)
      )
    };
    const appCaps = await detectToyCapabilities();
    expect(appCaps.inToyApp).toBe(true);
    expect(appCaps.canSaveImageToAlbum).toBe(true);
    expect(appCaps.canSharePicture).toBe(true);
    expect(appCaps.canShare).toBe(true);
    expect(appCaps.canObserveContainer).toBe(true);
    expect(appCaps.canListenPageClose).toBe(true);
  });

  it('writes and cleans up CSS px safe-area variables without dividing by DPR', () => {
    applyToySafeAreaCSS({ safeArea: { top: 44, right: 0, bottom: 34, left: 0 } }, true);
    expect(document.documentElement.dataset.toyApp).toBe('true');
    expect(document.documentElement.style.getPropertyValue('--toy-safe-top')).toBe('44px');
    expect(document.documentElement.style.getPropertyValue('--toy-safe-bottom')).toBe('34px');

    clearToySafeAreaCSS();
    expect(document.documentElement.dataset.toyApp).toBeUndefined();
    expect(document.documentElement.style.getPropertyValue('--toy-safe-top')).toBe('');
  });

  it('enforces 5MB album limit and 2MB sharePicture limit before invoking SDK', async () => {
    const saveImageToAlbum = vi.fn(async () => ({ localPath: '/tmp/a.jpg' }));
    const sharePicture = vi.fn(async () => {});
    const getQrCode = vi.fn(async () => ({
      base64: 'data:image/png;base64,AAA',
      url: 'https://www.bilibili.com/toy/resumify/index.html'
    }));
    window.toy = {
      isSupport: vi.fn(async () => true),
      saveImageToAlbum,
      sharePicture,
      getQrCode
    };

    const oversizedAlbum = 'a'.repeat(TOY_ALBUM_MAX_BASE64_CHARS + 1);
    await expect(saveImageToToyAlbum(oversizedAlbum)).rejects.toMatchObject({ type: 'invalid_param' });
    expect(saveImageToAlbum).not.toHaveBeenCalled();

    const oversizedShare = 'a'.repeat(TOY_SHARE_PIC_MAX_BASE64_CHARS + 1);
    await expect(sharePictureViaToy(oversizedShare)).rejects.toMatchObject({ type: 'invalid_param' });
    expect(sharePicture).not.toHaveBeenCalled();

    await saveImageToToyAlbum('data:image/jpeg;base64,OK');
    expect(saveImageToAlbum).toHaveBeenCalledTimes(1);

    const qr = await requestToyQrCode({ size: 320 });
    expect(qr.url).toContain('/toy/resumify/index.html');
    expect(getQrCode).toHaveBeenCalledWith({ size: 320 });
  });

  it('steps down JPEG quality and scale to stay within Toy image budget', async () => {
    const mockCanvas = {
      toDataURL: vi.fn((_, quality) => (quality > 0.8 ? 'x'.repeat(2500) : 'data:image/jpeg;base64,small'))
    };
    const encoded = encodeCanvasWithinBudget(mockCanvas, 1000);
    expect(encoded).toBe('data:image/jpeg;base64,small');

    const container = document.createElement('div');
    const page1 = document.createElement('div');
    page1.className = 'resume-page';
    const page2 = document.createElement('div');
    page2.className = 'resume-page';
    container.append(page1, page2);

    const saved = [];
    const captureCanvas = vi.fn(async (_pageEl, scale) => ({
      toDataURL: () => (scale > 1.5 ? 'x'.repeat(TOY_SHARE_PIC_MAX_BASE64_CHARS + 10) : 'data:image/jpeg;base64,fits')
    }));

    const result = await exportToToyAlbum(container, {
      saveFn: async (dataUrl) => {
        saved.push(dataUrl);
      },
      captureCanvas
    });

    expect(result).toEqual({ savedCount: 2, totalPages: 2 });
    expect(saved).toEqual(['data:image/jpeg;base64,fits', 'data:image/jpeg;base64,fits']);
    expect(captureCanvas).toHaveBeenCalledWith(page1, 2);
    expect(captureCanvas).toHaveBeenCalledWith(page1, 1.5);
  });

  it('switches UI to album save, applies safeArea, and opens QR dialog inside Bilibili App', async () => {
    const offContainer = vi.fn();
    const offPageClose = vi.fn();
    window.toy = {
      isSupport: vi.fn(async (ability) =>
        ['saveImageToAlbum', 'sharePicture', 'share', 'getQrCode', 'getContainerState', 'onContainerChange', 'onPageClose'].includes(ability)
      ),
      getContainerState: vi.fn(async () => ({
        deviceType: 'phone',
        viewport: { width: 390, height: 844 },
        safeArea: { top: 47, right: 0, bottom: 34, left: 0 },
        orientation: 'portrait',
        immersive: true,
        changedFields: []
      })),
      onContainerChange: vi.fn((cb) => {
        cb({
          deviceType: 'phone',
          viewport: { width: 390, height: 844 },
          safeArea: { top: 47, right: 0, bottom: 34, left: 0 },
          orientation: 'portrait',
          immersive: true,
          changedFields: ['safeArea']
        });
        return offContainer;
      }),
      onPageClose: vi.fn(() => offPageClose),
      getQrCode: vi.fn(async () => ({
        base64: 'data:image/png;base64,QRDATA',
        url: 'https://www.bilibili.com/toy/resumify/index.html'
      })),
      saveImageToAlbum: vi.fn(async () => ({ localPath: '/photos/qr.png' })),
      share: vi.fn(async () => {})
    };

    const { unmount } = render(
      <ResumeProvider>
        <App />
      </ResumeProvider>
    );

    await waitFor(() => {
      expect(screen.getAllByText('保存图片').length).toBeGreaterThanOrEqual(1);
    });

    expect(document.documentElement.dataset.toyApp).toBe('true');
    expect(document.documentElement.style.getPropertyValue('--toy-safe-top')).toBe('47px');
    expect(document.documentElement.style.getPropertyValue('--toy-safe-bottom')).toBe('34px');
    expect(document.getElementById('btn-vector-print')).toBeNull();

    const qrBtn = document.getElementById('btn-toy-qr');
    expect(qrBtn).not.toBeNull();
    fireEvent.click(qrBtn);

    await waitFor(() => {
      expect(screen.getByText('https://www.bilibili.com/toy/resumify/index.html')).toBeDefined();
    });
    expect(screen.getByAltText('Resumify 当前页面二维码').getAttribute('src')).toBe('data:image/png;base64,QRDATA');

    unmount();
    expect(offContainer).toHaveBeenCalledTimes(1);
    expect(offPageClose).toHaveBeenCalledTimes(1);
  });
});
