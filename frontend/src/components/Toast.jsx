import React from 'react';
import { CheckCircleIcon, AlertIcon, InfoIcon, CloseIcon } from './Icons';
import './Toast.css';

const Toast = ({ message, type = 'success', onClose }) => {
  if (!message) return null;

  return (
    <div className={`enterprise-toast ${type}`} onClick={onClose} role="alert">
      <div className="toast-icon-wrapper">
        {type === 'success' && <CheckCircleIcon width="16" height="16" className="toast-svg green" />}
        {type === 'error' && <AlertIcon width="16" height="16" className="toast-svg red" />}
        {type === 'info' && <InfoIcon width="16" height="16" className="toast-svg blue" />}
      </div>
      <span className="toast-text-msg">{message}</span>
      <button type="button" className="toast-dismiss-btn" onClick={onClose} aria-label="Dismiss">
        <CloseIcon width="13" height="13" />
      </button>
    </div>
  );
};

export default Toast;
