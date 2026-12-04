import React from 'react';

export default function Pagination({
    pagination,
    itemCount = 0,
    itemLabel = 'registro(s)',
    onPageChange,
    loading = false,
    className = 'mt-8'
}) {
    if (!pagination) return null;

    const currentPage = Number(pagination.current_page) || 1;
    const lastPage = Number(pagination.last_page) || 1;
    const total = Number(pagination.total) || itemCount || 0;

    if (total <= 0) return null;

    return (
        <div className={`${className} flex flex-col sm:flex-row items-center justify-between gap-4`}>
            <div className="text-xs font-semibold text-slate-600">
                Mostrando {itemCount} de {total} {itemLabel}
                {lastPage > 1 && ` (Página ${currentPage} de ${lastPage})`}
            </div>

            {lastPage > 1 && (
                <div className="flex items-center gap-1.5 flex-wrap justify-center">
                    <button
                        type="button"
                        onClick={() => onPageChange(currentPage - 1)}
                        disabled={currentPage <= 1 || loading}
                        className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                            currentPage <= 1 || loading
                                ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                                : 'bg-white text-slate-700 hover:bg-blue-50 border border-slate-200 cursor-pointer'
                        }`}
                    >
                        ◀ Anterior
                    </button>

                    {Array.from({ length: Math.min(5, lastPage) }, (_, i) => {
                        let pageNum;
                        if (lastPage <= 5) {
                            pageNum = i + 1;
                        } else if (currentPage <= 3) {
                            pageNum = i + 1;
                        } else if (currentPage >= lastPage - 2) {
                            pageNum = lastPage - 4 + i;
                        } else {
                            pageNum = currentPage - 2 + i;
                        }

                        return (
                            <button
                                key={pageNum}
                                type="button"
                                onClick={() => onPageChange(pageNum)}
                                disabled={loading}
                                className={`w-8 h-8 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                    currentPage === pageNum
                                        ? 'bg-blue-900 text-white shadow-sm'
                                        : 'bg-white text-slate-700 hover:bg-blue-50 border border-slate-200'
                                }`}
                            >
                                {pageNum}
                            </button>
                        );
                    })}

                    <button
                        type="button"
                        onClick={() => onPageChange(currentPage + 1)}
                        disabled={currentPage >= lastPage || loading}
                        className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                            currentPage >= lastPage || loading
                                ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                                : 'bg-white text-slate-700 hover:bg-blue-50 border border-slate-200 cursor-pointer'
                        }`}
                    >
                        Siguiente ▶
                    </button>
                </div>
            )}
        </div>
    );
}
