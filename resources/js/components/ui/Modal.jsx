import React from 'react';
import { createPortal } from 'react-dom';

/**
 * Modal institucional unificado (estilo Salida de Oficina / Proveedores)
 */
export default function Modal({
    isOpen,
    onClose,
    title,
    subtitle = '',
    maxWidth = 'max-w-lg',
    disabled = false,
    zIndex = 99999999,
    children
}) {
    if (!isOpen || typeof document === 'undefined') return null;

    return createPortal(
        <div
            className="fixed inset-0 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-md animate-modal-backdrop"
            style={{
                position: 'fixed',
                inset: 0,
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                width: '100%',
                height: '100%',
                zIndex,
                backgroundColor: 'rgba(15, 23, 42, 0.65)',
                backdropFilter: 'blur(8px)',
                WebkitBackdropFilter: 'blur(8px)',
                overflowY: 'auto',
                margin: 0
            }}
            onClick={(e) => {
                if (e.target === e.currentTarget && !disabled) {
                    onClose();
                }
            }}
        >
            <div
                className={`modal-content animate-modal-expand bg-white rounded-3xl shadow-2xl border border-slate-200 w-full ${maxWidth} my-auto`}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Cabecera con degradado corporativo */}
                <div
                    className="relative px-6 py-5 text-white rounded-t-3xl flex items-center justify-between shadow-md"
                    style={{
                        background: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)'
                    }}
                >
                    <div>
                        <h3 className="text-lg sm:text-xl font-black tracking-tight uppercase">
                            {title}
                        </h3>
                        {subtitle && (
                            <p className="text-xs text-blue-100 mt-0.5 font-medium">
                                {subtitle}
                            </p>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={disabled}
                        className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white font-bold grid place-items-center text-sm transition-all cursor-pointer flex-shrink-0"
                        title="Cerrar modal"
                    >
                        ✕
                    </button>
                </div>

                {children}
            </div>
        </div>,
        document.body
    );
}
