import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import Swal from 'sweetalert2';
import SearchableSelect from '../ui/SearchableSelect';
import Pagination from '../ui/Pagination';
import Modal from '../ui/Modal';

const PRESET_COLORS = [
    { name: 'NEGRO', hex: '#000000' },
    { name: 'BLANCO', hex: '#FFFFFF' },
    { name: 'GRIS', hex: '#6B7280' },
    { name: 'PLATA', hex: '#C0C0C0' },
    { name: 'AZUL', hex: '#1D4ED8' },
    { name: 'AZUL MARINO', hex: '#1E3A8A' },
    { name: 'ROJO', hex: '#DC2626' },
    { name: 'VERDE', hex: '#16A34A' },
    { name: 'AMARILLO', hex: '#EAB308' },
    { name: 'NARANJA', hex: '#EA580C' },
    { name: 'MARRON', hex: '#8B4513' },
    { name: 'BEIGE', hex: '#F5F5DC' },
    { name: 'DORADO', hex: '#D97706' },
    { name: 'COBRE', hex: '#B87333' }
];

export default function ColorsManagement() {
    const [colors, setColors] = useState([]);
    const [allColors, setAllColors] = useState([]);
    const [pagination, setPagination] = useState({
        current_page: 1,
        last_page: 1,
        total: 0,
        per_page: 15
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [colorFilter, setColorFilter] = useState('');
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
    const [selectedColor, setSelectedColor] = useState(null);
    const [formData, setFormData] = useState({ color: '', codigo_hex: '#14368b' });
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
    const fetchColors = useCallback(async (page = 1) => {
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams({
                page: page,
                sort: 'color',
                direction: sortDirection
            });
            if (search.trim()) params.append('search', search.trim());
            if (colorFilter) params.append('color_id', colorFilter);

            const res = await fetch(`/administracion/colors?${params.toString()}`, {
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
            const resData = json.data?.colors || {};

            setColors(resData.data || []);
            setPagination({
                current_page: resData.current_page || 1,
                last_page: resData.last_page || 1,
                total: resData.total || 0,
                per_page: resData.per_page || 15
            });

            if (json.data?.all_colors) {
                setAllColors(json.data.all_colors);
            }

            if (json.data?.permissions) {
                setPermissions(json.data.permissions);
            }
        } catch (err) {
            console.error('Error fetching colors:', err);
            setError(err.message || 'No se pudieron cargar los colores.');
        } finally {
            setLoading(false);
        }
    }, [search, colorFilter, sortDirection]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchColors(1);
        }, 250);
        return () => clearTimeout(timer);
    }, [search, colorFilter, sortDirection, fetchColors]);

    // Opciones para Select Filtrable
    const colorOptions = useMemo(() => {
        const source = allColors.length > 0 ? allColors : colors;
        return source.map(c => ({
            id: c.id,
            label: c.color,
            badge: c.codigo_hex || 'Color'
        }));
    }, [allColors, colors]);

    const clearFilters = () => {
        setSearch('');
        setColorFilter('');
    };

    const activeFiltersCount = colorFilter ? 1 : 0;
    const hasActiveFilters = Boolean(search || activeFiltersCount > 0);

    // Abrir modal de creación
    const handleOpenCreate = () => {
        setModalMode('create');
        setSelectedColor(null);
        setFormData({ color: '', codigo_hex: '#14368b' });
        setFormErrors({});
        setModalOpen(true);
    };

    // Abrir modal de edición
    const handleOpenEdit = (col) => {
        setModalMode('edit');
        setSelectedColor(col);
        setFormData({ color: col.color || '', codigo_hex: col.codigo_hex || '#14368b' });
        setFormErrors({});
        setModalOpen(true);
    };

    // Cerrar modal
    const handleCloseModal = () => {
        if (submitting) return;
        setModalOpen(false);
        setSelectedColor(null);
        setFormData({ color: '', codigo_hex: '#14368b' });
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
                ? '/administracion/colors'
                : `/administracion/colors/${selectedColor.id}`;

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
                title: modalMode === 'create' ? '¡Creado!' : '¡Actualizado!',
                text: modalMode === 'create'
                    ? 'El color fue registrado exitosamente.'
                    : 'El color fue actualizado correctamente.',
                timer: 1600,
                showConfirmButton: false,
                customClass: { popup: 'rounded-2xl' }
            });

            handleCloseModal();
            fetchColors(modalMode === 'create' ? 1 : pagination.current_page);
        } catch (err) {
            console.error('Error saving color:', err);
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: err.message || 'No se pudo guardar el color.',
                confirmButtonColor: '#14368b'
            });
        } finally {
            setSubmitting(false);
        }
    };

    // Eliminar registro
    const handleDelete = async (col) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: `¿Deseas eliminar el color "${col.color}"? Esta acción no se puede deshacer.`,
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
            const res = await fetch(`/administracion/colors/${col.id}`, {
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
                title: 'Eliminado',
                text: 'El color fue eliminado correctamente.',
                timer: 1600,
                showConfirmButton: false,
                customClass: { popup: 'rounded-2xl' }
            });

            fetchColors(pagination.current_page);
        } catch (err) {
            console.error('Error deleting color:', err);
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: err.message || 'No se pudo eliminar el color.',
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
                                    placeholder="Buscar color..."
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
                                    <span>Nuevo Color</span>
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
                                {colorFilter && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Color: {colorOptions.find(o => String(o.id) === String(colorFilter))?.label || colorFilter}</span>
                                        <button type="button" onClick={() => setColorFilter('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                            </div>
                        )}

                        {/* Cajón de Filtros Avanzados */}
                        {showAdvancedFilters && (
                            <div className="pt-3 border-t border-gray-100 animate-fadeIn">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {/* Select Filtrable: Color */}
                                    <div className="w-full">
                                        <SearchableSelect
                                            options={colorOptions}
                                            value={colorFilter}
                                            onChange={setColorFilter}
                                            placeholder="Todos los colores"
                                            allLabel="Todos los colores"
                                            icon="🎨"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Listado de colores */}
            <div className="px-6 mb-8">
                {loading && colors.length === 0 ? (
                    <div className="p-8 text-center bg-white border border-white/20 backdrop-blur-md rounded-2xl shadow-sm animate-pulse">
                        <div className="w-8 h-8 border-4 border-blue-900 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                        <p className="text-sm font-semibold text-slate-700">Cargando colores...</p>
                    </div>
                ) : error ? (
                    <div className="p-8 text-center bg-white border border-red-200 rounded-2xl shadow-sm">
                        <p className="text-red-500 font-semibold mb-3">{error}</p>
                        <button
                            type="button"
                            onClick={() => fetchColors(pagination.current_page)}
                            className="px-4 py-2 bg-blue-900 text-white rounded-xl text-xs font-bold hover:bg-blue-800"
                        >
                            Reintentar
                        </button>
                    </div>
                ) : colors.length === 0 ? (
                    <div className="p-8 text-center bg-white border border-white/20 backdrop-blur-md rounded-2xl shadow-sm">
                        <p className="text-slate-500 font-medium">No hay ningún color registrado</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {colors.map((col) => (
                            <div
                                key={col.id}
                                className="bg-white border border-white/20 backdrop-blur-md justify-between rounded-2xl p-6 hover:scale-[1.01] transition-transform shadow-xs"
                            >
                                <div className="grid items-center justify-between grid-cols-1 gap-6 lg:grid-cols-2">
                                    {/* Color con muestra visual y código HEX */}
                                    <div className="text-center lg:text-left flex items-center justify-center lg:justify-start gap-4">
                                        <div
                                            className="w-12 h-12 rounded-2xl shadow-inner border border-slate-300 flex-shrink-0 transition-transform hover:scale-110"
                                            style={{ backgroundColor: col.codigo_hex || '#e2e8f0' }}
                                            title={col.codigo_hex ? `Código: ${col.codigo_hex}` : 'Sin código asignado'}
                                        />
                                        <div>
                                            <p className="mb-0.5 text-xs font-semibold text-blue-900">🎨 Color de Bien</p>
                                            <div className="flex items-center gap-2 flex-wrap justify-center lg:justify-start">
                                                <span className="text-lg font-bold text-slate-900 tracking-wide">
                                                    {col.color}
                                                </span>
                                                {col.codigo_hex && (
                                                    <span className="font-mono text-xs px-2.5 py-0.5 rounded-lg bg-blue-50 text-blue-900 font-bold border border-blue-200 shadow-2xs">
                                                        {col.codigo_hex}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Acciones */}
                                    <div className="text-center lg:text-left">
                                        <div className="flex justify-center gap-2 lg:justify-start">
                                            {permissions.can_edit && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenEdit(col)}
                                                    className="inline-flex items-center gap-2 px-3 py-2 rounded-xl font-semibold transition-all bg-green-600 border text-white border-white/20 hover:bg-green-700 active:translate-y-0.5 text-xs shadow-xs cursor-pointer"
                                                >
                                                    <span>✏️</span>
                                                    Editar
                                                </button>
                                            )}
                                            {permissions.can_destroy && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(col)}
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
                    itemCount={colors.length}
                    itemLabel="color(es)"
                    onPageChange={fetchColors}
                    loading={loading}
                />
            </div>

            {/* Modal Crear / Editar */}
            <Modal
                isOpen={modalOpen}
                onClose={handleCloseModal}
                title={modalMode === 'create' ? 'Registrar Color' : 'Editar Color'}
                subtitle={modalMode === 'create' ? 'Registra un nuevo color en el sistema' : 'Modificar nombre y tono del color'}
                maxWidth="max-w-lg"
                disabled={submitting}
            >
                        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
                            <div>
                                <label className="block text-xs font-bold text-blue-900 uppercase tracking-wide mb-1.5">
                                    🎨 Nombre del Color <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    value={formData.color}
                                    onChange={(e) => setFormData({ ...formData, color: e.target.value.toUpperCase() })}
                                    placeholder="Ej: AZUL REY, VERDE OLIVA, DORADO..."
                                    className="w-full bg-[#f0f5ff] border border-blue-200/60 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all uppercase"
                                    required
                                    autoFocus
                                    disabled={submitting}
                                />
                                {formErrors.color && (
                                    <p className="mt-1 text-xs text-red-500 font-semibold">{formErrors.color[0]}</p>
                                )}
                            </div>

                            {/* Selector de Color y Código Hex */}
                            <div className="space-y-3">
                                <label className="block text-sm font-semibold text-slate-700">
                                    Tono / Selector de Color: <span className="text-red-500">*</span>
                                </label>

                                {/* Paleta rápida de sugerencias de colores */}
                                <div>
                                    <span className="text-xs text-slate-500 font-medium block mb-1.5">
                                        Selección rápida de colores comunes:
                                    </span>
                                    <div className="flex flex-wrap gap-2">
                                        {PRESET_COLORS.map((pc) => (
                                            <button
                                                key={pc.hex}
                                                type="button"
                                                onClick={() => {
                                                    setFormData(prev => ({
                                                        ...prev,
                                                        codigo_hex: pc.hex,
                                                        color: prev.color ? prev.color : pc.name
                                                    }));
                                                }}
                                                className={`w-7 h-7 rounded-xl border-2 transition-transform hover:scale-110 flex items-center justify-center cursor-pointer shadow-xs ${
                                                    (formData.codigo_hex || '').toUpperCase() === pc.hex
                                                        ? 'border-blue-600 scale-110 ring-2 ring-blue-400'
                                                        : 'border-slate-300'
                                                }`}
                                                style={{ backgroundColor: pc.hex }}
                                                title={`${pc.name} (${pc.hex})`}
                                            >
                                                {(formData.codigo_hex || '').toUpperCase() === pc.hex && (
                                                    <span className={`text-[10px] font-bold ${pc.hex === '#FFFFFF' || pc.hex === '#F5F5DC' ? 'text-black' : 'text-white'}`}>
                                                        ✓
                                                    </span>
                                                )}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Control interactivo de selección personalizada */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center pt-1">
                                    <div className="flex items-center gap-2.5">
                                        {/* Botón interactivo para abrir la rueda de color */}
                                        <div
                                            className="relative flex items-center justify-center w-12 h-11 rounded-xl border-2 border-slate-300 shadow-xs cursor-pointer hover:scale-105 transition-transform flex-shrink-0 overflow-hidden"
                                            style={{ backgroundColor: formData.codigo_hex || '#14368b' }}
                                            title="Haz clic aquí para abrir la paleta de color personalizada"
                                        >
                                            <input
                                                type="color"
                                                value={formData.codigo_hex || '#14368b'}
                                                onChange={(e) => setFormData({ ...formData, codigo_hex: e.target.value.toUpperCase() })}
                                                className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                                                disabled={submitting}
                                            />
                                            <span className="text-xs drop-shadow-md select-none pointer-events-none">🎨</span>
                                        </div>

                                        {/* Entrada de texto HEX */}
                                        <div className="flex-1">
                                            <input
                                                type="text"
                                                value={formData.codigo_hex || '#14368b'}
                                                onChange={(e) => setFormData({ ...formData, codigo_hex: e.target.value.toUpperCase() })}
                                                placeholder="#000000"
                                                className="w-full bg-blue-100 border-none rounded-xl px-3.5 py-2.5 text-sm font-mono font-bold text-slate-800 uppercase focus:outline-none focus:ring-2 focus:ring-blue-600"
                                                maxLength={7}
                                                disabled={submitting}
                                            />
                                        </div>
                                    </div>

                                    {/* Muestra en vivo */}
                                    <div className="flex items-center gap-3 p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                                        <div
                                            className="w-8 h-8 rounded-lg shadow-inner border border-slate-300 flex-shrink-0"
                                            style={{ backgroundColor: formData.codigo_hex || '#14368b' }}
                                        />
                                        <div className="overflow-hidden">
                                            <p className="text-[11px] text-slate-400 font-medium leading-none">Muestra en vivo:</p>
                                            <p className="text-xs font-bold text-slate-800 truncate mt-0.5">
                                                {formData.color ? formData.color.toUpperCase() : 'Sin nombre'}
                                                <span className="ml-1 text-[11px] font-mono text-slate-500 font-normal">
                                                    ({formData.codigo_hex || '#14368B'})
                                                </span>
                                            </p>
                                        </div>
                                    </div>
                                </div>
                                {formErrors.codigo_hex && (
                                    <p className="mt-1 text-xs text-red-500 font-semibold">{formErrors.codigo_hex[0]}</p>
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
