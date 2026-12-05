import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface Props {
  isOpen: boolean;
  title: string;
  description: string;
  details?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'primary';
  isProcessing?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmActionModal: React.FC<Props> = ({
  isOpen,
  title,
  description,
  details,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  variant = 'warning',
  isProcessing = false,
  onConfirm,
  onCancel,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (e: Event) => {
      if (isProcessing) {
        e.preventDefault();
        return;
      }
      onCancel();
    };

    const handleClose = () => {
      dialog.returnValue = '';
      if (isOpen && !isProcessing) {
        onCancel();
      }
    };

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    const supportsClosedBy = typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;
    const handlePointerDown = (e: PointerEvent) => {
      pressedOutsideRef.current = isOutside(e);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (!isProcessing && pressedOutsideRef.current && isOutside(e)) {
        dialog.close();
      }
      pressedOutsideRef.current = false;
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);
    if (!supportsClosedBy) {
      dialog.addEventListener('pointerdown', handlePointerDown);
      dialog.addEventListener('pointerup', handlePointerUp);
    }

    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
      if (!supportsClosedBy) {
        dialog.removeEventListener('pointerdown', handlePointerDown);
        dialog.removeEventListener('pointerup', handlePointerUp);
      }
    };
  }, [isOpen, isProcessing, onCancel]);

  const confirmBtnClasses =
    variant === 'danger'
      ? 'bg-red-600 hover:bg-red-500 text-white'
      : 'bg-amber-500 hover:bg-amber-400 text-neutral-950';

  const iconClasses =
    variant === 'danger'
      ? 'bg-red-500/15 text-red-400 border-red-500/30'
      : 'bg-amber-500/15 text-amber-400 border-amber-500/30';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: isProcessing ? 'none' : 'any' } as Record<string, string>)}
      className="m-auto w-[calc(100%-2rem)] max-w-md bg-neutral-900 border border-neutral-700 rounded-2xl shadow-2xl overflow-hidden p-0 text-neutral-100"
    >
      <div className="flex items-start justify-between gap-3 p-5 border-b border-neutral-800">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${iconClasses}`}>
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h1 id={titleId} className="text-sm font-bold text-neutral-100">
            {title}
          </h1>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={isProcessing}
          aria-label="Đóng hộp thoại"
          className="text-neutral-400 hover:text-neutral-200 p-1 rounded-lg transition-colors disabled:opacity-50"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 space-y-3">
        <p className="text-xs text-neutral-300 leading-relaxed">{description}</p>
        {details && details.length > 0 && (
          <ul className="bg-neutral-950 border border-neutral-800 rounded-xl p-3 space-y-1 text-xs text-neutral-300 font-mono">
            {details.map((item, i) => (
              <li key={i} className="truncate">
                • {item}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-end gap-2.5 px-5 py-4 bg-neutral-950/60 border-t border-neutral-800">
        <button
          type="button"
          autoFocus={variant === 'danger'}
          onClick={onCancel}
          disabled={isProcessing}
          className="px-4 py-2 rounded-xl text-xs font-semibold text-neutral-300 bg-neutral-800 hover:bg-neutral-700 transition-colors disabled:opacity-50"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isProcessing}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors disabled:opacity-50 ${confirmBtnClasses}`}
        >
          {isProcessing ? 'Đang xử lý...' : confirmLabel}
        </button>
      </div>
    </dialog>
  );
};
