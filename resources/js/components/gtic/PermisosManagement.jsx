import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Swal from 'sweetalert2';
import SearchableSelect from '../ui/SearchableSelect';
import Pagination from '../ui/Pagination';
import Modal from '../ui/Modal';

export default function PermisosManagement() {
    const [permissions, setPermissions] = useState([]);
    const [allPermissions, setAllPermissions] = useState([]);
    const [authPermissions, setAuthPermissions] = useState({
        can_create: true,
        can_edit: true,
        can_destroy: true
    });
    const [pagination, setPagination] = useState({
        current_page: 1,
        last_page: 1,
        total: 0
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Filtros y orden
    const [search, setSearch] = useState('');
    const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
    const [permissionFilter, setPermissionFilter] = useState('');
    const [moduleFilter, setModuleFilter] = useState('');
    const [roleFilter, setRoleFilter] = useState('');
    const [allRoles, setAllRoles] = useState([]);
    const [sort, setSort] = useState('name');
    const [direction, setDirection] = useState('asc');

    // Modales
    const [showModal, setShowModal] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editingPermissionId, setEditingPermissionId] = useState(null);

    // Formulario
    const [permissionName, setPermissionName] = useState('');
    const [formErrors, setFormErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);

    // Cargar permisos
    const fetchPermissions = useCallback(async (page = 1) => {
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams({ page, sort, direction });
            if (search.trim()) params.append('search', search.trim());
            if (permissionFilter) params.append('permission_id', permissionFilter);
            if (moduleFilter) params.append('module', moduleFilter);
            if (roleFilter) params.append('role_id', roleFilter);

            const res = await fetch(`/api/gtic/permisos?${params.toString()}`, {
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
            const resData = json.data || {};
            const paginated = resData.permissions || {};

            setPermissions(paginated.data || []);
            setPagination({
                current_page: paginated.current_page || 1,
                last_page: paginated.last_page || 1,
                total: paginated.total || 0
            });

            if (resData.all_permissions) {
                setAllPermissions(resData.all_permissions);
            }

            if (resData.all_roles) {
                setAllRoles(resData.all_roles);
            }

            if (resData.auth_permissions) {
                setAuthPermissions(resData.auth_permissions);
            }
        } catch (err) {
            console.error('Error fetching permissions:', err);
            setError(err.message || 'No se pudieron cargar los permisos.');
        } finally {
            setLoading(false);
        }
    }, [search, permissionFilter, moduleFilter, roleFilter, sort, direction]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchPermissions(1);
        }, 250);
        return () => clearTimeout(timer);
    }, [search, permissionFilter, moduleFilter, roleFilter, sort, direction, fetchPermissions]);

    // Opciones para Select Filtrable
    const permissionOptions = useMemo(() => {
        const source = allPermissions.length > 0 ? allPermissions : permissions;
        return source.map(p => ({
            id: p.id,
            label: p.name,
            badge: 'Permiso'
        }));
    }, [allPermissions, permissions]);

    const moduleOptions = useMemo(() => {
        const source = allPermissions.length > 0 ? allPermissions : permissions;
        const prefixes = new Set();
        source.forEach(p => {
            if (p.name && p.name.includes('_')) {
                prefixes.add(p.name.split('_')[0]);
            }
        });
        return Array.from(prefixes).sort().map(mod => ({
            id: mod,
            label: mod,
            badge: 'Módulo'
        }));
    }, [allPermissions, permissions]);

    const roleOptions = useMemo(() => {
        return (allRoles || []).map(r => ({
            id: r.id,
            label: r.name,
            badge: 'Rol'
        }));
    }, [allRoles]);

    const activeFiltersCount = useMemo(() => {
        let count = 0;
        if (permissionFilter) count++;
        if (moduleFilter) count++;
        if (roleFilter) count++;
        return count;
    }, [permissionFilter, moduleFilter, roleFilter]);

    const clearFilters = () => {
        setSearch('');
        setPermissionFilter('');
        setModuleFilter('');
        setRoleFilter('');
    };

    const hasActiveFilters = Boolean(search || activeFiltersCount > 0);

    const toggleSort = () => {
        setDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    };

    // Abrir Modal Crear
    const openCreateModal = () => {
        setIsEditing(false);
        setEditingPermissionId(null);
        setPermissionName('');
        setFormErrors({});
        setShowModal(true);
    };

    // Abrir Modal Editar
    const openEditModal = (permission) => {
        setIsEditing(true);
        setEditingPermissionId(permission.id);
        setPermissionName(permission.name || '');
        setFormErrors({});
        setShowModal(true);
    };

    // Guardar Permiso (Crear / Actualizar)
    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setFormErrors({});

        try {
            const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
            const url = isEditing ? `/api/gtic/permisos/${editingPermissionId}` : '/api/gtic/permisos';
            const method = isEditing ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': token || '',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: JSON.stringify({ name: permissionName })
            });

            const data = await res.json();

            if (!res.ok) {
                if (res.status === 422 && data.errors) {
                    setFormErrors(data.errors);
                    return;
                }
                throw new Error(data.message || 'Error al procesar el permiso.');
            }

            setShowModal(false);
            Swal.fire({
                icon: 'success',
                title: isEditing ? '¡Permiso Actualizado!' : '¡Permiso Creado!',
                text: isEditing ? 'El permiso se actualizó correctamente.' : 'El permiso fue registrado exitosamente.',
                timer: 2000,
                showConfirmButton: false
            });
            fetchPermissions(pagination.current_page);
        } catch (err) {
            console.error('Error saving permission:', err);
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: err.message || 'No se pudo guardar el permiso.'
            });
        } finally {
            setSubmitting(false);
        }
    };

    // Eliminar Permiso
    const handleDeletePermission = async (permission) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: `Se eliminará el permiso "${permission.name}" permanentemente.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#F52727',
            cancelButtonColor: '#2780F5',
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar'
        });

        if (!result.isConfirmed) return;

        try {
            const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
            const res = await fetch(`/api/gtic/permisos/${permission.id}`, {
                method: 'DELETE',
                headers: {
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': token || '',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'No se pudo eliminar el permiso.');

            Swal.fire({
                icon: 'success',
                title: '¡Eliminado!',
                text: 'El permiso fue eliminado correctamente.',
                timer: 2000,
                showConfirmButton: false
            });
            fetchPermissions(pagination.current_page);
        } catch (err) {
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: err.message || 'No se pudo eliminar el permiso.'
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
                                    placeholder="Buscar permiso..."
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
                            {authPermissions.can_create && (
                                <button
                                    type="button"
                                    onClick={openCreateModal}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold transition-all text-xs uppercase tracking-wider text-white shadow-md active:translate-y-0.5 cursor-pointer shrink-0"
                                    style={{
                                        background: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)',
                                        boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)'
                                    }}
                                >
                                    <span>➕</span>
                                    <span>Añadir Permiso</span>
                                </button>
                            )}
                        </div>

                        {/* Fila 2: Botón Filtros Avanzados + Limpiar + Ordenar + Badges */}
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

                                {hasActiveFilters && (
                                    <button
                                        type="button"
                                        onClick={clearFilters}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 transition-colors cursor-pointer"
                                    >
                                        <span>✕</span>
                                        <span>Limpiar Filtros ({activeFiltersCount + (search ? 1 : 0)})</span>
                                    </button>
                                )}

                                <div className="flex items-center gap-1.5 ml-1 sm:ml-2">
                                    <span className="text-xs text-slate-500 font-medium">Ordenar:</span>
                                    <button
                                        type="button"
                                        onClick={toggleSort}
                                        className="px-2.5 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold transition-all cursor-pointer"
                                        title="Alternar orden A-Z / Z-A"
                                    >
                                        {direction === 'asc' ? 'A ➜ Z' : 'Z ➜ A'}
                                    </button>
                                </div>
                            </div>

                            {/* Badges de filtros activos */}
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                {permissionFilter && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Permiso: {permissionOptions.find(p => String(p.id) === String(permissionFilter))?.label || permissionFilter}</span>
                                        <button type="button" onClick={() => setPermissionFilter('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                                {moduleFilter && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Módulo: {moduleFilter}</span>
                                        <button type="button" onClick={() => setModuleFilter('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                                {roleFilter && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Rol: {roleOptions.find(r => String(r.id) === String(roleFilter))?.label || roleFilter}</span>
                                        <button type="button" onClick={() => setRoleFilter('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Fila 3: Cajón colapsable animado con CSS Grid */}
                        <div
                            className={`grid transition-all duration-500 ease-in-out ${
                                showAdvancedFilters
                                    ? 'grid-rows-[1fr] opacity-100 mt-1 visible'
                                    : 'grid-rows-[0fr] opacity-0 invisible mt-0 pointer-events-none'
                            }`}
                        >
                            <div className={`${showAdvancedFilters ? 'overflow-visible' : 'overflow-hidden'} transition-all duration-300`}>
                                <div className="p-5 bg-gradient-to-br from-blue-50/70 to-slate-50/90 rounded-2xl border border-blue-100 shadow-md relative z-40 overflow-visible">
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div>
                                            <SearchableSelect
                                                label="Filtrar por Permiso"
                                                icon="🛡️"
                                                options={permissionOptions}
                                                value={permissionFilter}
                                                onChange={(val) => setPermissionFilter(val)}
                                                placeholder="Todos los permisos"
                                                allLabel="Todos los permisos"
                                            />
                                        </div>
                                        <div>
                                            <SearchableSelect
                                                label="Módulo / Prefijo"
                                                icon="📦"
                                                options={moduleOptions}
                                                value={moduleFilter}
                                                onChange={(val) => setModuleFilter(val)}
                                                placeholder="Todos los módulos"
                                                allLabel="Todos los módulos"
                                            />
                                        </div>
                                        <div>
                                            <SearchableSelect
                                                label="Asignado a Rol"
                                                icon="👥"
                                                options={roleOptions}
                                                value={roleFilter}
                                                onChange={(val) => setRoleFilter(val)}
                                                placeholder="Todos los roles"
                                                allLabel="Todos los roles"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Listado de Permisos en Tarjetas Originales */}
            <div className="px-6 mb-8">
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-16 bg-white/60 backdrop-blur-md rounded-2xl border border-blue-100">
                        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-3"></div>
                        <p className="text-sm font-semibold text-blue-900">Cargando permisos...</p>
                    </div>
                ) : error ? (
                    <div className="p-6 text-center bg-red-50 border border-red-200 rounded-2xl">
                        <p className="text-sm font-semibold text-red-600 mb-2">{error}</p>
                        <button
                            type="button"
                            onClick={() => fetchPermissions(pagination.current_page)}
                            className="px-4 py-2 text-xs font-bold text-white bg-red-600 rounded-xl hover:bg-red-700"
                        >
                            Reintentar
                        </button>
                    </div>
                ) : permissions.length === 0 ? (
                    <div className="p-12 text-center bg-white/70 backdrop-blur-md rounded-2xl border border-blue-100">
                        <div className="w-16 h-16 mx-auto mb-3 text-4xl">🔑</div>
                        <h3 className="text-base font-bold text-slate-800">No hay ningún permiso registrado</h3>
                        <p className="text-xs text-slate-500 mt-1">Prueba con otra búsqueda o añade un nuevo permiso.</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {permissions.map(perm => (
                            <div
                                key={perm.id}
                                className="bg-white/90 border border-slate-200/80 backdrop-blur-md rounded-2xl p-5 hover:scale-[1.01] transition-transform shadow-sm"
                            >
                                <div className="grid items-center justify-between grid-cols-1 gap-4 lg:grid-cols-2">
                                    {/* Permiso */}
                                    <div className="text-center lg:text-left">
                                        <p className="mb-1 text-xs font-semibold text-blue-900">🔑 Permiso</p>
                                        <p className="text-base font-bold text-slate-900 font-mono bg-blue-50/60 px-3 py-1.5 rounded-xl border border-blue-100 inline-block">
                                            {perm.name}
                                        </p>
                                    </div>

                                    {/* Acciones */}
                                    <div className="text-center lg:text-right">
                                        <div className="flex justify-center lg:justify-end gap-2">
                                            {authPermissions.can_edit && (
                                                <button
                                                    type="button"
                                                    onClick={() => openEditModal(perm)}
                                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-semibold bg-green-600 text-white hover:bg-green-700 text-xs transition-colors"
                                                >
                                                    <span>✏️</span>
                                                    <span>Editar</span>
                                                </button>
                                            )}

                                            {authPermissions.can_destroy && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeletePermission(perm)}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-semibold bg-red-600 text-white hover:bg-red-700 text-xs transition-colors"
                                                >
                                                    <span>🗑️</span>
                                                    <span>Eliminar</span>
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
                    itemCount={permissions.length}
                    itemLabel="permiso(s)"
                    onPageChange={fetchPermissions}
                    loading={loading}
                />
            </div>

            {/* MODAL DE CREAR / EDITAR PERMISO (DISEÑO UNIFICADO) */}
            <Modal
                isOpen={showModal}
                onClose={() => setShowModal(false)}
                title={isEditing ? 'Editar Permiso' : 'Registrar Permiso'}
                subtitle={isEditing ? 'Modifica el nombre del permiso en el sistema' : 'Registra un nuevo permiso en el sistema'}
                maxWidth="max-w-lg"
                disabled={submitting}
            >
                        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
                            <div>
                                <label className="block text-xs font-bold text-blue-900 uppercase tracking-wide mb-1.5">
                                    🔑 Nombre del Permiso <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    autoFocus
                                    placeholder="Ingrese el nombre del permiso (ej: usuarios_ver)..."
                                    value={permissionName}
                                    onChange={(e) => setPermissionName(e.target.value)}
                                    className="w-full bg-[#f0f5ff] border border-blue-200/60 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all"
                                    disabled={submitting}
                                />
                                {formErrors.name && <div className="text-red-500 text-xs mt-1 font-semibold">{formErrors.name[0]}</div>}
                            </div>

                            {/* Botones de Acción */}
                            <div className="flex items-center justify-between gap-4 pt-5 border-t border-slate-200 mt-6">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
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
                                            <span>{isEditing ? 'Actualizar' : 'Guardar'}</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
            </Modal>
        </div>
    );
}
