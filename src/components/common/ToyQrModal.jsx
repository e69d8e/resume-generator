import React, { useEffect, useId, useRef, useState, useCallback } from 'react';
import { Copy, Download, Share2, X, RefreshCw } from 'lucide-react';
import { useResumeUI } from '../../context/ResumeContext.jsx';
import {
  requestToyQrCode,
  saveImageToToyAlbum,
  shareToyPage
} from '../../utils/toySdk.js';

function isPointerOutsideDialog(event, dialog) {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

export default function ToyQrModal() {
  const { qrModalOpen, closeQrModal, toyCapabilities, showToast } = useResumeUI();
  const dialogRef = useRef(null);
  const titleId = useId();
  const [qrData, setQrData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [savingQr, setSavingQr] = useState(false);

  const loadQrCode = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const result = await requestToyQrCode({ size: 320 });
      setQrData(result);
    } catch (err) {
      console.error('Failed to generate Toy QR code:', err);
      setErrorMsg('二维码生成失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  }, []);

  // 原生 <dialog> 顶层打开/关闭同步（避免手写焦点陷阱与 Esc 监听）
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (qrModalOpen) {
      if (!dialog.open && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
      if (!qrData && !loading) {
        loadQrCode();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [qrModalOpen, qrData, loading, loadQrCode]);

  // 同步原生关闭事件（含 Esc、表单提交、light-dismiss），并清空 returnValue 防脏值残留
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      closeQrModal();
    };
    dialog.addEventListener('close', handleClose);

    // 针对尚未支持 closedby="any" 的浏览器（如 Safari / 旧 WebView）提供坐标级轻触外部关闭兜底
    const supportsClosedBy =
      typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;
    let pressedOutside = false;

    const handlePointerDown = (event) => {
      pressedOutside = isPointerOutsideDialog(event, dialog);
    };
    const handlePointerUp = (event) => {
      if (pressedOutside && isPointerOutsideDialog(event, dialog)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    if (!supportsClosedBy) {
      dialog.addEventListener('pointerdown', handlePointerDown);
      dialog.addEventListener('pointerup', handlePointerUp);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (!supportsClosedBy) {
        dialog.removeEventListener('pointerdown', handlePointerDown);
        dialog.removeEventListener('pointerup', handlePointerUp);
      }
    };
  }, [closeQrModal]);

  const handleCopyUrl = async () => {
    if (!qrData?.url) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(qrData.url);
        showToast('页面链接已复制');
        return;
      }
    } catch {}
    showToast('当前环境不支持自动复制，请长按链接手动复制', 'info');
  };

  const handleSaveQr = async () => {
    if (!qrData?.base64 || savingQr) return;
    setSavingQr(true);
    try {
      await saveImageToToyAlbum(qrData.base64, '需要相册权限以保存二维码图片');
      showToast('二维码已保存到相册');
    } catch (err) {
      console.error('Save QR to album failed:', err);
      showToast('保存二维码失败，请重试', 'error');
    } finally {
      setSavingQr(false);
    }
  };

  const handleShare = async () => {
    try {
      await shareToyPage('index.html');
    } catch (err) {
      console.error('Share Toy page failed:', err);
      showToast('拉起分享失败，请重试', 'error');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="toy-qr-dialog"
      closedby="any"
      aria-labelledby={titleId}
    >
      <div className="toy-qr-header">
        <h1 id={titleId} className="toy-qr-title">跨端打开 / 导出 PDF</h1>
        <form method="dialog">
          <button
            type="submit"
            className="toy-qr-close-btn"
            aria-label="关闭弹窗"
            value="close"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </form>
      </div>

      <p className="toy-qr-desc">
        {toyCapabilities.inToyApp
          ? '用电脑浏览器打开下方链接，可导出文字可复制的高清 PDF 或备份 JSON 数据；手机端可直接点击「保存图片」存到相册。'
          : '用手机 B站扫描下方二维码，即可在移动端随时预览或保存简历图片。'}
      </p>

      <div className="toy-qr-stage">
        {loading && <div className="toy-qr-placeholder">正在生成二维码...</div>}
        {!loading && errorMsg && (
          <div className="toy-qr-error">
            <span>{errorMsg}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={loadQrCode}>
              <RefreshCw size={14} aria-hidden="true" />
              <span>重新生成</span>
            </button>
          </div>
        )}
        {!loading && !errorMsg && qrData?.base64 && (
          <img
            src={qrData.base64}
            alt="Resumify 当前页面二维码"
            className="toy-qr-image"
            width="220"
            height="220"
          />
        )}
      </div>

      {qrData?.url && (
        <div className="toy-qr-url-row">
          <code className="toy-qr-url">{qrData.url}</code>
          <button
            type="button"
            className="btn btn-secondary btn-sm toy-qr-copy-btn"
            onClick={handleCopyUrl}
          >
            <Copy size={14} aria-hidden="true" />
            <span>复制</span>
          </button>
        </div>
      )}

      <div className="toy-qr-actions">
        {toyCapabilities.canSaveImageToAlbum && qrData?.base64 && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSaveQr}
            disabled={savingQr}
          >
            <Download size={16} aria-hidden="true" />
            <span>{savingQr ? '正在保存...' : '保存二维码'}</span>
          </button>
        )}
        {toyCapabilities.canShare && (
          <button type="button" className="btn btn-secondary" onClick={handleShare}>
            <Share2 size={16} aria-hidden="true" />
            <span>分享页面</span>
          </button>
        )}
        <form method="dialog" className="toy-qr-dismiss-form">
          <button type="submit" className="btn btn-secondary" value="cancel" autoFocus>
            关闭
          </button>
        </form>
      </div>
    </dialog>
  );
}
