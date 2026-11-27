import React, { useEffect } from 'react';
import {
  BiInfoCircle,
  BiCheckCircle,
  BiErrorCircle,
  BiError,
  BiQuestionMark
} from 'react-icons/bi';
import '../css/AlertModal.css';

interface AlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  message: string | React.ReactNode;
  type?: "info" | "success" | "warning" | "error" | "question";
  showIcon?: boolean;
  confirmText?: string;
  showCancelButton?: boolean;
  cancelText?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
  autoClose?: boolean;
  autoCloseDelay?: number;
  overlayClose?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
  closeOnConfirm?: boolean;
  customIcon?: React.ReactNode;
  headerClassName?: string;
  bodyClassName?: string;
  footerClassName?: string;
}

const AlertModal: React.FC<AlertModalProps> = ({
  isOpen,
  onClose,
  title,
  message,
  type = "info",
  showIcon = true,
  confirmText = "OK",
  showCancelButton = false,
  cancelText = "Annuler",
  onConfirm,
  onCancel,
  autoClose = false,
  autoCloseDelay = 3000,
  overlayClose = true,
  size = "md",
  closeOnConfirm = true,
  customIcon,
  headerClassName = "",
  bodyClassName = "",
  footerClassName = ""
}) => {

  // Fermeture automatique
  useEffect(() => {
    if (autoClose && isOpen) {
      const timer = setTimeout(() => {
        onClose();
      }, autoCloseDelay);
      return () => clearTimeout(timer);
    }
  }, [isOpen, autoClose, autoCloseDelay, onClose]);

  // Empêcher le scroll quand la modale est ouverte
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  // Fermeture en cliquant sur l'overlay
  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (overlayClose && e.target === e.currentTarget) {
      onClose();
    }
  };

  // Gérer la confirmation
  const handleConfirm = () => {
    if (onConfirm) {
      onConfirm();
    }
    if (closeOnConfirm) {
      onClose();
    }
  };

  // Gérer l'annulation
  const handleCancel = () => {
    if (onCancel) {
      onCancel();
    }
    onClose();
  };

  // Déterminer l'icône selon le type
  const getIcon = () => {
    if (customIcon) return customIcon;

    switch (type) {
      case 'success':
        return <BiCheckCircle className="alert-modal-icon-svg" />;
      case 'warning':
        return <BiError className="alert-modal-icon-svg" />;
      case 'error':
        return <BiErrorCircle className="alert-modal-icon-svg" />;
      case 'question':
        return <BiQuestionMark className="alert-modal-icon-svg" />;
      case 'info':
      default:
        return <BiInfoCircle className="alert-modal-icon-svg" />;
    }
  };

  // Déterminer la couleur selon le type
  const getTypeColor = () => {
    switch (type) {
      case 'success':
        return '#28a745';
      case 'info':
      default:
        return '#009bb4';
    }
  };

  // Titre par défaut selon le type
  const getDefaultTitle = () => {
    switch (type) {
      case 'success':
        return 'Succès';
      case 'warning':
        return 'Attention';
      case 'error':
        return 'Erreur';
      case 'question':
        return 'Confirmation';
      case 'info':
      default:
        return 'Information';
    }
  };

  // Déterminer la taille de la modale
  const getSizeClass = () => {
    switch (size) {
      case 'sm': return '300px';
      case 'lg': return '800px';
      case 'xl': return '1140px';
      case 'md':
      default: return '500px';
    }
  };

  if (!isOpen) return null;

  const modalTitle = title || getDefaultTitle();

  return (
    <div
      className="alert-modal-overlay"
      onClick={handleOverlayClick}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1050,
        animation: 'fadeIn 0.3s ease'
      }}
    >
      <div
        className="alert-modal-dialog"
        style={{
          maxWidth: getSizeClass(),
          margin: '1.75rem auto',
          width: '100%',
          animation: 'slideIn 0.3s ease'
        }}
      >
        <div
          className="alert-modal-content"
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            width: '100%',
            backgroundColor: '#ffffff',
            backgroundClip: 'padding-box',
            border: '1px solid rgba(0,0,0,.2)',
            borderRadius: '0.5rem',
            outline: 0,
            boxShadow: '0 0.5rem 1rem rgba(0, 0, 0, 0.15)'
          }}
        >
          {/* En-tête */}
          <div
            className={`alert-modal-header ${headerClassName}`}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '1rem 1.5rem',
              borderBottom: '1px solid #dee2e6',
              borderTopLeftRadius: 'calc(0.5rem - 1px)',
              borderTopRightRadius: 'calc(0.5rem - 1px)',
              backgroundColor: getTypeColor()
            }}
          >
            <h5
              className="alert-modal-title"
              style={{
                marginBottom: 0,
                lineHeight: 1.5,
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                color: '#fff'
              }}
            >
              {showIcon && getIcon()}
              {modalTitle}
            </h5>
            <button  type="button"
                      className="btn-close btn-close-white"
                      onClick={onClose}
                      ></button>
          </div>

          {/* Corps */}
          <div
            className={`alert-modal-body ${bodyClassName}`}
            style={{
              position: 'relative',
              flex: '1 1 auto',
              padding: '1.5rem',
              fontSize: '1rem',
              lineHeight: 1.5,
              color: '#212529'
            }}
          >
            {typeof message === 'string' ? (
              <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{message}</p>
            ) : (
              message
            )}
          </div>

          {/* Pied de page */}
          <div
            className={`alert-modal-footer ${footerClassName}`}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              padding: '1rem 1.5rem',
              borderTop: '1px solid #dee2e6',
              gap: '0.5rem',
              borderBottomLeftRadius: 'calc(0.5rem - 1px)',
              borderBottomRightRadius: 'calc(0.5rem - 1px)',
              backgroundColor: '#f8f9fa'
            }}
          >
            {showCancelButton && (
              <button
                type="button"
                onClick={handleCancel}
                className="alert-modal-btn-cancel"
                style={{
                  display: 'inline-block',
                  fontWeight: 500,
                  lineHeight: 1.5,
                  color: '#6c757d',
                  textAlign: 'center',
                  textDecoration: 'none',
                  verticalAlign: 'middle',
                  cursor: 'pointer',
                  userSelect: 'none',
                  backgroundColor: 'transparent',
                  border: '1px solid #6c757d',
                  padding: '0.5rem 1rem',
                  fontSize: '0.9rem',
                  borderRadius: '0.375rem',
                  transition: 'all 0.2s',
                  minWidth: '80px'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#6c757d';
                  e.currentTarget.style.color = '#fff';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                  e.currentTarget.style.color = '#6c757d';
                }}
              >
                {cancelText}
              </button>
            )}
            <button
              type="button"
              onClick={handleConfirm}
              className="alert-modal-btn-confirm"
              style={{
                display: 'inline-block',
                fontWeight: 500,
                lineHeight: 1.5,
                color: '#fff',
                textAlign: 'center',
                textDecoration: 'none',
                verticalAlign: 'middle',
                cursor: 'pointer',
                userSelect: 'none',
                backgroundColor: getTypeColor(),
                border: '1px solid transparent',
                padding: '0.5rem 1rem',
                fontSize: '0.9rem',
                borderRadius: '0.375rem',
                transition: 'all 0.2s',
                minWidth: '80px'
              }}
              onMouseEnter={(e) => {
                const darkerColor = '#138496';
                e.currentTarget.style.backgroundColor = darkerColor;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = getTypeColor();
              }}
              autoFocus
            >
              {confirmText}
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes slideIn {
          from {
            transform: translateY(-50px);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }

        .alert-modal-icon-svg {
          width: 1.2em;
          height: 1.2em;
          fill: currentColor;
        }

        @media (max-width: 576px) {
          .alert-modal-dialog {
            margin: 0.5rem;
            max-width: calc(100% - 1rem) !important;
          }
        }
      `}</style>
    </div>
  );
};

export default AlertModal;