import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Swal from 'sweetalert2';
import SearchableSelect from '../ui/SearchableSelect';
import Pagination from '../ui/Pagination';
import Modal from '../ui/Modal';

export default function RolesManagement() {
    const [roles, setRoles] = useState([]);
    const [allRoles, setAllRoles] = useState([]);
    const [availablePermissions, setAvailablePermissions] = useState([]);
    const [permissions, setPermissions] = useState({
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
    const [roleFilter, setRoleFilter] = useState('');
    const [permissionFilter, setPermissionFilter] = useState('');
    const [sort, setSort] = useState('name');
    const [direction, setDirection] = useState('asc');

    // Modales
    const [showModal, setShowModal] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editingRoleId, setEditingRoleId] = useState(null);

    // Formulario
    const [roleName, setRoleName] = useState('');
    const [selectedPermissions, setSelectedPermissions] = useState([]); // Array de IDs
    const [selectedPermToAdd, setSelectedPermToAdd] = useState('');
    const [permSearch, setPermSearch] = useState('');
    const [formErrors, setFormErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);

    // Cargar datos
    const fetchRoles = useCallback(async (page = 1) => {
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams({ page, sort, direction });
            if (search.trim()) params.append('search', search.trim());
            if (roleFilter) params.append('role_id', roleFilter);
            if (permissionFilter) params.append('permission_id', permissionFilter);

            const res = await fetch(`/api/gtic/roles?${params.toString()}`, {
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
            const rolesPaginated = resData.roles || {};

            setRoles(rolesPaginated.data || []);
            setPagination({
                current_page: rolesPaginated.current_page || 1,
                last_page: rolesPaginated.last_page || 1,
                total: rolesPaginated.total || 0
            });

            if (resData.all_roles) {
                setAllRoles(resData.all_roles);
            }
            if (resData.available_permissions) {
                setAvailablePermissions(resData.available_permissions);
            }
            if (resData.permissions) {
                setPermissions(resData.permissions);
            }
        } catch (err) {
            console.error('Error fetching roles:', err);
            setError(err.message || 'No se pudieron cargar los roles.');
        } finally {
            setLoading(false);
        }
    }, [search, roleFilter, permissionFilter, sort, direction]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchRoles(1);
        }, 250);
        return () => clearTimeout(timer);
    }, [fetchRoles]);

    const toggleSort = () => {
        setDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    };

    // Abrir Modal Crear
    const openCreateModal = () => {
        setIsEditing(false);
        setEditingRoleId(null);
        setRoleName('');
        setSelectedPermissions([]);
        setSelectedPermToAdd('');
        setPermSearch('');
        setFormErrors({});
        setShowModal(true);
    };

    // Abrir Modal Editar
    const openEditModal = (role) => {
        setIsEditing(true);
        setEditingRoleId(role.id);
        setRoleName(role.name || '');
        const rolePermIds = (role.permissions || []).map(p => Number(p.id));
        setSelectedPermissions(rolePermIds);
        setSelectedPermToAdd('');
        setPermSearch('');
        setFormErrors({});
        setShowModal(true);
    };

    // Agregar permiso desde el selector
    const handleAddPermission = () => {
        if (!selectedPermToAdd) return;
        const pId = Number(selectedPermToAdd);
        if (!selectedPermissions.includes(pId)) {
            setSelectedPermissions([...selectedPermissions, pId]);
        }
        setSelectedPermToAdd('');
    };

    // Remover permiso tag
    const handleRemovePermission = (idToRemove) => {
        setSelectedPermissions(selectedPermissions.filter(id => id !== idToRemove));
    };

    // Aplicar todos los permisos (Modo Administrador)
    const handleApplyAllPermissions = () => {
        const allIds = availablePermissions.map(p => Number(p.id));
        setSelectedPermissions(allIds);
    };

    // Limpiar todos los permisos seleccionados
    const handleClearPermissions = () => {
        setSelectedPermissions([]);
    };

    // Guardar Rol (Crear / Actualizar)
    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setFormErrors({});

        if (selectedPermissions.length === 0) {
            setFormErrors({ permissions: ['Debe seleccionar al menos un permiso para el rol.'] });
            setSubmitting(false);
            return;
        }

        try {
            const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
            const url = isEditing ? `/api/gtic/roles/${editingRoleId}` : '/api/gtic/roles';
            const method = isEditing ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': token || '',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: JSON.stringify({
                    name: roleName,
                    permissions: selectedPermissions
                })
            });

            const data = await res.json();

            if (!res.ok) {
                if (res.status === 422 && data.errors) {
                    setFormErrors(data.errors);
                    return;
                }
                throw new Error(data.message || 'Error al procesar el rol.');
            }

            setShowModal(false);
            Swal.fire({
                icon: 'success',
                title: isEditing ? '¡Rol Actualizado!' : '¡Rol Guardado!',
                text: isEditing ? 'Los cambios se guardaron exitosamente.' : 'El rol ha sido registrado con éxito.',
                timer: 2000,
                showConfirmButton: false
            });
            fetchRoles(pagination.current_page);
        } catch (err) {
            console.error('Error saving role:', err);
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: err.message || 'No se pudo guardar el rol.'
            });
        } finally {
            setSubmitting(false);
        }
    };

    // Eliminar Rol
    const handleDeleteRole = async (role) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: `Se eliminará el rol "${role.name}" y se removerá de los usuarios asignados.`,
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
            const res = await fetch(`/api/gtic/roles/${role.id}`, {
                method: 'DELETE',
                headers: {
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': token || '',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'No se pudo eliminar el rol.');

            Swal.fire({
                icon: 'success',
                title: '¡Eliminado!',
                text: 'El rol fue eliminado exitosamente.',
                timer: 2000,
                showConfirmButton: false
            });
            fetchRoles(pagination.current_page);
        } catch (err) {
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: err.message || 'No se pudo eliminar el rol.'
            });
        }
    };

    // Opciones para Select Filtrable
    const roleOptions = useMemo(() => {
        const source = allRoles.length > 0 ? allRoles : roles;
        return source.map(r => ({
            id: r.id,
            label: r.name,
            badge: 'Rol'
        }));
    }, [allRoles, roles]);

    const permissionOptions = useMemo(() => {
        return (availablePermissions || []).map(p => ({
            id: p.id,
            label: p.name,
            badge: 'Permiso'
        }));
    }, [availablePermissions]);

    const activeFiltersCount = useMemo(() => {
        let count = 0;
        if (roleFilter) count++;
        if (permissionFilter) count++;
        return count;
    }, [roleFilter, permissionFilter]);

    const clearFilters = () => {
        setSearch('');
        setRoleFilter('');
        setPermissionFilter('');
    };

    const hasActiveFilters = Boolean(search || activeFiltersCount > 0);

    return (
        <div className="w-full">
            {/* Barra Superior de Filtros y Controles (Estilo Impresoras) */}
            <div className="sticky top-0 z-30 px-4 sm:px-6 mb-6">
                <div className="p-6 bg-white border border-white/20 backdrop-blur-md rounded-2xl shadow-sm">
                    <div className="flex flex-col gap-4">
                        {/* Fila 1: Buscador Rápido + Botón Añadir Rol */}
                        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3.5 sm:gap-4 pb-4 border-b border-gray-100">
                            <div className="relative flex-1 min-w-[260px] max-w-2xl">
                                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                    🔍
                                </span>
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Buscar rol o permiso..."
                                    className="w-full pl-10 pr-10 py-2.5 bg-blue-100/70 border border-transparent rounded-xl text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all shadow-xs"
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => setSearch('')}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 font-bold text-xs cursor-pointer"
                                        title="Limpiar búsqueda"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>

                            {permissions.can_create && (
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
                                    <span>Añadir Rol</span>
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
                                {roleFilter && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Rol: {roleOptions.find(r => String(r.id) === String(roleFilter))?.label || roleFilter}</span>
                                        <button type="button" onClick={() => setRoleFilter('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                                {permissionFilter && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Permiso: {permissionOptions.find(p => String(p.id) === String(permissionFilter))?.label || permissionFilter}</span>
                                        <button type="button" onClick={() => setPermissionFilter('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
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
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <SearchableSelect
                                                label="Filtrar por Rol"
                                                icon="👥"
                                                options={roleOptions}
                                                value={roleFilter}
                                                onChange={(val) => setRoleFilter(val)}
                                                placeholder="Todos los roles"
                                                allLabel="Todos los roles"
                                            />
                                        </div>
                                        <div>
                                            <SearchableSelect
                                                label="Filtrar por Permiso Asignado"
                                                icon="🛡️"
                                                options={permissionOptions}
                                                value={permissionFilter}
                                                onChange={(val) => setPermissionFilter(val)}
                                                placeholder="Todos los permisos"
                                                allLabel="Todos los permisos"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Listado de Tarjetas de Roles (Diseño Original Exacto) */}
            <div className="px-4 sm:px-6 pb-8">
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-16 bg-white/60 backdrop-blur-md rounded-2xl border border-blue-100">
                        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-3"></div>
                        <p className="text-sm font-semibold text-blue-900">Cargando roles...</p>
                    </div>
                ) : error ? (
                    <div className="p-6 text-center bg-red-50 border border-red-200 rounded-2xl">
                        <p className="text-sm font-semibold text-red-600 mb-2">{error}</p>
                        <button
                            type="button"
                            onClick={() => fetchRoles(pagination.current_page)}
                            className="px-4 py-2 text-xs font-bold text-white bg-red-600 rounded-xl hover:bg-red-700"
                        >
                            Reintentar
                        </button>
                    </div>
                ) : roles.length === 0 ? (
                    <div className="p-12 text-center bg-white/70 backdrop-blur-md rounded-2xl border border-blue-100">
                        <div className="w-16 h-16 mx-auto mb-3 text-4xl">🛡️</div>
                        <h3 className="text-base font-bold text-slate-800">No se encontraron roles</h3>
                        <p className="text-xs text-slate-500 mt-1">Prueba con otra búsqueda o añade un nuevo rol.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-6">
                        {roles.map(role => {
                            const perms = role.permissions || [];
                            return (
                                <div
                                    key={role.id}
                                    className="bg-white/85 border border-blue-500/15 backdrop-blur-md rounded-2xl p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-blue-900/10 flex flex-col justify-between"
                                >
                                    <div>
                                        {/* ID Badge */}
                                        <div className="mb-2">
                                            <span className="inline-block px-2.5 py-1 rounded-lg text-[10px] font-bold text-white shadow-sm" style={{ background: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)' }}>
                                                ID: {role.id}
                                            </span>
                                        </div>

                                        {/* Nombre del Rol */}
                                        <h3 className="text-base font-bold text-blue-900 mb-3 break-words">
                                            {role.name}
                                        </h3>

                                        {/* Permisos */}
                                        <div className="mb-3">
                                            <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1 mb-2">
                                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                                                    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                                                </svg>
                                                Permisos ({perms.length}):
                                            </p>
                                            <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto pr-1">
                                                {perms.length > 0 ? (
                                                    perms.map(p => (
                                                        <span
                                                            key={p.id}
                                                            className="inline-block px-2 py-0.5 rounded-lg text-[10px] font-medium bg-blue-50 text-blue-900 border border-blue-200"
                                                        >
                                                            {p.name}
                                                        </span>
                                                    ))
                                                ) : (
                                                    <span className="text-[11px] text-slate-400 italic">Sin permisos asignados</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Botones de Acción */}
                                    <div className="flex items-center gap-2 pt-3 mt-3 border-t border-slate-100">
                                        {permissions.can_edit && (
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(role)}
                                                className="flex-1 py-1.5 px-3 rounded-xl text-xs font-semibold bg-green-600 hover:bg-green-700 text-white transition-colors flex items-center justify-center gap-1"
                                            >
                                                <span>✏️</span>
                                                <span>Editar</span>
                                            </button>
                                        )}

                                        {permissions.can_destroy && (
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteRole(role)}
                                                className="py-1.5 px-3 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white transition-colors flex items-center justify-center gap-1"
                                                title="Eliminar Rol"
                                            >
                                                <span>🗑️</span>
                                                <span>Eliminar</span>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Paginación */}
                <Pagination
                    pagination={pagination}
                    itemCount={roles.length}
                    itemLabel="rol(es)"
                    onPageChange={fetchRoles}
                    loading={loading}
                />
            </div>

            {/* MODAL DE REGISTRO / EDICIÓN DE ROL (DISEÑO UNIFICADO) */}
            <Modal
                isOpen={showModal}
                onClose={() => setShowModal(false)}
                title={isEditing ? `Editar Rol: ${roleName}` : 'Registrar Rol'}
                subtitle={isEditing ? 'Modifica el nombre y permisos del rol seleccionado' : 'Define el nombre y los permisos para el nuevo rol'}
                maxWidth="max-w-2xl"
                disabled={submitting}
            >
                        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
                            {/* Nombre del Rol */}
                            <div>
                                <label className="block text-xs font-bold text-blue-900 uppercase tracking-wide mb-1.5">
                                    🛡️ Nombre del Rol <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    placeholder="Ej: Gerente_OGH"
                                    value={roleName}
                                    onChange={(e) => setRoleName(e.target.value)}
                                    className="w-full bg-[#f0f5ff] border border-blue-200/60 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all"
                                    disabled={submitting}
                                />
                                <p className="text-[11px] text-slate-400 mt-1">Solo letras y guiones bajos (ej. Director_OGA)</p>
                                {formErrors.name && <div className="text-red-500 text-xs mt-1 font-semibold">{formErrors.name[0]}</div>}
                            </div>

                            {/* Permisos del Rol */}
                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <label className="text-xs font-bold text-blue-900 uppercase tracking-wide">
                                        🔑 Permisos del Rol <span className="text-red-500">*</span>
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={handleApplyAllPermissions}
                                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold text-blue-900 bg-blue-100 hover:bg-blue-200 transition-colors cursor-pointer"
                                        >
                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                                                <path d="M9 12l2 2 4-4" />
                                            </svg>
                                            <span>Administrador (Todos)</span>
                                        </button>
                                        {selectedPermissions.length > 0 && (
                                            <button
                                                type="button"
                                                onClick={handleClearPermissions}
                                                className="text-xs text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
                                            >
                                                Limpiar
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Selector interactivo con búsqueda */}
                                <div className="border border-blue-200/70 rounded-2xl p-4 bg-blue-50/30">
                                    <div className="flex gap-2 mb-3 items-center">
                                        <div className="flex-1">
                                            <SearchableSelect
                                                placeholder="Seleccionar permiso para agregar..."
                                                icon="🔑"
                                                allLabel={null}
                                                options={availablePermissions
                                                    .filter(p => !selectedPermissions.includes(Number(p.id)))
                                                    .map(p => ({ id: String(p.id), label: p.name, badge: 'Permiso' }))}
                                                value={selectedPermToAdd}
                                                onChange={(val) => setSelectedPermToAdd(String(val || ''))}
                                                disabled={submitting}
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleAddPermission}
                                            disabled={!selectedPermToAdd || submitting}
                                            className="px-4 py-2.5 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-40 cursor-pointer shrink-0"
                                        >
                                            + Agregar
                                        </button>
                                    </div>

                                    {/* Contenedor de permisos agregados */}
                                    <div className="flex flex-wrap gap-1.5 min-h-[90px] max-h-48 overflow-y-auto p-2.5 bg-white rounded-xl border border-slate-200/80">
                                        {selectedPermissions.length > 0 ? (
                                            selectedPermissions.map(pId => {
                                                const permObj = availablePermissions.find(p => Number(p.id) === pId);
                                                const pName = permObj ? permObj.name : `Permiso #${pId}`;
                                                return (
                                                    <div
                                                        key={pId}
                                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-100 text-blue-900 border border-blue-200"
                                                    >
                                                        <span>{pName}</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemovePermission(pId)}
                                                            className="text-blue-900 hover:text-red-600 font-bold ml-1 cursor-pointer"
                                                        >
                                                            ✕
                                                        </button>
                                                    </div>
                                                );
                                            })
                                        ) : (
                                            <p className="text-slate-400 text-xs text-center w-full py-6">
                                                No hay permisos agregados aún. Selecciona arriba o presiona Administrador.
                                            </p>
                                        )}
                                    </div>
                                    <div className="text-right mt-1.5">
                                        <span className="text-[11px] font-semibold text-blue-900">
                                            {selectedPermissions.length} permisos seleccionados
                                        </span>
                                    </div>
                                </div>
                                {formErrors.permissions && <div className="text-red-500 text-xs mt-1 font-semibold">{formErrors.permissions[0]}</div>}
                            </div>

                            {/* Botones de acción */}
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
