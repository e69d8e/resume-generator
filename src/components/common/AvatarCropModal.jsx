import React, { useState, useRef, useEffect, useCallback, useId } from 'react';
import { Minimize2, Maximize2, RotateCcw } from 'lucide-react';
import { useResumeData, useResumeUI } from '../../context/ResumeContext.jsx';
import { AVATAR_SHAPES } from '../../constants/defaultState.js';

function isPointerOutsideDialog(event, dialog) {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

export default function AvatarCropModal() {
  const { state, updatePersonal } = useResumeData();
  const { cropModal, closeCropModal, showToast } = useResumeUI();
  const [selectedShape, setSelectedShape] = useState('circle');
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });

  const dialogRef = useRef(null);
  const viewportRef = useRef(null);
  const imageRef = useRef(null);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const startPosRef = useRef({ x: 0, y: 0 });
  const titleId = useId();

  // Determine viewport dimensions based on shape
  const isRect = selectedShape === 'rect';
  const viewportWidth = isRect ? 210 : 240;
  const viewportHeight = isRect ? 280 : 240;

  // 原生 <dialog> 开关同步：由浏览器原生提供顶层渲染、焦点圈定、Esc 关闭与焦点还原
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (cropModal.isOpen) {
      if (!dialog.open && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [cropModal.isOpen]);

  // 同步原生关闭事件并重置 returnValue；对不支持 closedby="any" 的浏览器（Safari 等）提供坐标级轻触外部关闭兜底
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      closeCropModal();
    };
    dialog.addEventListener('close', handleClose);

    const supportsClosedBy =
      typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;
    let pressedOutside = false;

    // 要求按下与抬起均在弹窗外部，避免裁切拖拽滑出边界时误关闭弹窗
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
  }, [closeCropModal]);

  // 打开（或换图）时在 render 阶段同步重置：被动 useEffect 可能晚于 <img> 的 load
  // 事件执行，那样会把 onLoad 写入的原图尺寸/居中结果又改回 0，导致图片不按 cover
  // 适配、且“确认”被“图片尚未加载完成”拦下。由此改为渲染期同步重置 + 换 key 重挂载。
  const [openedFor, setOpenedFor] = useState(null);
  const [imageKey, setImageKey] = useState(0);
  const openKey = cropModal.isOpen ? cropModal.imageUrl : null;
  if (openKey !== openedFor) {
    setOpenedFor(openKey);
    setImageKey((key) => key + 1);
    setZoom(1);
    setPos({ x: 0, y: 0 });
    setNaturalSize({ width: 0, height: 0 });
    if (openKey) setSelectedShape(state.personal?.avatarShape || 'circle');
  }

  // Compute base fit scale and initial centering
  const resetToCenter = useCallback((nw, nh, vw = viewportWidth, vh = viewportHeight, customZoom = 1) => {
    if (!nw || !nh) return;
    // Cover the viewport by default so there are no empty borders
    const baseScale = Math.max(vw / nw, vh / nh);
    const scaledW = nw * baseScale * customZoom;
    const scaledH = nh * baseScale * customZoom;
    setPos({
      x: (vw - scaledW) / 2,
      y: (vh - scaledH) / 2
    });
  }, [viewportWidth, viewportHeight]);

  // When image loads or shape changes, re-center
  const handleImageLoad = (e) => {
    const nw = e.target.naturalWidth || e.target.width;
    const nh = e.target.naturalHeight || e.target.height;
    setNaturalSize({ width: nw, height: nh });
    setZoom(1);
    resetToCenter(nw, nh, viewportWidth, viewportHeight, 1);
  };

  // Re-center when shape changes
  const handleShapeChange = (shape) => {
    setSelectedShape(shape);
    const newVw = shape === 'rect' ? 210 : 240;
    const newVh = shape === 'rect' ? 280 : 240;
    if (naturalSize.width > 0) {
      resetToCenter(naturalSize.width, naturalSize.height, newVw, newVh, zoom);
    }
  };

  // Pointer drag handling
  const onPointerDown = useCallback((e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    startPosRef.current = { ...pos };
  }, [pos]);

  const onPointerMove = useCallback((e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPos({
      x: startPosRef.current.x + dx,
      y: startPosRef.current.y + dy
    });
  }, [isDragging]);

  const onPointerUp = useCallback((e) => {
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
  }, []);

  // Mouse wheel zoom: React 合成 onWheel 是 passive 的，preventDefault 无效，
  // 必须用原生非 passive 监听才能阻止模态框背后的页面跟着滚动
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!cropModal.isOpen || !viewport) return;

    const handleWheel = (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      const nextZoom = Math.min(3.5, Math.max(0.3, Math.round((zoom + delta) * 100) / 100));
      setZoom(nextZoom);
      // Zoom toward center
      if (naturalSize.width > 0) {
        const baseScale = Math.max(viewportWidth / naturalSize.width, viewportHeight / naturalSize.height);
        const oldW = naturalSize.width * baseScale * zoom;
        const oldH = naturalSize.height * baseScale * zoom;
        const newW = naturalSize.width * baseScale * nextZoom;
        const newH = naturalSize.height * baseScale * nextZoom;
        setPos(p => ({
          x: p.x + (oldW - newW) / 2,
          y: p.y + (oldH - newH) / 2
        }));
      }
    };

    viewport.addEventListener('wheel', handleWheel, { passive: false });
    return () => viewport.removeEventListener('wheel', handleWheel);
  }, [cropModal.isOpen, zoom, naturalSize, viewportWidth, viewportHeight]);

  const handleSliderZoomChange = (newZoom) => {
    if (naturalSize.width > 0) {
      const baseScale = Math.max(viewportWidth / naturalSize.width, viewportHeight / naturalSize.height);
      const oldW = naturalSize.width * baseScale * zoom;
      const oldH = naturalSize.height * baseScale * zoom;
      const newW = naturalSize.width * baseScale * newZoom;
      const newH = naturalSize.height * baseScale * newZoom;
      setPos(p => ({
        x: p.x + (oldW - newW) / 2,
        y: p.y + (oldH - newH) / 2
      }));
    }
    setZoom(newZoom);
  };

  // Confirm crop and export high-res canvas
  const handleConfirm = useCallback(() => {
    // 兜底：即使原图尺寸 state 因竞态没写进来，也从 <img> 直接读一次
    const naturalWidth = naturalSize.width || imageRef.current?.naturalWidth || 0;
    const naturalHeight = naturalSize.height || imageRef.current?.naturalHeight || 0;
    if (!naturalWidth || !naturalHeight) {
      showToast('图片尚未加载完成，请稍候再试', 'error');
      return;
    }

    const canvas = document.createElement('canvas');
    const outWidth = isRect ? 360 : 400;
    const outHeight = isRect ? 480 : 400;
    canvas.width = outWidth;
    canvas.height = outHeight;
    const ctx = canvas.getContext('2d');

    const scaleX = outWidth / viewportWidth;
    const scaleY = outHeight / viewportHeight;

    const baseScale = Math.max(viewportWidth / naturalWidth, viewportHeight / naturalHeight);
    const totalScale = baseScale * zoom;

    const renderW = naturalWidth * totalScale;
    const renderH = naturalHeight * totalScale;

    ctx.save();
    if (selectedShape === 'circle') {
      ctx.beginPath();
      ctx.arc(outWidth / 2, outHeight / 2, outWidth / 2, 0, Math.PI * 2);
      ctx.clip();
    }

    const drawX = pos.x * scaleX;
    const drawY = pos.y * scaleY;
    const drawW = renderW * scaleX;
    const drawH = renderH * scaleY;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      // JPEG 无 alpha 通道，缩小时图片未覆盖视口会露出黑底，先铺白
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, outWidth, outHeight);
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      ctx.restore();

      try {
        const croppedDataUrl = canvas.toDataURL('image/jpeg', 0.92);
        updatePersonal('avatar', croppedDataUrl);
        updatePersonal('avatarShape', selectedShape);
        closeCropModal();
        showToast('头像裁切完成！');
      } catch (err) {
        console.error('Avatar crop failed:', err);
        showToast('头像处理失败，请更换图片后重试', 'error');
      }
    };
    img.onerror = () => {
      showToast('图片加载失败，无法完成裁切', 'error');
    };
    img.src = cropModal.imageUrl;
  }, [naturalSize, isRect, viewportWidth, viewportHeight, zoom, pos, selectedShape, cropModal.imageUrl, updatePersonal, closeCropModal, showToast]);

  const baseScale = naturalSize.width ? Math.max(viewportWidth / naturalSize.width, viewportHeight / naturalSize.height) : 1;
  const currentRenderW = naturalSize.width * baseScale * zoom;
  const currentRenderH = naturalSize.height * baseScale * zoom;

  return (
    <dialog
      ref={dialogRef}
      className="crop-dialog"
      closedby="any"
      aria-labelledby={titleId}
      style={{ width: isRect ? 380 : 360 }}
    >
      {cropModal.isOpen && (
        <>
          <h1 id={titleId} className="crop-title">裁切与适配头像</h1>

          {/* Shape Switcher */}
          <div className="crop-shape-selector" role="group" aria-label="头像形状">
            {AVATAR_SHAPES.map(s => (
              <button
                key={s.id}
                type="button"
                className={`crop-shape-btn ${selectedShape === s.id ? 'active' : ''}`}
                aria-pressed={selectedShape === s.id}
                onClick={() => handleShapeChange(s.id)}
              >
                {s.name}
              </button>
            ))}
          </div>

          {/* Viewport */}
          <div
            ref={viewportRef}
            className={`crop-viewport shape-${selectedShape}`}
            style={{
              width: viewportWidth,
              height: viewportHeight,
              borderRadius: selectedShape === 'circle' ? '50%' : selectedShape === 'square' ? '12px' : '8px'
            }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
          >
            <img
              key={imageKey}
              ref={imageRef}
              src={cropModal.imageUrl}
              alt="头像预览"
              className="crop-image"
              draggable={false}
              onLoad={handleImageLoad}
              style={{
                width: currentRenderW > 0 ? `${currentRenderW}px` : 'auto',
                height: currentRenderH > 0 ? `${currentRenderH}px` : 'auto',
                transform: `translate(${pos.x}px, ${pos.y}px)`,
                cursor: isDragging ? 'grabbing' : 'grab'
              }}
            />
            <div
              className="crop-mask-ring"
              style={{
                borderRadius: selectedShape === 'circle' ? '50%' : selectedShape === 'square' ? '12px' : '8px'
              }}
            />
          </div>

          <div className="crop-hint">拖动图片调整位置，使用下方滑块缩放</div>

          {/* Zoom Controls */}
          <div className="crop-zoom-row">
            <Minimize2 size={16} aria-hidden="true" />
            <input
              type="range"
              id="crop-zoom"
              min="0.3"
              max="3.5"
              step="0.01"
              value={zoom}
              aria-label="缩放比例"
              onChange={(e) => handleSliderZoomChange(parseFloat(e.target.value))}
            />
            <Maximize2 size={16} aria-hidden="true" />
            <button
              type="button"
              className="crop-reset-btn"
              title="重置居中"
              aria-label="重置居中"
              onClick={() => {
                setZoom(1);
                if (naturalSize.width > 0) {
                  resetToCenter(naturalSize.width, naturalSize.height, viewportWidth, viewportHeight, 1);
                }
              }}
            >
              <RotateCcw size={14} aria-hidden="true" />
            </button>
          </div>

          {/* Actions */}
          <div className="crop-actions">
            <form method="dialog" className="crop-cancel-form">
              <button type="submit" className="btn btn-secondary" value="cancel">取消</button>
            </form>
            <button type="button" className="btn btn-primary" autoFocus onClick={handleConfirm}>
              确认使用此头像
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
