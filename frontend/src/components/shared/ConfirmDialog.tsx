import type { ReactNode } from 'react';

interface ConfirmDialogProps {
  title?: string;
  message: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
  confirmText?: string;
  cancelText?: string;
  isLoading?: boolean;
}

export default function ConfirmDialog({
  title = 'Confirm',
  message,
  onConfirm,
  onCancel,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  isLoading = false,
}: ConfirmDialogProps) {
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        {title && <h2 className="modal-title">{title}</h2>}
        <div className="modal-message">{message}</div>
        <div className="modal-actions">
          <button onClick={onConfirm} className="btn btn-danger" disabled={isLoading}>
            {isLoading ? 'Processing...' : confirmText}
          </button>
          <button onClick={onCancel} className="btn btn-secondary" disabled={isLoading}>
            {cancelText}
          </button>
        </div>
      </div>
    </div>
  );
}
