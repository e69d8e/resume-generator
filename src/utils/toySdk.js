// Bilibili Toy JS SDK 封装层：
// - 非 Toy 环境（本地开发 / Netlify / 测试）安全降级为无操作
// - 严格遵循 docs/toy-js-sdk-abilities.md 能力探测与体积上限约定

export const TOY_ALBUM_MAX_BASE64_CHARS = 5 * 1024 * 1024; // 5MB 字符串长度硬上限（含 data:image/... 前缀）
export const TOY_SHARE_PIC_MAX_BASE64_CHARS = 2 * 1024 * 1024; // sharePicture 上限 2MB，同时是 saveImageToAlbum 体验建议线

export const DEFAULT_TOY_CAPABILITIES = Object.freeze({
  sdkAvailable: false,
  inToyApp: false,
  canSaveImageToAlbum: false,
  canSharePicture: false,
  canShare: false,
  canGetQrCode: false,
  canObserveContainer: false,
  canListenPageClose: false
});

export function getToySDK() {
  if (typeof window === 'undefined') return null;
  const sdk = window.toy;
  if (!sdk || typeof sdk.isSupport !== 'function') return null;
  return sdk;
}

export async function isToyAbilitySupported(ability) {
  const sdk = getToySDK();
  if (!sdk) return false;
  try {
    return Boolean(await sdk.isSupport(ability));
  } catch {
    return false;
  }
}

export async function detectToyCapabilities() {
  const sdk = getToySDK();
  if (!sdk) return { ...DEFAULT_TOY_CAPABILITIES };

  const [
    canSaveImageToAlbum,
    canSharePicture,
    canShare,
    canGetQrCode,
    canGetContainerState,
    canOnContainerChange,
    canListenPageClose
  ] = await Promise.all([
    isToyAbilitySupported('saveImageToAlbum'),
    isToyAbilitySupported('sharePicture'),
    isToyAbilitySupported('share'),
    isToyAbilitySupported('getQrCode'),
    isToyAbilitySupported('getContainerState'),
    isToyAbilitySupported('onContainerChange'),
    isToyAbilitySupported('onPageClose')
  ]);

  const canObserveContainer = canGetContainerState || canOnContainerChange;
  const inToyApp = canObserveContainer || canSaveImageToAlbum || canShare;

  return {
    sdkAvailable: true,
    inToyApp,
    canSaveImageToAlbum,
    canSharePicture,
    canShare,
    canGetQrCode,
    canObserveContainer,
    canListenPageClose
  };
}

// 将 SDK 返回的 CSS px safeArea 写入根 CSS 变量；
// 文档明确说明无需再除 devicePixelRatio，且右上角胶囊不计入 safeArea 需单独留白
export function applyToySafeAreaCSS(state, inToyApp = true) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (inToyApp) {
    root.dataset.toyApp = 'true';
  }
  const safeArea = state?.safeArea;
  if (!safeArea) return;

  const toPx = (value) => `${Math.max(0, Math.round(Number(value) || 0))}px`;
  root.style.setProperty('--toy-safe-top', toPx(safeArea.top));
  root.style.setProperty('--toy-safe-right', toPx(safeArea.right));
  root.style.setProperty('--toy-safe-bottom', toPx(safeArea.bottom));
  root.style.setProperty('--toy-safe-left', toPx(safeArea.left));
}

export function clearToySafeAreaCSS() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  delete root.dataset.toyApp;
  root.style.removeProperty('--toy-safe-top');
  root.style.removeProperty('--toy-safe-right');
  root.style.removeProperty('--toy-safe-bottom');
  root.style.removeProperty('--toy-safe-left');
}

export function subscribeToyContainer(onState) {
  const sdk = getToySDK();
  if (!sdk) return () => {};

  let cancelled = false;
  let off = null;

  (async () => {
    const [canChange, canGet] = await Promise.all([
      isToyAbilitySupported('onContainerChange'),
      isToyAbilitySupported('getContainerState')
    ]);
    if (cancelled) return;

    if (canChange && typeof sdk.onContainerChange === 'function') {
      try {
        const unsubscribe = sdk.onContainerChange((nextState) => {
          if (!cancelled && nextState) onState(nextState);
        });
        if (typeof unsubscribe === 'function') {
          if (cancelled) {
            unsubscribe();
            return;
          }
          off = unsubscribe;
        }
      } catch (err) {
        console.warn('[ToySDK] onContainerChange failed:', err);
      }
    }

    if (canGet && typeof sdk.getContainerState === 'function') {
      try {
        const initialState = await sdk.getContainerState();
        if (!cancelled && initialState) onState(initialState);
      } catch (err) {
        console.warn('[ToySDK] getContainerState failed:', err);
      }
    }
  })();

  return () => {
    cancelled = true;
    if (typeof off === 'function') {
      try {
        off();
      } catch {}
    }
  };
}

export function subscribeToyPageClose(handler) {
  const sdk = getToySDK();
  if (!sdk || typeof handler !== 'function') return () => {};

  let cancelled = false;
  let off = null;

  (async () => {
    const supported = await isToyAbilitySupported('onPageClose');
    if (cancelled || !supported || typeof sdk.onPageClose !== 'function') return;
    try {
      const unsubscribe = sdk.onPageClose(handler);
      if (typeof unsubscribe === 'function') {
        if (cancelled) {
          unsubscribe();
          return;
        }
        off = unsubscribe;
      }
    } catch (err) {
      console.warn('[ToySDK] onPageClose failed:', err);
    }
  })();

  return () => {
    cancelled = true;
    if (typeof off === 'function') {
      try {
        off();
      } catch {}
    }
  };
}

export async function saveImageToToyAlbum(base64Data, hintMsg = '需要相册权限以保存简历图片') {
  const sdk = getToySDK();
  if (!sdk || typeof sdk.saveImageToAlbum !== 'function') {
    throw new Error('当前环境不支持直接保存到相册');
  }
  if (typeof base64Data !== 'string' || !base64Data) {
    throw new Error('缺少图片数据');
  }
  if (base64Data.length > TOY_ALBUM_MAX_BASE64_CHARS) {
    const err = new Error('图片体积超过 5MB 上限，请尝试减少单页内容或更换更小头像');
    err.type = 'invalid_param';
    throw err;
  }
  return sdk.saveImageToAlbum({ base64Data, hintMsg });
}

export async function sharePictureViaToy(base64Data) {
  const sdk = getToySDK();
  if (!sdk || typeof sdk.sharePicture !== 'function') {
    throw new Error('当前环境不支持分享图片');
  }
  if (typeof base64Data !== 'string' || !base64Data) {
    throw new Error('缺少图片数据');
  }
  if (base64Data.length > TOY_SHARE_PIC_MAX_BASE64_CHARS) {
    const err = new Error('分享图片超过 2MB 上限');
    err.type = 'invalid_param';
    throw err;
  }
  return sdk.sharePicture({ base64Data });
}

export async function requestToyQrCode(options = {}) {
  const sdk = getToySDK();
  if (!sdk || typeof sdk.getQrCode !== 'function') {
    throw new Error('当前环境不支持生成 Toy 二维码');
  }
  const params = {};
  if (typeof options.path === 'string' && options.path.length > 0) {
    params.path = options.path;
  }
  if (Number.isInteger(options.size) && options.size >= 80 && options.size <= 1024) {
    params.size = options.size;
  } else {
    params.size = 320;
  }
  return sdk.getQrCode(params);
}

export async function shareToyPage(path = 'index.html') {
  const sdk = getToySDK();
  if (!sdk || typeof sdk.share !== 'function') {
    throw new Error('当前环境不支持拉起分享面板');
  }
  return sdk.share({ path });
}
