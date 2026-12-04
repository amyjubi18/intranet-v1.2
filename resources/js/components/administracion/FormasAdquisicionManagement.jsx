import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import Swal from 'sweetalert2';
import SearchableSelect from '../ui/SearchableSelect';
import Pagination from '../ui/Pagination';
import Modal from '../ui/Modal';

export default function FormasAdquisicionManagement() {
    const [formas, setFormas] = useState([]);
    const [allFormas, setAllFormas] = useState([]);
    const [pagination, setPagination] = useState({
        current_page: 1,
        last_page: 1,
        total: 0,
        per_page: 15
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [formaFilter, setFormaFilter] = useState('');
    const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
    const [sortDirection, setSortDirection] = useState('asc');
    const [permissions, setPermissions] = useState({
        can_create: true,
        can_edit: true,
        can_destroy: true
    });

    // Modal state (Create & Edit)
    const [modalOpen, setModalOpen] = useState(false);
    const [modalMode, setModalMode] = useState('create'); // 'create' | 'edit'
    const [selectedForma, setSelectedForma] = useState(null);
    const [formData, setFormData] = useState({ forma_adquisicion: '' });
    const [formErrors, setFormErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);

    // Bloquear scroll de fondo cuando el modal esté abierto
    useEffect(() => {
        if (modalOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [modalOpen]);

    // Cargar datos desde la API
    const fetchFormas = useCallback(async (page = 1) => {
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams({
                page: page,
                sort: 'forma_adquisicion',
                direction: sortDirection
            });
            if (search.trim()) params.append('search', search.trim());
            if (formaFilter) {
                params.append('forma_id', formaFilter);
                params.append('forma', formaFilter);
            }

            const res = await fetch(`/administracion/forma_adquisicion?${params.toString()}`, {
                headers: {
                    'Accept': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });

            if (!res.ok) {
                if (res.status === 401) {
                    window.location.href = '/login?timeout=1';
                    return;
                }
                throw new Error(`Error en el servidor (${res.status})`);
            }

            const json = await res.json();
            const resData = json.data?.forma_adquisicions || {};

            setFormas(resData.data || []);
            setPagination({
                current_page: resData.current_page || 1,
                last_page: resData.last_page || 1,
                total: resData.total || 0,
                per_page: resData.per_page || 15
            });

            if (json.data?.all_formas) {
                setAllFormas(json.data.all_formas);
            }

            if (json.data?.permissions) {
                setPermissions(json.data.permissions);
            }
        } catch (err) {
            console.error('Error fetching formas de adquisicion:', err);
            setError(err.message || 'No se pudieron cargar las formas de adquisición.');
        } finally {
            setLoading(false);
        }
    }, [search, formaFilter, sortDirection]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchFormas(1);
        }, 250);
        return () => clearTimeout(timer);
    }, [search, formaFilter, sortDirection, fetchFormas]);

    // Opciones para Select Filtrable
    const formaOptions = useMemo(() => {
        const source = allFormas.length > 0 ? allFormas : formas;
        return source.map(f => ({
            id: f.id,
            label: f.forma_adquisicion,
            badge: 'Forma'
        }));
    }, [allFormas, formas]);

    const clearFilters = () => {
        setSearch('');
        setFormaFilter('');
    };

    const activeFiltersCount = formaFilter ? 1 : 0;
    const hasActiveFilters = Boolean(search || activeFiltersCount > 0);

    // Abrir modal de creación
    const handleOpenCreate = () => {
        setModalMode('create');
        setSelectedForma(null);
        setFormData({ forma_adquisicion: '' });
        setFormErrors({});
        setModalOpen(true);
    };

    // Abrir modal de edición
    const handleOpenEdit = (forma) => {
        setModalMode('edit');
        setSelectedForma(forma);
        setFormData({ forma_adquisicion: forma.forma_adquisicion });
        setFormErrors({});
        setModalOpen(true);
    };

    // Cerrar modal
    const handleCloseModal = () => {
        if (submitting) return;
        setModalOpen(false);
        setSelectedForma(null);
        setFormData({ forma_adquisicion: '' });
        setFormErrors({});
    };

    // Enviar formulario (Crear o Editar)
    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormErrors({});
        setSubmitting(true);

        try {
            const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
            const url = modalMode === 'create'
                ? '/administracion/forma_adquisicion'
                : `/administracion/forma_adquisicion/${selectedForma.id}`;

            const method = modalMode === 'create' ? 'POST' : 'PUT';

            const res = await fetch(url, {
                method: method,
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': csrfToken || '',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: JSON.stringify(formData)
            });

            const json = await res.json().catch(() => ({}));

            if (!res.ok) {
                if (res.status === 422 && json.errors) {
                    setFormErrors(json.errors);
                    return;
                }
                throw new Error(json.message || `Error del servidor (${res.status})`);
            }

            Swal.fire({
                icon: 'success',
                title: modalMode === 'create' ? '¡Creada!' : '¡Actualizada!',
                text: modalMode === 'create'
                    ? 'La forma de adquisición fue registrada exitosamente.'
                    : 'La forma de adquisición fue actualizada correctamente.',
                timer: 1600,
                showConfirmButton: false,
                customClass: { popup: 'rounded-2xl' }
            });

            handleCloseModal();
            fetchFormas(modalMode === 'create' ? 1 : pagination.current_page);
        } catch (err) {
            console.error('Error saving forma de adquisicion:', err);
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: err.message || 'No se pudo guardar la forma de adquisición.',
                confirmButtonColor: '#14368b'
            });
        } finally {
            setSubmitting(false);
        }
    };

    // Eliminar registro
    const handleDelete = async (forma) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: `¿Deseas eliminar la forma de adquisición "${forma.forma_adquisicion}"? Esta acción no se puede deshacer.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar',
            customClass: { popup: 'rounded-2xl' }
        });

        if (!result.isConfirmed) return;

        try {
            const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
            const res = await fetch(`/administracion/forma_adquisicion/${forma.id}`, {
                method: 'DELETE',
                headers: {
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': csrfToken || '',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });

            if (!res.ok) {
                const json = await res.json().catch(() => ({}));
                throw new Error(json.message || `Error del servidor (${res.status})`);
            }

            Swal.fire({
                icon: 'success',
                title: 'Eliminada',
                text: 'La forma de adquisición fue eliminada correctamente.',
                timer: 1600,
                showConfirmButton: false,
                customClass: { popup: 'rounded-2xl' }
            });

            fetchFormas(pagination.current_page);
        } catch (err) {
            console.error('Error deleting forma de adquisicion:', err);
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: err.message || 'No se pudo eliminar la forma de adquisición.',
                confirmButtonColor: '#14368b'
            });
        }
    };

    return (
        <div className="w-full">
            {/* Filtros y controles (Diseño institucional idéntico a TipoConsumibles y Artículos) */}
            <div className="sticky top-0 z-30 px-6 mb-6">
                <div className="p-6 bg-white border border-white/20 backdrop-blur-md rounded-2xl shadow-sm">
                    <div className="flex flex-col gap-4">
                        {/* Fila Superior: Buscador Rápido + Botón Crear */}
                        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3.5 sm:gap-4 pb-4 border-b border-gray-100">
                            {/* Buscador de texto libre */}
                            <div className="relative flex-1 min-w-[260px] max-w-2xl">
                                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                    🔍
                                </span>
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Buscar forma de adquisición..."
                                    className="w-full pl-10 pr-10 py-2.5 bg-blue-100/70 border border-transparent rounded-xl text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all shadow-xs"
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => setSearch('')}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 font-bold text-xs"
                                        title="Limpiar búsqueda"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>

                            {/* Botón Crear */}
                            {permissions.can_create && (
                                <button
                                    type="button"
                                    onClick={handleOpenCreate}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold transition-all text-xs uppercase tracking-wider text-white shadow-md active:translate-y-0.5 cursor-pointer shrink-0"
                                    style={{
                                        background: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)',
                                        boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)'
                                    }}
                                >
                                    <span>➕</span>
                                    <span>Nueva Forma de Adquisición</span>
                                </button>
                            )}
                        </div>

                        {/* Fila de Control: Botón Filtros Avanzados + Limpiar + Ordenar */}
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
                                <button
                                    type="button"
                                    onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold transition-all text-xs uppercase tracking-wider text-white shadow-md active:translate-y-0.5 cursor-pointer"
                                    style={{
                                        background: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)',
                                        boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)'
                                    }}
                                >
                                    <span>⚡ Filtros Avanzados</span>
                                    {activeFiltersCount > 0 && (
                                        <span className="w-5 h-5 rounded-full bg-blue-500 text-white text-xs font-bold flex items-center justify-center shadow-xs">
                                            {activeFiltersCount}
                                        </span>
                                    )}
                                    <svg
                                        className={`w-3.5 h-3.5 transition-transform duration-300 transform ${showAdvancedFilters ? 'rotate-180' : 'rotate-0'}`}
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>

                                {activeFiltersCount > 0 && (
                                    <button
                                        type="button"
                                        onClick={clearFilters}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 transition-colors cursor-pointer"
                                    >
                                        <span>✕</span>
                                        <span>Limpiar Filtros ({activeFiltersCount})</span>
                                    </button>
                                )}
                            </div>

                            {/* Selector de ordenamiento */}
                            <div className="flex items-center gap-3 ml-auto flex-wrap">
                                <div className="flex items-center gap-1.5">
                                    <span className="text-xs text-gray-500 font-medium">Ordenar:</span>
                                    <button
                                        type="button"
                                        onClick={() => setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc')}
                                        className="px-2.5 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold transition-all cursor-pointer"
                                        title="Alternar orden A-Z / Z-A"
                                    >
                                        {sortDirection === 'asc' ? 'A ➜ Z' : 'Z ➜ A'}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Badges de filtros activos */}
                        {activeFiltersCount > 0 && (
                            <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
                                {formaFilter && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Forma: {formaOptions.find(o => String(o.id) === String(formaFilter))?.label || formaFilter}</span>
                                        <button type="button" onClick={() => setFormaFilter('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                            </div>
                        )}

                        {/* Cajón de Filtros Avanzados */}
                        {showAdvancedFilters && (
                            <div className="pt-3 border-t border-gray-100 animate-fadeIn">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {/* Select Filtrable: Forma de Adquisición */}
                                    <div className="w-full">
                                        <SearchableSelect
                                            options={formaOptions}
                                            value={formaFilter}
                                            onChange={setFormaFilter}
                                            placeholder="Todas las formas"
                                            allLabel="Todas las formas"
                                            icon="📋"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Listado de formas de adquisición */}
            <div className="px-6 mb-8">
                {loading && formas.length === 0 ? (
                    <div className="p-8 text-center bg-white border border-white/20 backdrop-blur-md rounded-2xl shadow-sm animate-pulse">
                        <div className="w-8 h-8 border-4 border-blue-900 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                        <p className="text-sm font-semibold text-slate-700">Cargando formas de adquisición...</p>
                    </div>
                ) : error ? (
                    <div className="p-8 text-center bg-white border border-red-200 rounded-2xl shadow-sm">
                        <p className="text-red-500 font-semibold mb-3">{error}</p>
                        <button
                            type="button"
                            onClick={() => fetchFormas(pagination.current_page)}
                            className="px-4 py-2 bg-blue-900 text-white rounded-xl text-xs font-bold hover:bg-blue-800"
                        >
                            Reintentar
                        </button>
                    </div>
                ) : formas.length === 0 ? (
                    <div className="p-8 text-center bg-white border border-white/20 backdrop-blur-md rounded-2xl shadow-sm">
                        <p className="text-slate-500 font-medium">No hay ninguna forma de adquisición registrada</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {formas.map((forma) => (
                            <div
                                key={forma.id}
                                className="bg-white border border-white/20 backdrop-blur-md justify-between rounded-2xl p-6 hover:scale-[1.01] transition-transform shadow-xs"
                            >
                                <div className="grid items-center justify-between grid-cols-1 gap-6 lg:grid-cols-2">
                                    {/* Forma de Adquisición */}
                                    <div className="text-center lg:text-left">
                                        <p className="mb-1 text-xs font-semibold text-blue-900">📦 Forma de Adquisición</p>
                                        <p className="p-2 text-lg font-semibold text-black rounded-lg w-fit">
                                            {forma.forma_adquisicion}
                                        </p>
                                    </div>

                                    {/* Acciones */}
                                    <div className="text-center lg:text-left">
                                        <div className="flex justify-center gap-2 lg:justify-start">
                                            {permissions.can_edit && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenEdit(forma)}
                                                    className="inline-flex items-center gap-2 px-3 py-2 rounded-xl font-semibold transition-all bg-green-600 border text-white border-white/20 hover:bg-green-700 active:translate-y-0.5 text-xs shadow-xs cursor-pointer"
                                                >
                                                    <span>✏️</span>
                                                    Editar
                                                </button>
                                            )}
                                            {permissions.can_destroy && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(forma)}
                                                    className="inline-flex items-center gap-2 px-3 py-2 rounded-xl font-semibold transition-all bg-red-500 text-white active:translate-y-0.5 text-xs shadow-xs hover:bg-red-600 cursor-pointer"
                                                >
                                                    <span>🗑️</span>
                                                    Eliminar
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Paginación */}
                <Pagination
                    pagination={pagination}
                    itemCount={formas.length}
                    itemLabel="forma(s)"
                    onPageChange={fetchFormas}
                    loading={loading}
                />
            </div>

            {/* Modal Crear / Editar */}
            <Modal
                isOpen={modalOpen}
                onClose={handleCloseModal}
                title={modalMode === 'create' ? 'Registrar Forma de Adquisición' : 'Editar Forma de Adquisición'}
                subtitle={modalMode === 'create' ? 'Registra una nueva forma de adquisición en el sistema' : 'Modificar nombre de la forma de adquisición'}
                maxWidth="max-w-lg"
                disabled={submitting}
            >
                        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
                            <div>
                                <label className="block text-xs font-bold text-blue-900 uppercase tracking-wide mb-1.5">
                                    📑 Forma de Adquisición <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    value={formData.forma_adquisicion}
                                    onChange={(e) => setFormData({ ...formData, forma_adquisicion: e.target.value })}
                                    placeholder="Ingrese el nombre de la forma de adquisición..."
                                    className="w-full bg-[#f0f5ff] border border-blue-200/60 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all"
                                    required
                                    autoFocus
                                    disabled={submitting}
                                />
                                {formErrors.forma_adquisicion && (
                                    <p className="mt-1 text-xs text-red-500 font-semibold">{formErrors.forma_adquisicion[0]}</p>
                                )}
                            </div>

                            {/* Botones de acción */}
                            <div className="flex items-center justify-between gap-4 pt-5 border-t border-slate-200 mt-6">
                                <button
                                    type="button"
                                    onClick={handleCloseModal}
                                    disabled={submitting}
                                    className="px-6 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                                >
                                    Regresar
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="px-6 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-white transition-all duration-300 shadow-md hover:-translate-y-0.5 active:translate-y-0.5 cursor-pointer flex items-center gap-2 disabled:opacity-50"
                                    style={{
                                        background: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)',
                                        boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)'
                                    }}
                                >
                                    {submitting ? (
                                        <>
                                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                            <span>Guardando...</span>
                                        </>
                                    ) : (
                                        <>
                                            <span>💾</span>
                                            <span>{modalMode === 'create' ? 'Guardar' : 'Actualizar'}</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
            </Modal>
        </div>
    );
}
