import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import Swal from 'sweetalert2';
import SearchableSelect from '../ui/SearchableSelect';

export default function DigitalizacionDocumentos() {
    // Listado y catálogos
    const [digitalizaciones, setDigitalizaciones] = useState([]);
    const [areasAdscritas, setAreasAdscritas] = useState([]);
    const [tiposDocumentos, setTiposDocumentos] = useState([]);
    const [pagination, setPagination] = useState({
        current_page: 1,
        last_page: 1,
        total: 0,
        from: 0,
        to: 0,
        per_page: 15
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [permissions, setPermissions] = useState({
        can_create: true,
        can_edit: true,
        can_destroy: true
    });

    // Filtros
    const [busqueda, setBusqueda] = useState('');
    const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
    const [areaFilter, setAreaFilter] = useState('');
    const [tipoUsuarioFilter, setTipoUsuarioFilter] = useState('');
    const [tipoDocumentoFilter, setTipoDocumentoFilter] = useState('');
    const [fechaDesde, setFechaDesde] = useState('');
    const [fechaHasta, setFechaHasta] = useState('');
    const [sortDirection, setSortDirection] = useState('desc');

    // Selección múltiple para eliminación en lote
    const [selectedIds, setSelectedIds] = useState([]);

    // Modal Visor de PDF interactivo
    const [pdfModalOpen, setPdfModalOpen] = useState(false);
    const [currentPdfUrl, setCurrentPdfUrl] = useState('');
    const [currentPdfTitle, setCurrentPdfTitle] = useState('');
    const [zoomLevel, setZoomLevel] = useState(100);

    // Modal Crear y Editar Expediente
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [selectedExpediente, setSelectedExpediente] = useState(null);

    // Formulario (Crear y Editar)
    const [formData, setFormData] = useState({
        cedula: '',
        nombre_apellido: '',
        salud: 'Empleado',
        area_adscrita_id: ''
    });
    const [formErrors, setFormErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);

    // Archivos nuevos (Crear / Editar)
    const [newPdfs, setNewPdfs] = useState([]);
    const [newPdfTipos, setNewPdfTipos] = useState({}); // { [index]: tipo_documento_id }
    const fileInputRef = useRef(null);

    // Archivos existentes (Editar)
    const [existingDocs, setExistingDocs] = useState([]);
    const [existingDocTipos, setExistingDocTipos] = useState({}); // { [docId]: tipo_documento_id }

    // Bloquear scroll de la página cuando algún modal esté abierto
    useEffect(() => {
        if (createModalOpen || editModalOpen || pdfModalOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [createModalOpen, editModalOpen, pdfModalOpen]);

    // Cargar datos desde la API
    const fetchDigitalizaciones = useCallback(async (page = 1) => {
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams({
                page: page,
                sort: 'id',
                direction: sortDirection
            });

            if (busqueda.trim()) {
                params.append('search_general', busqueda.trim());
            }

            if (areaFilter) {
                params.append('area_adscrita_id', areaFilter);
            }
            if (tipoUsuarioFilter) {
                params.append('tipo_usuario', tipoUsuarioFilter);
            }
            if (tipoDocumentoFilter) {
                params.append('tipo_documento_id', tipoDocumentoFilter);
            }
            if (fechaDesde) {
                params.append('fecha_desde', fechaDesde);
            }
            if (fechaHasta) {
                params.append('fecha_hasta', fechaHasta);
            }

            const response = await fetch(`/api/gestion-humana/digitalizacion_documentos?${params.toString()}`, {
                headers: {
                    'Accept': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });

            if (!response.ok) {
                if (response.status === 401) {
                    window.location.href = '/login?timeout=1';
                    return;
                }
                throw new Error(`Error en el servidor (${response.status})`);
            }

            const json = await response.json();
            const resData = json.data || {};
            const paginated = resData.digitalizaciones || {};

            setDigitalizaciones(paginated.data || []);
            setPagination({
                current_page: paginated.current_page || 1,
                last_page: paginated.last_page || 1,
                total: paginated.total || 0,
                from: paginated.from || 0,
                to: paginated.to || 0,
                per_page: paginated.per_page || 15
            });

            if (resData.areas_adscritas) setAreasAdscritas(resData.areas_adscritas);
            if (resData.tipo_documentos) setTiposDocumentos(resData.tipo_documentos);
            if (resData.permissions) setPermissions(resData.permissions);
        } catch (err) {
            console.error('Error fetching digitalizaciones:', err);
            setError(err.message || 'No se pudieron cargar los expedientes.');
        } finally {
            setLoading(false);
        }
    }, [busqueda, areaFilter, tipoUsuarioFilter, tipoDocumentoFilter, fechaDesde, fechaHasta, sortDirection]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchDigitalizaciones(1);
        }, 250);
        return () => clearTimeout(timer);
    }, [busqueda, areaFilter, tipoUsuarioFilter, tipoDocumentoFilter, fechaDesde, fechaHasta, sortDirection, fetchDigitalizaciones]);

    // Opciones para Select Filtrable: Áreas Adscritas
    const areasOptions = useMemo(() => {
        return areasAdscritas.map(a => ({
            id: a.id,
            label: a.area_adscrita,
            badge: 'Área'
        }));
    }, [areasAdscritas]);

    const tipoUsuarioOptions = useMemo(() => ([
        { id: 'Empleado', label: 'Empleado', badge: 'Tipo' },
        { id: 'Obrero', label: 'Obrero', badge: 'Tipo' },
        { id: 'Contratado', label: 'Contratado', badge: 'Tipo' },
        { id: 'Jubilado', label: 'Jubilado', badge: 'Tipo' },
    ]), []);

    const tipoDocumentoOptions = useMemo(() => {
        return tiposDocumentos.map(t => ({
            id: t.id,
            label: t.tipo_documento,
            badge: 'Doc'
        }));
    }, [tiposDocumentos]);

    const activeFiltersCount = useMemo(() => {
        let count = 0;
        if (areaFilter) count++;
        if (tipoUsuarioFilter) count++;
        if (tipoDocumentoFilter) count++;
        if (fechaDesde) count++;
        if (fechaHasta) count++;
        return count;
    }, [areaFilter, tipoUsuarioFilter, tipoDocumentoFilter, fechaDesde, fechaHasta]);

    const handleClearFilters = () => {
        setBusqueda('');
        setAreaFilter('');
        setTipoUsuarioFilter('');
        setTipoDocumentoFilter('');
        setFechaDesde('');
        setFechaHasta('');
    };

    const hasActiveFilters = Boolean(busqueda || activeFiltersCount > 0);

    // Selección múltiple
    const handleToggleSelect = (id) => {
        setSelectedIds(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
    };

    const handleToggleSelectAll = () => {
        if (selectedIds.length === digitalizaciones.length && digitalizaciones.length > 0) {
            setSelectedIds([]);
        } else {
            setSelectedIds(digitalizaciones.map(d => d.id));
        }
    };

    // Visor de PDF
    const openPdfViewer = (ruta, title) => {
        const fullUrl = ruta.startsWith('http') ? ruta : `/documentos_ogh/${ruta}`;
        setCurrentPdfUrl(fullUrl);
        setCurrentPdfTitle(title);
        setZoomLevel(100);
        setPdfModalOpen(true);
    };

    const zoomIn = () => setZoomLevel(prev => Math.min(200, prev + 25));
    const zoomOut = () => setZoomLevel(prev => Math.max(50, prev - 25));
    const resetZoom = () => setZoomLevel(100);

    // Gestión de archivos nuevos
    const handleFilesSelect = (files) => {
        if (!files || files.length === 0) return;
        const validPdfs = [];
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
                validPdfs.push(file);
            }
        }

        if (validPdfs.length === 0) {
            Swal.fire({
                icon: 'warning',
                title: 'Formato no válido',
                text: 'Solo se permiten archivos en formato PDF.',
                confirmButtonColor: '#1e3a8a'
            });
            return;
        }

        setNewPdfs(prev => {
            const updated = [...prev, ...validPdfs];
            // Asignar primer tipo de documento por defecto si existe
            const defaultTipoId = tiposDocumentos.length > 0 ? tiposDocumentos[0].id : '';
            setNewPdfTipos(tipoPrev => {
                const updatedTipos = { ...tipoPrev };
                for (let idx = prev.length; idx < updated.length; idx++) {
                    if (!updatedTipos[idx]) {
                        updatedTipos[idx] = defaultTipoId;
                    }
                }
                return updatedTipos;
            });
            return updated;
        });

        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleRemoveNewPdf = (index) => {
        setNewPdfs(prev => prev.filter((_, i) => i !== index));
        setNewPdfTipos(prev => {
            const updated = {};
            let newIdx = 0;
            for (let i = 0; i < newPdfs.length; i++) {
                if (i !== index) {
                    updated[newIdx] = prev[i];
                    newIdx++;
                }
            }
            return updated;
        });
    };

    // Abrir Modal de Creación
    const handleOpenCreateModal = () => {
        setFormData({
            cedula: '',
            nombre_apellido: '',
            salud: 'Empleado',
            area_adscrita_id: areasAdscritas.length > 0 ? areasAdscritas[0].id : ''
        });
        setNewPdfs([]);
        setNewPdfTipos({});
        setFormErrors({});
        setCreateModalOpen(true);
    };

    // Abrir Modal de Edición
    const handleOpenEditModal = (dato) => {
        setSelectedExpediente(dato);
        setFormData({
            cedula: dato.cedula || '',
            nombre_apellido: dato.nombre_apellido || '',
            salud: dato.salud || dato.tipo_usuario || 'Empleado',
            area_adscrita_id: dato.area_adscrita_id || (areasAdscritas.length > 0 ? areasAdscritas[0].id : '')
        });
        const docs = Array.isArray(dato.documentos) ? dato.documentos : [];
        setExistingDocs(docs);
        const docTipos = {};
        docs.forEach(doc => {
            docTipos[doc.id] = doc.tipo_documento_id || '';
        });
        setExistingDocTipos(docTipos);
        setNewPdfs([]);
        setNewPdfTipos({});
        setFormErrors({});
        setEditModalOpen(true);
    };

    // Enviar Creación de Expediente
    const handleCreateSubmit = async (e) => {
        e.preventDefault();
        setFormErrors({});

        if (!formData.cedula.trim() || !formData.nombre_apellido.trim()) {
            Swal.fire({
                icon: 'warning',
                title: 'Campos obligatorios',
                text: 'La cédula y los nombres/apellidos son obligatorios.',
                confirmButtonColor: '#1e3a8a'
            });
            return;
        }

        setSubmitting(true);
        try {
            const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
            const payload = new FormData();
            payload.append('cedula', formData.cedula.trim());
            payload.append('nombre_apellido', formData.nombre_apellido.trim());
            payload.append('salud', formData.salud);
            if (formData.area_adscrita_id) payload.append('area_adscrita_id', formData.area_adscrita_id);

            newPdfs.forEach((file, idx) => {
                payload.append('pdfs[]', file);
                const tId = newPdfTipos[idx] || (tiposDocumentos.length > 0 ? tiposDocumentos[0].id : '');
                if (tId) payload.append('tipo_documento_id[]', tId);
            });

            const res = await fetch('/gestion-humana/digitalizacion_documentos', {
                method: 'POST',
                headers: {
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': csrfToken || '',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: payload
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
                title: '¡Registrado!',
                text: 'Expediente digitalizado correctamente.',
                timer: 1800,
                showConfirmButton: false,
                customClass: { popup: 'rounded-2xl' }
            });

            setCreateModalOpen(false);
            fetchDigitalizaciones(1);
        } catch (err) {
            console.error('Error saving digitalizacion:', err);
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: err.message || 'No se pudo guardar el expediente.',
                confirmButtonColor: '#1e3a8a'
            });
        } finally {
            setSubmitting(false);
        }
    };

    // Enviar Edición de Expediente
    const handleEditSubmit = async (e) => {
        e.preventDefault();
        setFormErrors({});

        if (!formData.cedula.trim() || !formData.nombre_apellido.trim()) {
            Swal.fire({
                icon: 'warning',
                title: 'Campos requeridos',
                text: 'La cédula y los nombres/apellidos son obligatorios.',
                confirmButtonColor: '#1e3a8a'
            });
            return;
        }

        setSubmitting(true);
        try {
            const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
            const payload = new FormData();
            payload.append('_method', 'PUT');
            payload.append('cedula', formData.cedula.trim());
            payload.append('nombre_apellido', formData.nombre_apellido.trim());
            payload.append('salud', formData.salud);
            if (formData.area_adscrita_id) payload.append('area_adscrita_id', formData.area_adscrita_id);

            // Actualizar tipos de documentos existentes
            Object.keys(existingDocTipos).forEach(docId => {
                payload.append(`tipo_documento_existente[${docId}]`, existingDocTipos[docId]);
            });

            // Nuevos PDFs
            newPdfs.forEach((file, idx) => {
                payload.append('pdfs[]', file);
                const tId = newPdfTipos[idx] || (tiposDocumentos.length > 0 ? tiposDocumentos[0].id : '');
                if (tId) payload.append('tipo_documento_id[]', tId);
            });

            const res = await fetch(`/gestion-humana/digitalizacion_documentos/${selectedExpediente.id}`, {
                method: 'POST',
                headers: {
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': csrfToken || '',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: payload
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
                title: '¡Actualizado!',
                text: 'Expediente actualizado correctamente.',
                timer: 1800,
                showConfirmButton: false,
                customClass: { popup: 'rounded-2xl' }
            });

            setEditModalOpen(false);
            fetchDigitalizaciones(pagination.current_page);
        } catch (err) {
            console.error('Error updating digitalizacion:', err);
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: err.message || 'No se pudo actualizar el expediente.',
                confirmButtonColor: '#1e3a8a'
            });
        } finally {
            setSubmitting(false);
        }
    };

    // Eliminar un PDF individual dentro del Modal de Edición
    const handleDeleteSingleDoc = async (docId) => {
        const result = await Swal.fire({
            title: '¿Eliminar este PDF?',
            text: 'El archivo se borrará permanentemente del expediente.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Sí, eliminar archivo',
            cancelButtonText: 'Cancelar',
            customClass: { popup: 'rounded-2xl' }
        });

        if (!result.isConfirmed) return;

        try {
            const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
            const res = await fetch(`/gestion-humana/digitalizacion_documentos/documento/${docId}`, {
                method: 'DELETE',
                headers: {
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': csrfToken || '',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });

            if (!res.ok) throw new Error('Error al eliminar archivo');

            setExistingDocs(prev => prev.filter(d => d.id !== docId));
            setExistingDocTipos(prev => {
                const updated = { ...prev };
                delete updated[docId];
                return updated;
            });

            Swal.fire({
                icon: 'success',
                title: 'Eliminado',
                text: 'El archivo PDF fue eliminado.',
                timer: 1500,
                showConfirmButton: false
            });

            fetchDigitalizaciones(pagination.current_page);
        } catch (err) {
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: err.message || 'No se pudo eliminar el archivo.',
                confirmButtonColor: '#1e3a8a'
            });
        }
    };

    // Eliminar expediente completo
    const handleDelete = async (dato) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: `Se eliminará el expediente de ${dato.nombre_apellido} (C.I. ${dato.cedula}) y todos sus documentos asociados.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar',
            customClass: { popup: 'rounded-2xl' }
        });

        if (!result.isConfirmed) return;

        try {
            const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
            const res = await fetch(`/gestion-humana/digitalizacion_documentos/${dato.id}`, {
                method: 'DELETE',
                headers: {
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': token || '',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });

            if (!res.ok) throw new Error('Error al eliminar expediente.');

            Swal.fire({
                icon: 'success',
                title: 'Eliminado',
                text: 'El expediente fue eliminado correctamente.',
                timer: 1800,
                showConfirmButton: false,
                customClass: { popup: 'rounded-2xl' }
            });

            setSelectedIds(prev => prev.filter(id => id !== dato.id));
            fetchDigitalizaciones(pagination.current_page);
        } catch (err) {
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: err.message || 'No se pudo eliminar el expediente.',
                confirmButtonColor: '#1e3a8a'
            });
        }
    };

    // Eliminar seleccionados con contraseña
    const handleDeleteSelected = async () => {
        if (selectedIds.length === 0) return;

        const { value: password } = await Swal.fire({
            title: `¿Eliminar ${selectedIds.length} expediente(s) seleccionado(s)?`,
            text: 'Se eliminarán los expedientes y sus archivos PDF. Ingrese su contraseña de usuario para confirmar:',
            input: 'password',
            inputPlaceholder: 'Su contraseña de usuario...',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Sí, eliminar seleccionados',
            cancelButtonText: 'Cancelar',
            customClass: { popup: 'rounded-2xl' },
            preConfirm: (pwd) => {
                if (!pwd) Swal.showValidationMessage('Debe ingresar su contraseña.');
                return pwd;
            }
        });

        if (!password) return;

        const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
        try {
            Swal.fire({
                title: 'Eliminando expedientes seleccionados...',
                allowOutsideClick: false,
                didOpen: () => Swal.showLoading()
            });

            const res = await fetch('/gestion-humana/digitalizacion_documentos/destroy-multiple', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': token || '',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: JSON.stringify({ ids: selectedIds, password })
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Error al eliminar los registros.');

            Swal.fire({
                icon: 'success',
                title: 'Lote eliminado',
                text: data.message || 'Expedientes eliminados correctamente.',
                timer: 2000,
                showConfirmButton: false,
                customClass: { popup: 'rounded-2xl' }
            });

            setSelectedIds([]);
            fetchDigitalizaciones(pagination.current_page);
        } catch (err) {
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: err.message || 'No se pudo eliminar el lote.',
                confirmButtonColor: '#1e3a8a',
                customClass: { popup: 'rounded-2xl' }
            });
        }
    };

    // Eliminar todos los expedientes con contraseña
    const handleDeleteAll = async () => {
        const { value: password } = await Swal.fire({
            title: '⚠️ ¿ELIMINAR TODOS LOS EXPEDIENTES?',
            text: 'Esta acción eliminará todos los expedientes digitalizados y todos sus documentos PDF asociados. Ingrese su contraseña de confirmación:',
            input: 'password',
            inputPlaceholder: 'Su contraseña de usuario...',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Sí, eliminar TODO',
            cancelButtonText: 'Cancelar',
            customClass: { popup: 'rounded-2xl' },
            preConfirm: (pwd) => {
                if (!pwd) Swal.showValidationMessage('Debe ingresar su contraseña.');
                return pwd;
            }
        });

        if (!password) return;

        const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
        try {
            Swal.fire({
                title: 'Eliminando todos los expedientes...',
                allowOutsideClick: false,
                didOpen: () => Swal.showLoading()
            });

            const res = await fetch('/gestion-humana/digitalizacion_documentos/destroy-all', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': token || '',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: JSON.stringify({ password })
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Error al eliminar todos los expedientes.');

            Swal.fire({
                icon: 'success',
                title: 'Base de datos limpia',
                text: data.message || 'Todos los expedientes fueron eliminados correctamente.',
                timer: 2000,
                showConfirmButton: false,
                customClass: { popup: 'rounded-2xl' }
            });

            setSelectedIds([]);
            fetchDigitalizaciones(1);
        } catch (err) {
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: err.message || 'No se pudieron eliminar los expedientes.',
                confirmButtonColor: '#1e3a8a',
                customClass: { popup: 'rounded-2xl' }
            });
        }
    };

    return (
        <div className="w-full">
            {/* Barra de Filtros y Controles idéntica a Documentos / Inventario */}
            <div className="sticky top-0 z-30 px-6 mb-6">
                <div className="p-6 bg-white border border-white/20 backdrop-blur-md rounded-2xl shadow-sm">
                    <div className="flex flex-col gap-4">
                        {/* Fila Superior: Buscador + Botones de Acción */}
                        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3.5 sm:gap-4 pb-4 border-b border-gray-100">
                            {/* Buscador libre */}
                            <div className="relative flex-1 min-w-[260px] max-w-2xl">
                                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                    🔍
                                </span>
                                <input
                                    type="text"
                                    value={busqueda}
                                    onChange={(e) => setBusqueda(e.target.value)}
                                    placeholder="Buscar por cédula o nombre..."
                                    className="w-full pl-10 pr-10 py-2.5 bg-blue-100/70 border border-transparent rounded-xl text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all shadow-xs"
                                />
                                {busqueda && (
                                    <button
                                        type="button"
                                        onClick={() => setBusqueda('')}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 font-bold text-xs"
                                        title="Limpiar búsqueda"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>

                            {/* Botones de acción: Selección, Eliminación y Crear */}
                            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                                {permissions.can_destroy && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={handleDeleteSelected}
                                            disabled={selectedIds.length === 0}
                                            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold transition-all text-xs uppercase tracking-wider text-white shadow-md active:translate-y-0.5 ${
                                                selectedIds.length === 0
                                                    ? 'opacity-40 cursor-not-allowed bg-red-400'
                                                    : 'cursor-pointer hover:shadow-lg bg-red-600 hover:bg-red-700'
                                            }`}
                                        >
                                            <span>🗑️</span>
                                            <span>Eliminar Seleccionados {selectedIds.length > 0 && `(${selectedIds.length})`}</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={handleDeleteAll}
                                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold transition-all text-xs uppercase tracking-wider text-white shadow-md active:translate-y-0.5 cursor-pointer bg-slate-800 hover:bg-black"
                                        >
                                            <span>⚠️</span>
                                            <span>Eliminar Todo</span>
                                        </button>
                                    </>
                                )}

                                {permissions.can_create && (
                                    <button
                                        type="button"
                                        onClick={handleOpenCreateModal}
                                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold transition-all text-xs uppercase tracking-wider text-white shadow-md active:translate-y-0.5 cursor-pointer shrink-0"
                                        style={{
                                            background: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)',
                                            boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)'
                                        }}
                                    >
                                        <span>➕</span>
                                        <span>Subir Documento</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Fila de Control: Filtros Avanzados + Seleccionar Todo + Limpiar + Ordenar */}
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

                                {/* Botón Seleccionar Todo */}
                                {digitalizaciones.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={handleToggleSelectAll}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 shadow-xs cursor-pointer"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={selectedIds.length === digitalizaciones.length && digitalizaciones.length > 0}
                                            onChange={() => {}}
                                            className="w-3.5 h-3.5 text-blue-600 rounded cursor-pointer pointer-events-none"
                                        />
                                        <span>{selectedIds.length === digitalizaciones.length ? 'Deseleccionar todo' : 'Seleccionar todo'}</span>
                                    </button>
                                )}

                                {hasActiveFilters && (
                                    <button
                                        type="button"
                                        onClick={handleClearFilters}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 transition-colors cursor-pointer"
                                    >
                                        <span>✕</span>
                                        <span>Limpiar Filtros ({activeFiltersCount + (busqueda ? 1 : 0)})</span>
                                    </button>
                                )}

                                {/* Selector de ordenamiento */}
                                <div className="flex items-center gap-1.5 ml-1 sm:ml-2">
                                    <span className="text-xs text-slate-500 font-medium">Ordenar:</span>
                                    <button
                                        type="button"
                                        onClick={() => setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc')}
                                        className="px-2.5 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold transition-all cursor-pointer"
                                        title="Alternar orden ascendente / descendente"
                                    >
                                        {sortDirection === 'asc' ? 'Más antiguos ⬆️' : 'Más recientes ⬇️'}
                                    </button>
                                </div>
                            </div>

                            {/* Badges de filtros activos */}
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                {areaFilter && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Área: {areasOptions.find(a => String(a.id) === String(areaFilter))?.label || areaFilter}</span>
                                        <button type="button" onClick={() => setAreaFilter('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                                {tipoUsuarioFilter && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Tipo: {tipoUsuarioFilter}</span>
                                        <button type="button" onClick={() => setTipoUsuarioFilter('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                                {tipoDocumentoFilter && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Doc: {tipoDocumentoOptions.find(t => String(t.id) === String(tipoDocumentoFilter))?.label || tipoDocumentoFilter}</span>
                                        <button type="button" onClick={() => setTipoDocumentoFilter('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                                {fechaDesde && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Desde: {fechaDesde}</span>
                                        <button type="button" onClick={() => setFechaDesde('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                                {fechaHasta && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Hasta: {fechaHasta}</span>
                                        <button type="button" onClick={() => setFechaHasta('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Cajón colapsable de Filtros Avanzados */}
                        <div
                            className={`grid transition-all duration-500 ease-in-out ${
                                showAdvancedFilters
                                    ? 'grid-rows-[1fr] opacity-100 mt-1 visible'
                                    : 'grid-rows-[0fr] opacity-0 invisible mt-0 pointer-events-none'
                            }`}
                        >
                            <div className={`${showAdvancedFilters ? 'overflow-visible' : 'overflow-hidden'} transition-all duration-300`}>
                                <div className="p-5 bg-gradient-to-br from-blue-50/70 to-slate-50/90 rounded-2xl border border-blue-100 shadow-md relative z-40 overflow-visible">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                                        <div>
                                            <SearchableSelect
                                                label="Área Adscrita"
                                                icon="📂"
                                                options={areasOptions}
                                                value={areaFilter}
                                                onChange={(val) => setAreaFilter(val)}
                                                placeholder="Todas las áreas"
                                                allLabel="Todas las áreas"
                                            />
                                        </div>
                                        <div>
                                            <SearchableSelect
                                                label="Tipo de Usuario"
                                                icon="👤"
                                                options={tipoUsuarioOptions}
                                                value={tipoUsuarioFilter}
                                                onChange={(val) => setTipoUsuarioFilter(val)}
                                                placeholder="Todos los tipos"
                                                allLabel="Todos los tipos"
                                            />
                                        </div>
                                        <div>
                                            <SearchableSelect
                                                label="Tipo de Documento"
                                                icon="📄"
                                                options={tipoDocumentoOptions}
                                                value={tipoDocumentoFilter}
                                                onChange={(val) => setTipoDocumentoFilter(val)}
                                                placeholder="Todos los documentos"
                                                allLabel="Todos los documentos"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-blue-900 mb-1">
                                                📅 Fecha Desde
                                            </label>
                                            <input
                                                type="date"
                                                value={fechaDesde}
                                                onChange={(e) => setFechaDesde(e.target.value)}
                                                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 shadow-xs"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-blue-900 mb-1">
                                                📅 Fecha Hasta
                                            </label>
                                            <input
                                                type="date"
                                                value={fechaHasta}
                                                onChange={(e) => setFechaHasta(e.target.value)}
                                                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 shadow-xs"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Listado de Documentos en Tarjetas Glass */}
            <div className="px-6 mb-8">
                {loading && digitalizaciones.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 bg-white/60 backdrop-blur-md rounded-2xl border border-blue-100 shadow-sm animate-pulse">
                        <div className="w-10 h-10 border-4 border-blue-900 border-t-transparent rounded-full animate-spin mb-3"></div>
                        <p className="text-sm font-semibold text-slate-700">Cargando documentos digitalizados...</p>
                    </div>
                ) : error ? (
                    <div className="p-6 text-center bg-red-50 border border-red-200 rounded-2xl shadow-sm">
                        <p className="text-sm font-semibold text-red-600 mb-2">{error}</p>
                        <button
                            type="button"
                            onClick={() => fetchDigitalizaciones(pagination.current_page)}
                            className="px-4 py-2 text-xs font-bold text-white bg-red-600 rounded-xl hover:bg-red-700 cursor-pointer"
                        >
                            Reintentar
                        </button>
                    </div>
                ) : digitalizaciones.length === 0 ? (
                    <div className="p-12 text-center bg-white border border-slate-200 rounded-2xl shadow-sm">
                        <div className="w-16 h-16 mx-auto mb-3 text-4xl">📂</div>
                        <h3 className="text-base font-bold text-slate-800">No hay documentos digitalizados</h3>
                        <p className="text-xs text-slate-500 mt-1">No se encontraron expedientes con los filtros aplicados.</p>
                        {permissions.can_create && (
                            <button
                                type="button"
                                onClick={handleOpenCreateModal}
                                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl font-bold bg-blue-900 text-white text-xs hover:bg-blue-800 transition-all"
                            >
                                <span>➕</span>
                                <span>Subir Primer Documento</span>
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="space-y-4">
                        {digitalizaciones.map((dato) => {
                            const docs = Array.isArray(dato.documentos) ? dato.documentos : [];
                            const isSelected = selectedIds.includes(dato.id);

                            return (
                                <div
                                    key={dato.id}
                                    className={`bg-white border rounded-2xl p-6 hover:scale-[1.01] transition-transform shadow-xs relative ${
                                        isSelected ? 'border-blue-500 ring-2 ring-blue-400/20 bg-blue-50/20' : 'border-white/20'
                                    }`}
                                >
                                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
                                        {/* Columna 1: Checkbox + Cédula y Nombre */}
                                        <div className="flex items-start gap-3 text-center lg:text-left">
                                            <input
                                                type="checkbox"
                                                checked={isSelected}
                                                onChange={() => handleToggleSelect(dato.id)}
                                                className="w-4 h-4 mt-1 text-blue-600 rounded border-slate-300 cursor-pointer shrink-0"
                                                title="Seleccionar este expediente"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <p className="mb-1 text-xs font-semibold text-blue-900">👤 Cédula</p>
                                                <p className="font-mono text-lg font-bold text-slate-900">{dato.cedula}</p>
                                                <p className="mt-2 mb-1 text-xs font-semibold text-blue-900">📝 Nombre</p>
                                                <p className="max-w-xs text-sm font-semibold text-slate-800 truncate" title={dato.nombre_apellido}>
                                                    {dato.nombre_apellido}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Columna 2: Tipo de Usuario y Área Adscrita */}
                                        <div className="text-center lg:text-left">
                                            <p className="mb-1 text-xs font-semibold text-blue-900">🚻 Tipo de Usuario</p>
                                            <span className="inline-flex items-center px-3 py-1 text-xs font-semibold text-blue-800 bg-blue-100 rounded-full">
                                                {dato.salud || dato.tipo_usuario || 'Personal'}
                                            </span>
                                            <p className="mt-2 mb-1 text-xs font-semibold text-blue-900">📂 Área Adscrita</p>
                                            <span className="text-sm font-medium text-slate-700">
                                                {dato.area_adscrita?.area_adscrita || 'Sin área asignada'}
                                            </span>
                                        </div>

                                        {/* Columna 3: Miniaturas PDF y Opciones */}
                                        <div className="text-center lg:text-right">
                                            <p className="mb-1 text-xs font-semibold text-blue-900">
                                                📄 Documentos ({docs.length})
                                            </p>

                                            <div className="flex flex-wrap justify-center lg:justify-end gap-2 mb-3">
                                                {docs.length > 0 ? (
                                                    docs.map((doc, idx) => (
                                                        <div
                                                            key={doc.id || idx}
                                                            onClick={() => openPdfViewer(doc.ruta, `${doc.nombre_archivo || 'Documento'} - ${dato.nombre_apellido}`)}
                                                            className="relative flex flex-col items-center justify-center w-20 p-2 border-2 border-red-200 rounded-lg cursor-pointer bg-red-50 hover:border-red-400 hover:scale-105 transition-all shadow-xs"
                                                            title={doc.nombre_archivo || doc.ruta}
                                                        >
                                                            <svg className="w-6 h-6 text-red-600" viewBox="0 0 24 24" fill="currentColor">
                                                                <path d="M20 2H8a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm-8.5 7.5c0 .828-.672 1.5-1.5 1.5H9v2H7.5V7H10c.828 0 1.5.672 1.5 1.5v1zm5 2c0 .828-.672 1.5-1.5 1.5h-2.5V7H15c.828 0 1.5.672 1.5 1.5v3zm4-3H19v1h1.5V11H19v2h-1.5V7h3v1.5zM9 9.5h1v-1H9v1zM4 6H2v14a2 2 0 0 0 2 2h14v-2H4V6zm10 5.5h1v-3h-1v3z"/>
                                                            </svg>
                                                            <span className="absolute flex items-center justify-center w-5 h-5 text-[10px] font-bold text-white bg-blue-600 rounded-full -top-2 -right-2">
                                                                {idx + 1}
                                                            </span>
                                                            <span className="mt-1 text-[8px] font-semibold text-red-700 text-center leading-tight line-clamp-2 w-full">
                                                                {doc.tipo_documento?.tipo_documento || 'PDF'}
                                                            </span>
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="flex items-center justify-center w-12 h-14 bg-gray-100 border-2 border-gray-200 rounded-lg">
                                                        <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                                                            <polyline points="14 2 14 8 20 8"/>
                                                        </svg>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Opciones */}
                                            <p className="mb-1 text-xs font-semibold text-blue-900">⚙️ Opciones</p>
                                            <div className="flex flex-wrap justify-center lg:justify-end gap-2">
                                                {permissions.can_edit && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenEditModal(dato)}
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold bg-green-600 text-white hover:bg-green-700 text-xs transition-colors cursor-pointer"
                                                    >
                                                        <span>✏️</span>
                                                        <span>Editar</span>
                                                    </button>
                                                )}

                                                {permissions.can_destroy && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(dato)}
                                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-semibold bg-red-600 text-white hover:bg-red-700 text-xs transition-colors cursor-pointer"
                                                    >
                                                        <span>🗑️</span>
                                                        <span>Eliminar</span>
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Paginación */}
                {pagination.total > 0 && (
                    <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
                        <div className="text-xs font-semibold text-slate-600">
                            Mostrando {digitalizaciones.length} de {pagination.total} expediente(s)
                            {pagination.last_page > 1 && ` (Página ${pagination.current_page} de ${pagination.last_page})`}
                        </div>

                        {pagination.last_page > 1 && (
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => fetchDigitalizaciones(pagination.current_page - 1)}
                                    disabled={pagination.current_page <= 1 || loading}
                                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                                        pagination.current_page <= 1 || loading
                                            ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                                            : 'bg-white text-slate-700 hover:bg-blue-50 border border-slate-200 cursor-pointer'
                                    }`}
                                >
                                    ◀ Anterior
                                </button>

                                {Array.from({ length: Math.min(5, pagination.last_page) }, (_, i) => {
                                    let pageNum;
                                    if (pagination.last_page <= 5) {
                                        pageNum = i + 1;
                                    } else if (pagination.current_page <= 3) {
                                        pageNum = i + 1;
                                    } else if (pagination.current_page >= pagination.last_page - 2) {
                                        pageNum = pagination.last_page - 4 + i;
                                    } else {
                                        pageNum = pagination.current_page - 2 + i;
                                    }

                                    return (
                                        <button
                                            key={pageNum}
                                            type="button"
                                            onClick={() => fetchDigitalizaciones(pageNum)}
                                            disabled={loading}
                                            className={`w-8 h-8 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                                pagination.current_page === pageNum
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
                                    onClick={() => fetchDigitalizaciones(pagination.current_page + 1)}
                                    disabled={pagination.current_page >= pagination.last_page || loading}
                                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                                        pagination.current_page >= pagination.last_page || loading
                                            ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                                            : 'bg-white text-slate-700 hover:bg-blue-50 border border-slate-200 cursor-pointer'
                                    }`}
                                >
                                    Siguiente ▶
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* MODAL CREAR EXPEDIENTE DIGITALIZADO */}
            {createModalOpen && createPortal(
                <div
                    className="fixed inset-0 z-[99999999] flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-md animate-modal-backdrop overflow-y-auto"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !submitting) setCreateModalOpen(false);
                    }}
                >
                    <div
                        className="modal-content animate-modal-expand bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden my-8"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Cabecera */}
                        <div
                            className="p-5 sm:p-6 text-white rounded-t-3xl flex items-center justify-between"
                            style={{ background: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)' }}
                        >
                            <div>
                                <h3 className="text-lg sm:text-xl font-black tracking-tight">
                                    Subir Documento / Expediente
                                </h3>
                                <p className="text-xs text-blue-100 mt-0.5">
                                    Registra los datos del personal y anexa los archivos PDF correspondientes
                                </p>
                            </div>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => setCreateModalOpen(false)}
                                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white font-bold grid place-items-center text-sm transition-all cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Formulario */}
                        <form onSubmit={handleCreateSubmit} className="p-6 sm:p-8 space-y-6 max-h-[80vh] overflow-y-auto">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Cédula */}
                                <div>
                                    <label className="block text-xs font-bold text-blue-900 mb-1.5">
                                        👤 Cédula de Identidad <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.cedula}
                                        onChange={(e) => setFormData(prev => ({ ...prev, cedula: e.target.value }))}
                                        placeholder="Ej: V-12345678"
                                        className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border bg-blue-100/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 transition-all border-white/20"
                                        required
                                        disabled={submitting}
                                    />
                                    {formErrors.cedula && (
                                        <p className="text-[11px] text-red-500 mt-1">{formErrors.cedula[0]}</p>
                                    )}
                                </div>

                                {/* Nombres y Apellidos */}
                                <div>
                                    <label className="block text-xs font-bold text-blue-900 mb-1.5">
                                        📝 Nombres y Apellidos <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.nombre_apellido}
                                        onChange={(e) => setFormData(prev => ({ ...prev, nombre_apellido: e.target.value }))}
                                        placeholder="Ej: Juan Pérez"
                                        className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border bg-blue-100/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 transition-all border-white/20"
                                        required
                                        disabled={submitting}
                                    />
                                    {formErrors.nombre_apellido && (
                                        <p className="text-[11px] text-red-500 mt-1">{formErrors.nombre_apellido[0]}</p>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Tipo de Usuario */}
                                <div>
                                    <label className="block text-xs font-bold text-blue-900 mb-1.5">
                                        🚻 Tipo de Usuario <span className="text-red-500">*</span>
                                    </label>
                                    <select
                                        value={formData.salud}
                                        onChange={(e) => setFormData(prev => ({ ...prev, salud: e.target.value }))}
                                        className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border bg-blue-100/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 transition-all border-white/20"
                                        required
                                        disabled={submitting}
                                    >
                                        <option value="Empleado">Empleado</option>
                                        <option value="Obrero">Obrero</option>
                                        <option value="Contratado">Contratado</option>
                                        <option value="Jubilado">Jubilado</option>
                                    </select>
                                </div>

                                {/* Área Adscrita */}
                                <div>
                                    <label className="block text-xs font-bold text-blue-900 mb-1.5">
                                        📂 Área Adscrita
                                    </label>
                                    <select
                                        value={formData.area_adscrita_id}
                                        onChange={(e) => setFormData(prev => ({ ...prev, area_adscrita_id: e.target.value }))}
                                        className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border bg-blue-100/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 transition-all border-white/20"
                                        disabled={submitting}
                                    >
                                        <option value="">Seleccione un área...</option>
                                        {areasAdscritas.map(a => (
                                            <option key={a.id} value={a.id}>{a.area_adscrita}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Carga de Archivos PDF (Idéntico a Documentos) */}
                            <div>
                                <label className="block text-xs font-bold text-blue-900 mb-2">
                                    📎 Documentos PDF del Expediente
                                </label>

                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                    {/* Zona de Drop / Clic */}
                                    <div
                                        onClick={() => fileInputRef.current?.click()}
                                        className="border-2 border-dashed border-blue-200 hover:border-blue-600 rounded-2xl p-6 text-center cursor-pointer transition-all bg-blue-50/40 hover:bg-blue-50/70 flex flex-col items-center justify-center min-h-[160px]"
                                    >
                                        <div className="text-3xl mb-1">📄</div>
                                        <p className="text-xs font-bold text-slate-800">Seleccionar PDFs</p>
                                        <p className="text-[11px] text-slate-400 mt-1">Arrastra PDFs aquí o haz clic para buscar</p>
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept=".pdf,application/pdf"
                                            multiple
                                            onChange={(e) => handleFilesSelect(e.target.files)}
                                            className="hidden"
                                        />
                                    </div>

                                    {/* Lista de PDFs nuevos con selector de Tipo de Documento */}
                                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 min-h-[160px] flex flex-col justify-between">
                                        {newPdfs.length === 0 ? (
                                            <div className="flex flex-col items-center justify-center h-full py-6 text-center text-slate-400">
                                                <span className="text-2xl mb-1">📂</span>
                                                <p className="text-xs">No hay archivos PDF seleccionados aún</p>
                                            </div>
                                        ) : (
                                            <div className="space-y-3 max-h-52 overflow-y-auto pr-1">
                                                {newPdfs.map((file, idx) => (
                                                    <div key={idx} className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-xs flex flex-col gap-1.5">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <div className="flex items-center gap-2 min-w-0">
                                                                <span className="text-red-600 text-xs font-bold shrink-0">PDF</span>
                                                                <span className="text-xs font-semibold text-slate-800 truncate" title={file.name}>
                                                                    {file.name}
                                                                </span>
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRemoveNewPdf(idx)}
                                                                className="text-red-500 hover:text-red-700 text-xs font-bold px-1.5 py-0.5 rounded-md hover:bg-red-50 cursor-pointer"
                                                                title="Quitar este archivo"
                                                            >
                                                                ✕
                                                            </button>
                                                        </div>

                                                        {/* Selector de Tipo de Documento */}
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="text-[10px] font-bold text-slate-500 shrink-0">Tipo:</span>
                                                            <select
                                                                value={newPdfTipos[idx] || ''}
                                                                onChange={(e) => setNewPdfTipos(prev => ({ ...prev, [idx]: e.target.value }))}
                                                                className="w-full text-[11px] font-semibold bg-blue-50/70 border border-slate-200 rounded-lg px-2 py-1 focus:ring-1 focus:ring-blue-600"
                                                                required
                                                            >
                                                                {tiposDocumentos.map(t => (
                                                                    <option key={t.id} value={t.id}>{t.tipo_documento}</option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Botones de acción */}
                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                                <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => setCreateModalOpen(false)}
                                    className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold transition-all text-xs uppercase tracking-wider text-white shadow-md active:translate-y-0.5 cursor-pointer disabled:opacity-50"
                                    style={{ background: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)' }}
                                >
                                    {submitting ? (
                                        <>
                                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                            <span>Guardando...</span>
                                        </>
                                    ) : (
                                        <span>Guardar Expediente</span>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL EDITAR EXPEDIENTE DIGITALIZADO */}
            {editModalOpen && createPortal(
                <div
                    className="fixed inset-0 z-[99999999] flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-md animate-modal-backdrop overflow-y-auto"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !submitting) setEditModalOpen(false);
                    }}
                >
                    <div
                        className="modal-content animate-modal-expand bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden my-8"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Cabecera */}
                        <div
                            className="p-5 sm:p-6 text-white rounded-t-3xl flex items-center justify-between"
                            style={{ background: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)' }}
                        >
                            <div>
                                <h3 className="text-lg sm:text-xl font-black tracking-tight">
                                    Editar Expediente Digitalizado
                                </h3>
                                <p className="text-xs text-blue-100 mt-0.5">
                                    Modificando expediente #{selectedExpediente?.id} - {selectedExpediente?.nombre_apellido}
                                </p>
                            </div>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => setEditModalOpen(false)}
                                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white font-bold grid place-items-center text-sm transition-all cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Formulario de Edición */}
                        <form onSubmit={handleEditSubmit} className="p-6 sm:p-8 space-y-6 max-h-[80vh] overflow-y-auto">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Cédula */}
                                <div>
                                    <label className="block text-xs font-bold text-blue-900 mb-1.5">
                                        👤 Cédula de Identidad <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.cedula}
                                        onChange={(e) => setFormData(prev => ({ ...prev, cedula: e.target.value }))}
                                        className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border bg-blue-100/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 transition-all border-white/20"
                                        required
                                        disabled={submitting}
                                    />
                                    {formErrors.cedula && (
                                        <p className="text-[11px] text-red-500 mt-1">{formErrors.cedula[0]}</p>
                                    )}
                                </div>

                                {/* Nombres y Apellidos */}
                                <div>
                                    <label className="block text-xs font-bold text-blue-900 mb-1.5">
                                        📝 Nombres y Apellidos <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.nombre_apellido}
                                        onChange={(e) => setFormData(prev => ({ ...prev, nombre_apellido: e.target.value }))}
                                        className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border bg-blue-100/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 transition-all border-white/20"
                                        required
                                        disabled={submitting}
                                    />
                                    {formErrors.nombre_apellido && (
                                        <p className="text-[11px] text-red-500 mt-1">{formErrors.nombre_apellido[0]}</p>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Tipo de Usuario */}
                                <div>
                                    <label className="block text-xs font-bold text-blue-900 mb-1.5">
                                        🚻 Tipo de Usuario <span className="text-red-500">*</span>
                                    </label>
                                    <select
                                        value={formData.salud}
                                        onChange={(e) => setFormData(prev => ({ ...prev, salud: e.target.value }))}
                                        className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border bg-blue-100/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 transition-all border-white/20"
                                        required
                                        disabled={submitting}
                                    >
                                        <option value="Empleado">Empleado</option>
                                        <option value="Obrero">Obrero</option>
                                        <option value="Contratado">Contratado</option>
                                        <option value="Jubilado">Jubilado</option>
                                    </select>
                                </div>

                                {/* Área Adscrita */}
                                <div>
                                    <label className="block text-xs font-bold text-blue-900 mb-1.5">
                                        📂 Área Adscrita
                                    </label>
                                    <select
                                        value={formData.area_adscrita_id}
                                        onChange={(e) => setFormData(prev => ({ ...prev, area_adscrita_id: e.target.value }))}
                                        className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border bg-blue-100/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 transition-all border-white/20"
                                        disabled={submitting}
                                    >
                                        <option value="">Seleccione un área...</option>
                                        {areasAdscritas.map(a => (
                                            <option key={a.id} value={a.id}>{a.area_adscrita}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Documentos Existentes */}
                            {existingDocs.length > 0 && (
                                <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl">
                                    <h4 className="text-xs font-bold text-blue-900 uppercase tracking-wider mb-3">
                                        📄 Documentos Registrados Actualmente ({existingDocs.length})
                                    </h4>
                                    <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                                        {existingDocs.map((doc) => (
                                            <div key={doc.id} className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between gap-3">
                                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                                    <span className="text-red-600 text-sm font-bold shrink-0">PDF</span>
                                                    <span className="text-xs font-semibold text-slate-800 truncate" title={doc.nombre_archivo}>
                                                        {doc.nombre_archivo}
                                                    </span>
                                                </div>

                                                <div className="flex items-center gap-2 shrink-0">
                                                    <select
                                                        value={existingDocTipos[doc.id] || ''}
                                                        onChange={(e) => setExistingDocTipos(prev => ({ ...prev, [doc.id]: e.target.value }))}
                                                        className="text-[11px] font-semibold bg-blue-50/70 border border-slate-200 rounded-lg px-2.5 py-1 focus:ring-1 focus:ring-blue-600"
                                                    >
                                                        {tiposDocumentos.map(t => (
                                                            <option key={t.id} value={t.id}>{t.tipo_documento}</option>
                                                        ))}
                                                    </select>

                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteSingleDoc(doc.id)}
                                                        className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg text-xs font-bold cursor-pointer"
                                                        title="Eliminar este archivo del expediente"
                                                    >
                                                        🗑️
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Añadir Nuevos Archivos PDF */}
                            <div>
                                <label className="block text-xs font-bold text-blue-900 mb-2">
                                    ➕ Anexar Más Archivos PDF
                                </label>

                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                    <div
                                        onClick={() => fileInputRef.current?.click()}
                                        className="border-2 border-dashed border-blue-200 hover:border-blue-600 rounded-2xl p-6 text-center cursor-pointer transition-all bg-blue-50/40 hover:bg-blue-50/70 flex flex-col items-center justify-center min-h-[140px]"
                                    >
                                        <div className="text-2xl mb-1">📄</div>
                                        <p className="text-xs font-bold text-slate-800">Seleccionar nuevos PDFs</p>
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept=".pdf,application/pdf"
                                            multiple
                                            onChange={(e) => handleFilesSelect(e.target.files)}
                                            className="hidden"
                                        />
                                    </div>

                                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 min-h-[140px]">
                                        {newPdfs.length === 0 ? (
                                            <p className="text-xs text-slate-400 text-center py-6">No hay nuevos PDFs seleccionados</p>
                                        ) : (
                                            <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                                                {newPdfs.map((file, idx) => (
                                                    <div key={idx} className="bg-white p-2 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between gap-2">
                                                        <span className="text-xs font-semibold text-slate-800 truncate" title={file.name}>
                                                            {file.name}
                                                        </span>
                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                            <select
                                                                value={newPdfTipos[idx] || ''}
                                                                onChange={(e) => setNewPdfTipos(prev => ({ ...prev, [idx]: e.target.value }))}
                                                                className="text-[10px] font-semibold bg-blue-50/70 border border-slate-200 rounded-lg px-2 py-0.5"
                                                            >
                                                                {tiposDocumentos.map(t => (
                                                                    <option key={t.id} value={t.id}>{t.tipo_documento}</option>
                                                                ))}
                                                            </select>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRemoveNewPdf(idx)}
                                                                className="text-red-500 hover:text-red-700 text-xs font-bold px-1"
                                                            >
                                                                ✕
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Botones de acción */}
                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                                <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => setEditModalOpen(false)}
                                    className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold transition-all text-xs uppercase tracking-wider text-white shadow-md active:translate-y-0.5 cursor-pointer disabled:opacity-50"
                                    style={{ background: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)' }}
                                >
                                    {submitting ? (
                                        <>
                                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                            <span>Guardando...</span>
                                        </>
                                    ) : (
                                        <span>Guardar Cambios</span>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL VISOR DE PDF INTERACTIVO */}
            {pdfModalOpen && createPortal(
                <div className="fixed inset-0 z-[99999999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-modal-backdrop">
                    <div className="relative w-full max-w-5xl overflow-hidden bg-white shadow-2xl rounded-2xl max-h-[92vh] flex flex-col animate-modal-expand">
                        {/* Cabecera del Visor */}
                        <div className="flex items-center justify-between px-5 py-3.5 bg-blue-900 text-white">
                            <h3 className="text-sm font-bold truncate max-w-lg">{currentPdfTitle || 'Vista Previa del Documento'}</h3>
                            <div className="flex items-center gap-3">
                                {/* Controles de Zoom */}
                                <div className="flex items-center gap-1.5 bg-white/10 px-2 py-1 rounded-xl">
                                    <button
                                        type="button"
                                        onClick={zoomOut}
                                        className="w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 text-white font-bold text-sm flex items-center justify-center cursor-pointer"
                                        title="Disminuir"
                                    >
                                        −
                                    </button>
                                    <span className="text-xs font-semibold px-2 min-w-[45px] text-center">{zoomLevel}%</span>
                                    <button
                                        type="button"
                                        onClick={zoomIn}
                                        className="w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 text-white font-bold text-sm flex items-center justify-center cursor-pointer"
                                        title="Ampliar"
                                    >
                                        +
                                    </button>
                                    <button
                                        type="button"
                                        onClick={resetZoom}
                                        className="w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 text-white font-bold text-xs flex items-center justify-center cursor-pointer"
                                        title="Restablecer"
                                    >
                                        ⟳
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setPdfModalOpen(false)}
                                    className="text-white hover:text-slate-300 font-bold text-lg p-1 cursor-pointer"
                                >
                                    ✕
                                </button>
                            </div>
                        </div>

                        {/* Iframe del PDF con zoom */}
                        <div className="p-4 bg-slate-100 flex-1 overflow-auto flex items-center justify-center min-h-[60vh]">
                            <iframe
                                src={currentPdfUrl}
                                title={currentPdfTitle}
                                className="w-full bg-white shadow-md rounded-xl border border-slate-300"
                                style={{
                                    height: '75vh',
                                    transform: `scale(${zoomLevel / 100})`,
                                    transformOrigin: 'top center',
                                    transition: 'transform 0.2s ease'
                                }}
                            />
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
