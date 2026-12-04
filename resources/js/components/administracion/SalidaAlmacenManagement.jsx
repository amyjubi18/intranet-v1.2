import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import Swal from 'sweetalert2';
import { downloadWithProgress } from '../../utils/downloadWithProgress';
import SearchableSelect from '../ui/SearchableSelect';
import Pagination from '../ui/Pagination';

export default function SalidaAlmacenManagement() {
    // Datos principales
    const [salidas, setSalidas] = useState([]);
    const [pagination, setPagination] = useState({
        current_page: 1,
        last_page: 1,
        total: 0,
        per_page: 10
    });
    const [metrics, setMetrics] = useState({
        totalSalidas: 0,
        totalSalidasRegistradas: 0,
        salidasEsteMes: 0,
        totalItemsSalidos: 0,
        salidasBajoStock: 0,
        ultimasFechasSalida: 'N/A'
    });
    const [catalogs, setCatalogs] = useState({
        cartuchos: [],
        colores: [],
        impresoras: [],
        fabricantes: [],
        gerencias: [],
        areas: [],
        almacenamientos: [],
        distribuciones: []
    });
    const [permissions, setPermissions] = useState({
        can_create: true,
        can_edit: true,
        can_destroy: true
    });

    // Estados de carga y error
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Selección múltiple
    const [selectedIds, setSelectedIds] = useState([]);

    // Filtros
    const [search, setSearch] = useState('');
    const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
    const [drawerOverflowVisible, setDrawerOverflowVisible] = useState(false);
    const [filterCartucho, setFilterCartucho] = useState('');
    const [filterColore, setFilterColore] = useState('');
    const [filterImpresora, setFilterImpresora] = useState('');
    const [filterFabricante, setFilterFabricante] = useState('');
    const [filterGerencia, setFilterGerencia] = useState('');
    const [filterArea, setFilterArea] = useState('');
    const [fechaDesde, setFechaDesde] = useState('');
    const [fechaHasta, setFechaHasta] = useState('');
    const [fechaIngresoDesde, setFechaIngresoDesde] = useState('');
    const [fechaIngresoHasta, setFechaIngresoHasta] = useState('');

    // Estado del modal Crear / Editar
    const [modalOpen, setModalOpen] = useState(false);
    const [modalMode, setModalMode] = useState('create'); // 'create' | 'edit'
    const [selectedSalida, setSelectedSalida] = useState(null);
    const [formData, setFormData] = useState({
        fecha_salida: new Date().toISOString().split('T')[0],
        almacenamiento_impresora_id: '',
        distribucion_almacenamiento_impresora_id: '',
        cantidad: 1,
        ajuste_inventario: ''
    });
    const [formErrors, setFormErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);

    // Bloquear scroll al abrir modal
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

    // Permitir overflow-visible en el acordeón solo cuando terminó de abrirse para que SearchableSelect no se recorte
    useEffect(() => {
        if (showAdvancedFilters) {
            const timer = setTimeout(() => setDrawerOverflowVisible(true), 350);
            return () => clearTimeout(timer);
        } else {
            setDrawerOverflowVisible(false);
        }
    }, [showAdvancedFilters]);

    // Conteo de filtros activos
    const activeFiltersCount = useMemo(() => {
        let count = 0;
        if (search.trim()) count++;
        if (filterCartucho) count++;
        if (filterColore) count++;
        if (filterImpresora) count++;
        if (filterFabricante) count++;
        if (filterGerencia) count++;
        if (filterArea) count++;
        if (fechaDesde || fechaHasta) count++;
        if (fechaIngresoDesde || fechaIngresoHasta) count++;
        return count;
    }, [search, filterCartucho, filterColore, filterImpresora, filterFabricante, filterGerencia, filterArea, fechaDesde, fechaHasta, fechaIngresoDesde, fechaIngresoHasta]);

    // Opciones dinámicas de áreas y gerencias casadas en filtros
    const filterAreasOptions = useMemo(() => {
        let list = catalogs.areas || [];
        if (filterGerencia) {
            const currentGer = (catalogs.gerencias || []).find(g => String(g.id) === String(filterGerencia));
            if (currentGer && currentGer.area_id) {
                list = list.filter(a => String(a.id) === String(currentGer.area_id));
            }
        }
        return list.map(a => ({ id: a.id, label: a.area })).sort((a, b) => a.label.localeCompare(b.label));
    }, [catalogs.areas, catalogs.gerencias, filterGerencia]);

    const filterGerenciasOptions = useMemo(() => {
        let list = catalogs.gerencias || [];
        if (filterArea) {
            list = list.filter(g => String(g.area_id) === String(filterArea));
        }
        return list.map(g => ({
            id: g.id,
            label: `${g.gerencia} (${g.area?.area || 'Sin Área'})`
        })).sort((a, b) => a.label.localeCompare(b.label));
    }, [catalogs.gerencias, filterArea]);

    // Handlers de filtros casados para evitar combinaciones inconsistentes
    const handleFilterGerenciaChange = (val) => {
        setFilterGerencia(val);
        if (val && filterArea) {
            const ger = (catalogs.gerencias || []).find(g => String(g.id) === String(val));
            if (ger && ger.area_id && String(ger.area_id) !== String(filterArea)) {
                setFilterArea('');
            }
        }
    };

    const handleFilterAreaChange = (val) => {
        setFilterArea(val);
        if (val && filterGerencia) {
            const ger = (catalogs.gerencias || []).find(g => String(g.id) === String(filterGerencia));
            if (ger && String(ger.area_id) !== String(val)) {
                setFilterGerencia('');
            }
        }
    };

    const handleFilterImpresoraChange = (val) => {
        setFilterImpresora(val);
        if (val && filterCartucho) {
            const cart = (catalogs.cartuchos || []).find(c => String(c.id) === String(filterCartucho));
            if (cart && String(cart.impresora_id) !== String(val)) {
                setFilterCartucho('');
            }
        }
    };

    // Opciones de consumibles filtrados por impresora
    const filterCartuchosOptions = useMemo(() => {
        let list = catalogs.cartuchos || [];
        if (filterImpresora) {
            list = list.filter(c => String(c.impresora_id) === String(filterImpresora));
        }
        return list.map(c => ({
            id: c.id,
            label: `${c.cartucho} (${c.colore?.colore || 'N/A'})`
        })).sort((a, b) => a.label.localeCompare(b.label));
    }, [catalogs.cartuchos, filterImpresora]);

    // Opciones de almacenamiento para el modal
    const modalAlmacenamientoOptions = useMemo(() => {
        return (catalogs.almacenamientos || []).map(item => {
            const printerName = item.impresoras?.impresora || 'Impresora';
            const cartName = item.cartuchos?.cartucho || 'Consumible';
            const colName = item.colores?.colore || 'Color';
            return {
                id: item.id,
                label: `${printerName} — ${cartName} (${colName})`,
                badge: `Disp: ${item.unidades_disponibles}`,
                badgeClass: item.unidades_disponibles > 5 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
            };
        });
    }, [catalogs.almacenamientos]);

    // Detalle del almacenamiento seleccionado actualmente en el modal
    const selectedAlmacenItem = useMemo(() => {
        if (!formData.almacenamiento_impresora_id) return null;
        return (catalogs.almacenamientos || []).find(a => String(a.id) === String(formData.almacenamiento_impresora_id));
    }, [catalogs.almacenamientos, formData.almacenamiento_impresora_id]);

    // Opciones de distribuciones para el modal: CASADAS CON EL ALMACENAMIENTO SELECCIONADO
    const modalDistribucionesOptions = useMemo(() => {
        if (!formData.almacenamiento_impresora_id || !selectedAlmacenItem) return [];

        const impName = selectedAlmacenItem.impresoras?.impresora || '';
        const cartName = selectedAlmacenItem.cartuchos?.cartucho || '';
        const colName = selectedAlmacenItem.colores?.colore || '';

        const matching = (catalogs.distribuciones || []).filter(dist => {
            const dAlm = dist.almacenamiento_impresora;
            if (!dAlm) return true;
            if (dist.almacenamiento_impresora_id && String(dist.almacenamiento_impresora_id) === String(formData.almacenamiento_impresora_id)) {
                return true;
            }
            const dImpName = dAlm.impresoras?.impresora || '';
            const dCartName = dAlm.cartuchos?.cartucho || '';
            const dColName = dAlm.colores?.colore || '';

            return (
                (!impName || dImpName === impName) &&
                (!cartName || dCartName === cartName) &&
                (!colName || dColName === colName)
            );
        });

        const listToUse = matching.length > 0 ? matching : (catalogs.distribuciones || []);

        return listToUse.map(dist => {
            const gName = dist.gerencia?.gerencia || 'Sin Gerencia';
            const aName = dist.gerencia?.area?.area || 'Sin Área';
            return {
                id: dist.id,
                label: `${gName} ➔ ${aName}`,
                badge: `Asignadas: ${dist.unidades_asignadas}`,
                badgeClass: dist.unidades_asignadas > 0 ? 'bg-blue-100 text-blue-900' : 'bg-slate-100 text-slate-500'
            };
        });
    }, [catalogs.distribuciones, formData.almacenamiento_impresora_id, selectedAlmacenItem]);

    // Cálculo del límite máximo de cantidad disponible
    const maxAvailableQuantity = useMemo(() => {
        if (!formData.distribucion_almacenamiento_impresora_id) {
            return selectedAlmacenItem ? selectedAlmacenItem.unidades_disponibles : 0;
        }
        const dist = (catalogs.distribuciones || []).find(d => String(d.id) === String(formData.distribucion_almacenamiento_impresora_id));
        if (!dist) return selectedAlmacenItem ? selectedAlmacenItem.unidades_disponibles : 0;

        let available = Number(dist.unidades_asignadas) || 0;
        if (modalMode === 'edit' && selectedSalida && String(selectedSalida.distribucion_almacenamiento_impresora_id) === String(dist.id)) {
            available += Number(selectedSalida.cantidad) || 0;
        }
        return available;
    }, [formData.distribucion_almacenamiento_impresora_id, selectedAlmacenItem, catalogs.distribuciones, modalMode, selectedSalida]);

    // Presets de Fechas (idéntico a Distribución Almacenamiento Impresoras)
    const setSalidaDatePreset = (preset) => {
        const today = new Date();
        const formatDate = (d) => d.toISOString().split('T')[0];

        if (preset === 'today') {
            const str = formatDate(today);
            setFechaDesde(str);
            setFechaHasta(str);
        } else if (preset === 'week') {
            const d = new Date(today);
            d.setDate(d.getDate() - 7);
            setFechaDesde(formatDate(d));
            setFechaHasta(formatDate(today));
        } else if (preset === 'month') {
            const first = new Date(today.getFullYear(), today.getMonth(), 1);
            setFechaDesde(formatDate(first));
            setFechaHasta(formatDate(today));
        } else if (preset === 'year') {
            const first = new Date(today.getFullYear(), 0, 1);
            setFechaDesde(formatDate(first));
            setFechaHasta(formatDate(today));
        }
    };

    // Helper para formatear fechas a DD/MM/YYYY
    const formatDisplayDate = (d) => {
        if (!d) return 'N/A';
        try {
            const clean = d.split('T')[0];
            const [year, month, day] = clean.split('-');
            if (year && month && day) {
                return `${day}/${month}/${year}`;
            }
            return d;
        } catch {
            return d;
        }
    };

    // Petición al backend
    const fetchSalidas = useCallback(async (page = 1) => {
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams();
            params.append('page', page);
            if (search) params.append('busqueda', search);
            if (filterCartucho) params.append('cartucho_id', filterCartucho);
            if (filterColore) params.append('colore_id', filterColore);
            if (filterImpresora) params.append('impresora_id', filterImpresora);
            if (filterFabricante) params.append('fabricante_id', filterFabricante);
            if (filterGerencia) params.append('gerencia_id', filterGerencia);
            if (filterArea) params.append('area_id', filterArea);
            if (fechaDesde) params.append('fecha_desde', fechaDesde);
            if (fechaHasta) params.append('fecha_hasta', fechaHasta);
            if (fechaIngresoDesde) params.append('fecha_ingreso_desde', fechaIngresoDesde);
            if (fechaIngresoHasta) params.append('fecha_ingreso_hasta', fechaIngresoHasta);

            const res = await fetch(`/administracion/salida_almacen?${params.toString()}`, {
                headers: {
                    'Accept': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });

            if (!res.ok) {
                throw new Error(`Error en el servidor: ${res.status}`);
            }

            const data = await res.json();
            if (data.success) {
                setSalidas(data.data.data || []);
                setPagination({
                    current_page: data.data.current_page || 1,
                    last_page: data.data.last_page || 1,
                    total: data.data.total || 0,
                    per_page: data.data.per_page || 10
                });
                if (data.metrics) setMetrics(data.metrics);
                if (data.catalogs) setCatalogs(data.catalogs);
                if (data.permissions) setPermissions(data.permissions);
            } else {
                throw new Error(data.message || 'No se pudieron obtener los datos');
            }
        } catch (err) {
            console.error('Error fetching salidas de almacén:', err);
            setError(err.message || 'Ocurrió un error al cargar los datos.');
        } finally {
            setLoading(false);
        }
    }, [search, filterCartucho, filterColore, filterImpresora, filterFabricante, filterGerencia, filterArea, fechaDesde, fechaHasta, fechaIngresoDesde, fechaIngresoHasta]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchSalidas(1);
        }, 250);
        return () => clearTimeout(timer);
    }, [fetchSalidas]);

    // Limpiar todos los filtros
    const handleClearFilters = () => {
        setSearch('');
        setFilterCartucho('');
        setFilterColore('');
        setFilterImpresora('');
        setFilterFabricante('');
        setFilterGerencia('');
        setFilterArea('');
        setFechaDesde('');
        setFechaHasta('');
        setFechaIngresoDesde('');
        setFechaIngresoHasta('');
    };

    // Abrir modal de creación
    const handleOpenCreate = () => {
        setModalMode('create');
        setSelectedSalida(null);
        setFormData({
            fecha_salida: new Date().toISOString().split('T')[0],
            almacenamiento_impresora_id: '',
            distribucion_almacenamiento_impresora_id: '',
            cantidad: 1,
            ajuste_inventario: ''
        });
        setFormErrors({});
        setModalOpen(true);
    };

    // Abrir modal de edición
    const handleOpenEdit = (item) => {
        setModalMode('edit');
        setSelectedSalida(item);
        setFormData({
            fecha_salida: item.fecha_salida ? item.fecha_salida.split('T')[0] : new Date().toISOString().split('T')[0],
            almacenamiento_impresora_id: item.almacenamiento_impresora_id || '',
            distribucion_almacenamiento_impresora_id: item.distribucion_almacenamiento_impresora_id || '',
            cantidad: item.cantidad || 1,
            ajuste_inventario: item.ajuste_inventario || ''
        });
        setFormErrors({});
        setModalOpen(true);
    };

    // Cerrar modal
    const handleCloseModal = () => {
        if (!submitting) {
            setModalOpen(false);
            setFormErrors({});
        }
    };

    // Manejar envío de formulario Create / Edit
    const handleSubmit = async (e) => {
        e.preventDefault();
        const errors = {};

        if (!formData.fecha_salida) errors.fecha_salida = 'La fecha de salida es obligatoria.';
        if (!formData.almacenamiento_impresora_id) errors.almacenamiento_impresora_id = 'Debe seleccionar un consumible en almacén.';
        if (!formData.distribucion_almacenamiento_impresora_id) errors.distribucion_almacenamiento_impresora_id = 'Debe seleccionar una distribución de destino.';
        if (!formData.cantidad || Number(formData.cantidad) < 1) {
            errors.cantidad = 'La cantidad debe ser mayor o igual a 1.';
        } else if (maxAvailableQuantity > 0 && Number(formData.cantidad) > maxAvailableQuantity) {
            errors.cantidad = `La cantidad excede las unidades asignadas disponibles (${maxAvailableQuantity}).`;
        }

        if (Object.keys(errors).length > 0) {
            setFormErrors(errors);
            return;
        }

        setSubmitting(true);
        setFormErrors({});

        try {
            const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
            const isEdit = modalMode === 'edit';
            const url = isEdit
                ? `/administracion/salida_almacen/${selectedSalida.id}`
                : '/administracion/salida_almacen';
            const method = isEdit ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method: method,
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': token || '',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                body: JSON.stringify(formData)
            });

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
                if (res.status === 422 && data.errors) {
                    setFormErrors(data.errors);
                    return;
                }
                throw new Error(data.message || 'Error al procesar la salida de almacén');
            }

            Swal.fire({
                title: '¡Operación Exitosa!',
                text: data.message || (isEdit ? 'Salida actualizada exitosamente.' : 'Salida registrada exitosamente.'),
                icon: 'success',
                confirmButtonColor: '#2563eb',
                timer: 2000,
                showConfirmButton: false,
                customClass: { popup: 'rounded-2xl' }
            });

            setModalOpen(false);
            fetchSalidas(pagination.current_page);
        } catch (err) {
            console.error('Error submitting form:', err);
            Swal.fire({
                title: 'Error',
                text: err.message || 'Ocurrió un error inesperado.',
                icon: 'error',
                confirmButtonColor: '#2563eb',
                customClass: { popup: 'rounded-2xl' }
            });
        } finally {
            setSubmitting(false);
        }
    };

    // Eliminar un registro individual
    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: 'Se eliminará el registro de salida y se reintegrarán las unidades al inventario y a la distribución.',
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
            const res = await fetch(`/administracion/salida_almacen/${id}`, {
                method: 'DELETE',
                headers: {
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': token || '',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
                throw new Error(data.message || 'No se pudo eliminar el registro.');
            }

            Swal.fire({
                title: 'Eliminado',
                text: data.message || 'El registro fue eliminado correctamente.',
                icon: 'success',
                timer: 1800,
                showConfirmButton: false,
                customClass: { popup: 'rounded-2xl' }
            });

            setSelectedIds(prev => prev.filter(x => x !== id));
            fetchSalidas(pagination.current_page);
        } catch (err) {
            Swal.fire({
                title: 'Error',
                text: err.message || 'Ocurrió un error al eliminar.',
                icon: 'error',
                confirmButtonColor: '#2563eb',
                customClass: { popup: 'rounded-2xl' }
            });
        }
    };

    // Eliminar selección múltiple con contraseña
    const handleDeleteSelected = async () => {
        if (selectedIds.length === 0) return;

        const { value: password } = await Swal.fire({
            title: `¿Eliminar ${selectedIds.length} salidas seleccionadas?`,
            text: 'Se reintegrará el stock correspondiente. Ingrese su contraseña de usuario para confirmar:',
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
                if (!pwd) {
                    Swal.showValidationMessage('Debe ingresar su contraseña.');
                }
                return pwd;
            }
        });

        if (!password) return;

        const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');

        try {
            Swal.fire({
                title: 'Eliminando lote seleccionado...',
                text: 'Reintegrando unidades al stock',
                allowOutsideClick: false,
                didOpen: () => Swal.showLoading()
            });

            const res = await fetch('/administracion/salida_almacen/destroy-multiple', {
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
                text: data.message || 'Registros eliminados correctamente.',
                timer: 2000,
                showConfirmButton: false,
                customClass: { popup: 'rounded-2xl' }
            });

            setSelectedIds([]);
            fetchSalidas(1);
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

    // Eliminar todos los registros con contraseña
    const handleDeleteAll = async () => {
        const { value: password } = await Swal.fire({
            title: '⚠️ ¿ELIMINAR TODAS LAS SALIDAS?',
            text: 'Esta acción eliminará todas las salidas registradas y restaurará todas las unidades al inventario y distribuciones. Requiere contraseña de confirmación:',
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
                if (!pwd) {
                    Swal.showValidationMessage('Debe ingresar su contraseña.');
                }
                return pwd;
            }
        });

        if (!password) return;

        const token = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');

        try {
            Swal.fire({
                title: 'Eliminando todas las salidas...',
                text: 'Reintegrando inventario general',
                allowOutsideClick: false,
                didOpen: () => Swal.showLoading()
            });

            const res = await fetch('/administracion/salida_almacen/destroy-all', {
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
            if (!res.ok) throw new Error(data.message || 'Error al eliminar los registros.');

            Swal.fire({
                icon: 'success',
                title: 'Todo eliminado',
                text: data.message || 'Todos los registros fueron eliminados.',
                timer: 2000,
                showConfirmButton: false,
                customClass: { popup: 'rounded-2xl' }
            });

            setSelectedIds([]);
            fetchSalidas(1);
        } catch (err) {
            Swal.fire({
                icon: 'error',
                title: 'Error',
                text: err.message || 'No se pudieron eliminar todos los registros.',
                confirmButtonColor: '#1e3a8a',
                customClass: { popup: 'rounded-2xl' }
            });
        }
    };

    // Exportación directa
    const handleExport = (type, scope) => {
        const params = new URLSearchParams();
        if (search) params.append('busqueda', search);
        if (filterCartucho) params.append('cartucho_id', filterCartucho);
        if (filterColore) params.append('colore_id', filterColore);
        if (filterImpresora) params.append('impresora_id', filterImpresora);
        if (filterFabricante) params.append('fabricante_id', filterFabricante);
        if (filterGerencia) params.append('gerencia_id', filterGerencia);
        if (filterArea) params.append('area_id', filterArea);
        if (fechaDesde) params.append('fecha_desde', fechaDesde);
        if (fechaHasta) params.append('fecha_hasta', fechaHasta);
        if (fechaIngresoDesde) params.append('fecha_ingreso_desde', fechaIngresoDesde);
        if (fechaIngresoHasta) params.append('fecha_ingreso_hasta', fechaIngresoHasta);

        if (scope === 'selected') {
            if (selectedIds.length === 0) {
                Swal.fire({
                    icon: 'info',
                    title: 'Selección requerida',
                    text: 'Marque al menos una casilla para exportar los seleccionados.',
                    confirmButtonColor: '#1e3a8a',
                    customClass: { popup: 'rounded-2xl' }
                });
                return;
            }
            params.append('selected_ids', selectedIds.join(','));
        }

        const endpoint = type === 'excel'
            ? `/administracion/salida_almacen/export/excel?${params.toString()}`
            : `/administracion/salida_almacen/export/pdf?${params.toString()}`;

        const filename = `salida_almacen_${new Date().toISOString().split('T')[0]}.${type === 'excel' ? 'xlsx' : 'pdf'}`;

        downloadWithProgress(endpoint, {
            filename,
            type: type === 'excel' ? 'excel' : 'pdf'
        });
    };

    // Agrupación de salidas por impresora (Diseño de Antes Exacto, idéntico a Blade y SalidasOficinas)
    const groupedSalidas = useMemo(() => {
        const groups = {};
        salidas.forEach(item => {
            const printerId = item.almacenamiento_impresora?.impresora_id 
                || item.almacenamiento_impresora?.impresoras?.id 
                || 'sin_impresora';
            if (!groups[printerId]) {
                groups[printerId] = {
                    printerId: printerId,
                    printer: item.almacenamiento_impresora?.impresoras 
                        || (catalogs.impresoras || []).find(p => String(p.id) === String(printerId)) 
                        || null,
                    items: []
                };
            }
            groups[printerId].items.push(item);
        });
        return Object.values(groups);
    }, [salidas, catalogs.impresoras]);

    const isAllPageSelected = salidas.length > 0 && salidas.every(item => selectedIds.includes(item.id));

    const handleSelectAll = () => {
        if (isAllPageSelected) {
            const pageIds = salidas.map(x => x.id);
            setSelectedIds(prev => prev.filter(id => !pageIds.includes(id)));
        } else {
            const pageIds = salidas.map(x => x.id);
            setSelectedIds(prev => Array.from(new Set([...prev, ...pageIds])));
        }
    };

    const togglePrinterGroup = (group) => {
        const groupIds = group.items.map(x => x.id);
        const allGroupSelected = groupIds.length > 0 && groupIds.every(id => selectedIds.includes(id));
        if (allGroupSelected) {
            setSelectedIds(prev => prev.filter(id => !groupIds.includes(id)));
        } else {
            setSelectedIds(prev => Array.from(new Set([...prev, ...groupIds])));
        }
    };

    return (
        <div className="w-full">
            {/* Tarjetas superiores de estadísticas (Mismo diseño y animación que Distribución Almacenamiento Impresoras) */}
            <div className="px-6 mb-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 animate-fadeIn">
                    {/* 1. Total Salidas (Unidades) */}
                    <div className="bg-white border border-white/20 backdrop-blur-md rounded-2xl p-6">
                        <div className="flex items-center justify-between mb-4">
                            <div className="w-12 h-12 rounded-xl grid place-items-center bg-blue-500/20">
                                <span className="text-blue-400" style={{ fontSize: 24 }}>📦</span>
                            </div>
                        </div>
                        <p className="text-sm text-blue-500 font-semibold">Total Salidas (Unidades)</p>
                        <h3 className="text-2xl font-bold mb-1">{metrics.totalSalidas}</h3>
                        <div className="mt-3 flex items-center gap-2 text-xs">
                            <span className="text-green-400">-&gt;</span>
                            <span className="text-blue-900 font-semibold">+{metrics.salidasEsteMes} este mes</span>
                        </div>
                    </div>

                    {/* 2. Salidas Registradas */}
                    <div className="bg-white border border-white/20 backdrop-blur-md rounded-2xl p-6">
                        <div className="flex items-center justify-between mb-4">
                            <div className="w-12 h-12 rounded-xl grid place-items-center bg-green-500/20">
                                <span className="text-green-400" style={{ fontSize: 24 }}>🗃️</span>
                            </div>
                        </div>
                        <div className="mt-3 flex items-center gap-2 text-xs">
                            <span className="text-green-500 text-sm">Registros de salida</span>
                        </div>
                        <h3 className="text-sm font-bold mb-1 text-slate-700">Total Salidas Registradas</h3>
                        <h3 className="text-2xl font-bold mb-1">{metrics.totalSalidasRegistradas}</h3>
                    </div>

                    {/* 3. Últimas Fechas de Salida */}
                    <div className="bg-white border border-white/20 backdrop-blur-md rounded-2xl p-6">
                        <div className="flex items-center justify-between mb-4">
                            <div className="w-12 h-12 rounded-xl grid place-items-center bg-purple-500/20">
                                <span className="text-purple-400" style={{ fontSize: 24 }}>📅</span>
                            </div>
                        </div>
                        <div className="mt-3 flex items-center gap-2 text-xs">
                            <span className="text-purple-400 text-sm">Actividad reciente</span>
                        </div>
                        <h3 className="text-sm font-bold mb-1 text-slate-700">Última Fecha de Salida</h3>
                        <h3 className="text-2xl font-bold mb-1">{metrics.ultimasFechasSalida || 'N/A'}</h3>
                    </div>

                    {/* 4. Consumibles con Bajo Stock */}
                    <div className="bg-white border border-white/20 backdrop-blur-md rounded-2xl p-6">
                        <div className="flex items-center justify-between mb-4">
                            <div className="w-12 h-12 rounded-xl grid place-items-center bg-orange-500/20">
                                <span className="text-orange-400" style={{ fontSize: 24 }}>⚠️</span>
                            </div>
                            <span className={`text-xs px-2.5 py-1 rounded-full font-bold ${metrics.salidasBajoStock > 0 ? 'bg-red-500/20 text-red-500' : 'bg-green-500/20 text-green-600'}`}>
                                {metrics.salidasBajoStock > 0 ? `Alerta (${metrics.salidasBajoStock})` : 'Saludable'}
                            </span>
                        </div>
                        <div className="mt-3 flex items-center gap-2 text-xs">
                            <span className="text-orange-400 text-sm">Consumibles bajo stock</span>
                        </div>
                        <h3 className="text-sm font-bold mb-1 text-slate-700">
                            {metrics.salidasBajoStock > 0 ? 'Por debajo del mínimo' : 'Todos con stock saludable'}
                        </h3>
                        <h3 className={`text-2xl font-bold mb-1 ${metrics.salidasBajoStock > 0 ? 'text-red-500' : 'text-green-600'}`}>
                            {metrics.salidasBajoStock}
                        </h3>
                    </div>
                </div>
            </div>

            {/* Panel de Búsqueda y Filtros Avanzados Animados (Mismo diseño y animación que Distribución Almacenamiento Impresoras) */}
            <div className="px-6 mb-6 relative z-30 overflow-visible">
                <div className="bg-white border border-white/20 backdrop-blur-md rounded-2xl p-6 shadow-sm overflow-visible">
                    <div className="flex flex-col gap-4">
                        {/* Fila Superior: Buscador Rápido + Acciones (Exportar, Eliminar, Nuevo) */}
                        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3.5 sm:gap-4 pb-4 border-b border-gray-100">
                            {/* Buscador general */}
                            <div className="flex-1 min-w-[260px] max-w-2xl">
                                <div className="relative">
                                    <input
                                        type="text"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Buscar por gerencia, área, consumible o impresora..."
                                        className="w-full bg-blue-50/50 border border-slate-200 rounded-xl pl-10 pr-10 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all shadow-inner"
                                    />
                                    <span className="absolute left-3.5 top-3 text-slate-400 text-sm">🔍</span>
                                    {search && (
                                        <button
                                            type="button"
                                            onClick={() => setSearch('')}
                                            className="absolute right-3.5 top-2.5 text-slate-400 hover:text-slate-600 font-bold cursor-pointer"
                                            title="Limpiar búsqueda"
                                        >
                                            ✕
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Acciones */}
                            <div className="flex flex-wrap items-center justify-start xl:justify-end gap-2.5 sm:gap-3 shrink-0">
                                {/* Exportar select */}
                                <select
                                    onChange={(e) => {
                                        if (!e.target.value) return;
                                        const [format, scope] = e.target.value.split(':');
                                        handleExport(format, scope);
                                        e.target.value = '';
                                    }}
                                    className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-semibold transition-all text-black border-none bg-blue-100 hover:bg-blue-200 active:translate-y-0.5 text-sm cursor-pointer shadow-xs"
                                    defaultValue=""
                                >
                                    <option value="" disabled>📤 Exportar</option>
                                    <optgroup label="Exportar Todos">
                                        <option className="text-gray-800" value="excel:all">📊 Excel - Todos los registros</option>
                                        <option className="text-gray-800" value="pdf:all">📄 PDF - Todos los registros</option>
                                    </optgroup>
                                    <optgroup label="Exportar Seleccionados">
                                        <option value="excel:selected" disabled={selectedIds.length === 0}>
                                            📊 Excel - Solo seleccionados ({selectedIds.length})
                                        </option>
                                        <option className="text-gray-800" value="pdf:selected" disabled={selectedIds.length === 0}>
                                            📄 PDF - Solo seleccionados ({selectedIds.length})
                                        </option>
                                    </optgroup>
                                </select>

                                {/* Eliminar Seleccionados */}
                                {permissions.can_destroy && (
                                    <button
                                        type="button"
                                        onClick={handleDeleteSelected}
                                        disabled={selectedIds.length === 0}
                                        className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold transition-all text-xs uppercase tracking-wider text-white shadow-md active:translate-y-0.5 ${
                                            selectedIds.length === 0
                                                ? 'opacity-50 cursor-not-allowed'
                                                : 'cursor-pointer'
                                        }`}
                                        style={{
                                            background: 'linear-gradient(135deg, #8a1e1e 0%, #f63b3b 100%)',
                                            boxShadow: '0 4px 12px rgba(246, 59, 59, 0.377)'
                                        }}
                                    >
                                        <span>🗑️</span>
                                        <span>Eliminar Seleccionados {selectedIds.length > 0 && `(${selectedIds.length})`}</span>
                                    </button>
                                )}

                                {/* Eliminar Todo */}
                                {permissions.can_destroy && (
                                    <button
                                        type="button"
                                        onClick={handleDeleteAll}
                                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold transition-all text-xs uppercase tracking-wider text-white shadow-md active:translate-y-0.5 cursor-pointer"
                                        style={{
                                            background: 'linear-gradient(135deg, #5e0e0e 0%, #b41818 100%)',
                                            boxShadow: '0 4px 12px rgba(246, 59, 59, 0.3)'
                                        }}
                                    >
                                        <span>⚠️</span>
                                        <span>Eliminar Todo</span>
                                    </button>
                                )}

                                {/* Botón Nueva Salida */}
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
                                        <span>Nueva Salida</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Fila de Control: Botón Filtros Avanzados + Badges de Filtros Activos */}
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
                                        onClick={handleClearFilters}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 transition-colors cursor-pointer"
                                    >
                                        <span>✕</span>
                                        <span>Limpiar Filtros ({activeFiltersCount})</span>
                                    </button>
                                )}
                            </div>

                            {/* Badges de filtros activos */}
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                {filterGerencia && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Gerencia: {(catalogs.gerencias || []).find(g => String(g.id) === String(filterGerencia))?.gerencia || filterGerencia}</span>
                                        <button type="button" onClick={() => setFilterGerencia('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                                {filterArea && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Área: {(catalogs.areas || []).find(a => String(a.id) === String(filterArea))?.area || filterArea}</span>
                                        <button type="button" onClick={() => setFilterArea('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                                {filterCartucho && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Consumible: {(catalogs.cartuchos || []).find(c => String(c.id) === String(filterCartucho))?.cartucho || filterCartucho}</span>
                                        <button type="button" onClick={() => setFilterCartucho('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                                {filterImpresora && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Impresora: {(catalogs.impresoras || []).find(p => String(p.id) === String(filterImpresora))?.impresora || filterImpresora}</span>
                                        <button type="button" onClick={() => setFilterImpresora('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                                {filterColore && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Color: {(catalogs.colores || []).find(c => String(c.id) === String(filterColore))?.colore || filterColore}</span>
                                        <button type="button" onClick={() => setFilterColore('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                                {filterFabricante && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Tipo: {(catalogs.fabricantes || []).find(f => String(f.id) === String(filterFabricante))?.fabricante || filterFabricante}</span>
                                        <button type="button" onClick={() => setFilterFabricante('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                                {search.trim() && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Búsqueda: "{search.trim()}"</span>
                                        <button type="button" onClick={() => setSearch('')} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                                {(fechaDesde || fechaHasta) && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Salida: {fechaDesde || '...'} a {fechaHasta || '...'}</span>
                                        <button type="button" onClick={() => { setFechaDesde(''); setFechaHasta(''); }} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                                {(fechaIngresoDesde || fechaIngresoHasta) && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-100 text-blue-900 font-semibold border border-blue-200">
                                        <span>Factura: {fechaIngresoDesde || '...'} a {fechaIngresoHasta || '...'}</span>
                                        <button type="button" onClick={() => { setFechaIngresoDesde(''); setFechaIngresoHasta(''); }} className="hover:text-red-600 font-bold ml-1 cursor-pointer">✕</button>
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Acordeón Animado con CSS Grid auto-height (Idéntico a Distribución Almacenamiento Impresoras) */}
                        <div
                            className={`grid transition-all duration-500 ease-in-out ${
                                showAdvancedFilters
                                    ? 'grid-rows-[1fr] opacity-100 mt-3 visible'
                                    : 'grid-rows-[0fr] opacity-0 invisible mt-0 pointer-events-none'
                            }`}
                        >
                            <div className={`min-h-0 transition-all duration-300 ${drawerOverflowVisible ? 'overflow-visible' : 'overflow-hidden'}`}>
                                <div className="p-5 bg-gradient-to-br from-blue-50/70 to-slate-50/90 rounded-2xl border border-blue-100 shadow-md relative z-40 overflow-visible space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
                                        {/* Gerencia */}
                                        <div>
                                            <SearchableSelect
                                                label="🏢 Gerencia"
                                                options={filterGerenciasOptions}
                                                value={filterGerencia}
                                                onChange={handleFilterGerenciaChange}
                                                placeholder="Todas las gerencias"
                                                icon="🏢"
                                                allLabel="Todas las gerencias"
                                            />
                                        </div>

                                        {/* Área */}
                                        <div>
                                            <SearchableSelect
                                                label="📂 Área"
                                                options={filterAreasOptions}
                                                value={filterArea}
                                                onChange={handleFilterAreaChange}
                                                placeholder={filterGerencia ? "Áreas de esta gerencia..." : "Todas las áreas"}
                                                icon="📂"
                                                allLabel="Todas las áreas"
                                            />
                                        </div>

                                        {/* Consumible */}
                                        <div>
                                            <SearchableSelect
                                                label="📦 Consumible"
                                                options={filterCartuchosOptions}
                                                value={filterCartucho}
                                                onChange={setFilterCartucho}
                                                placeholder="Todos los consumibles"
                                                icon="📦"
                                                allLabel="Todos los consumibles"
                                            />
                                        </div>

                                        {/* Impresora */}
                                        <div>
                                            <SearchableSelect
                                                label="🖨️ Impresora"
                                                options={(catalogs.impresoras || []).map(p => ({ id: p.id, label: `${String(p.id).padStart(4, '0')} - ${p.impresora}` }))}
                                                value={filterImpresora}
                                                onChange={handleFilterImpresoraChange}
                                                placeholder="Todas las impresoras"
                                                icon="🖨️"
                                                allLabel="Todas las impresoras"
                                            />
                                        </div>

                                        {/* Color */}
                                        <div>
                                            <SearchableSelect
                                                label="🎨 Color"
                                                options={(catalogs.colores || []).map(c => ({ id: c.id, label: c.colore }))}
                                                value={filterColore}
                                                onChange={setFilterColore}
                                                placeholder="Todos los colores"
                                                icon="🎨"
                                                allLabel="Todos los colores"
                                            />
                                        </div>

                                        {/* Tipo de Impresora (Fabricante) */}
                                        <div>
                                            <SearchableSelect
                                                label="🏷️ Tipo de Impresora"
                                                options={(catalogs.fabricantes || []).map(f => ({ id: f.id, label: f.fabricante }))}
                                                value={filterFabricante}
                                                onChange={setFilterFabricante}
                                                placeholder="Todos los fabricantes"
                                                icon="🏷️"
                                                allLabel="Todos los fabricantes"
                                            />
                                        </div>
                                    </div>

                                    {/* Rango de fechas con presets */}
                                    <div className="pt-3 border-t border-blue-100/70">
                                        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                                            <label className="block text-xs font-semibold text-blue-900">📅 Rango de Fechas (Salida e Ingreso)</label>
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <button type="button" onClick={() => setSalidaDatePreset('today')} className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-white border border-blue-200 text-blue-900 hover:bg-blue-100 transition-colors cursor-pointer">Hoy</button>
                                                <button type="button" onClick={() => setSalidaDatePreset('week')} className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-white border border-blue-200 text-blue-900 hover:bg-blue-100 transition-colors cursor-pointer">Esta Semana</button>
                                                <button type="button" onClick={() => setSalidaDatePreset('month')} className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-white border border-blue-200 text-blue-900 hover:bg-blue-100 transition-colors cursor-pointer">Este Mes</button>
                                                <button type="button" onClick={() => setSalidaDatePreset('year')} className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-white border border-blue-200 text-blue-900 hover:bg-blue-100 transition-colors cursor-pointer">Este Año</button>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                            <div>
                                                <span className="block text-[11px] font-medium text-slate-500 mb-1">Fecha Salida Desde</span>
                                                <input type="date" value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:ring-2 focus:ring-blue-600 focus:outline-none" />
                                            </div>
                                            <div>
                                                <span className="block text-[11px] font-medium text-slate-500 mb-1">Fecha Salida Hasta</span>
                                                <input type="date" value={fechaHasta} onChange={(e) => setFechaHasta(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:ring-2 focus:ring-blue-600 focus:outline-none" />
                                            </div>
                                            <div>
                                                <span className="block text-[11px] font-medium text-slate-500 mb-1">Fecha Factura Desde</span>
                                                <input type="date" value={fechaIngresoDesde} onChange={(e) => setFechaIngresoDesde(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:ring-2 focus:ring-blue-600 focus:outline-none" />
                                            </div>
                                            <div>
                                                <span className="block text-[11px] font-medium text-slate-500 mb-1">Fecha Factura Hasta</span>
                                                <input type="date" value={fechaIngresoHasta} onChange={(e) => setFechaIngresoHasta(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:ring-2 focus:ring-blue-600 focus:outline-none" />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-end gap-3 pt-2">
                                        <button type="button" onClick={handleClearFilters} className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 transition-colors cursor-pointer">
                                            Limpiar Todo
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => fetchSalidas(1)}
                                            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-blue-900 text-white hover:bg-blue-800 shadow-sm transition-all cursor-pointer"
                                        >
                                            <span>🔍</span>
                                            <span>Aplicar Filtros</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Lista de salidas agrupadas por impresora (Mismo diseño y animación que Distribución Almacenamiento Impresoras) */}
            <div className="px-6 mb-8 relative z-10">
                {/* Cabecera de Selección Masiva */}
                {salidas.length > 0 && (
                    <div className="flex items-center justify-between px-4 py-2.5 mb-4 bg-white/80 backdrop-blur-md rounded-xl text-xs font-semibold text-slate-700 border border-white/20 shadow-2xs">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={isAllPageSelected}
                                onChange={handleSelectAll}
                                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                            />
                            <span>Seleccionar todos en esta página ({salidas.length})</span>
                        </label>
                        <span>Mostrando {salidas.length} de {pagination.total} registros</span>
                    </div>
                )}

                {loading && salidas.length === 0 ? (
                    <div className="bg-white border border-white/20 backdrop-blur-md rounded-2xl p-12 text-center shadow-sm">
                        <div className="w-10 h-10 border-4 border-blue-900 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                        <p className="text-sm font-semibold text-slate-600">Cargando salidas de almacén...</p>
                    </div>
                ) : error ? (
                    <div className="bg-white border border-white/20 backdrop-blur-md rounded-2xl p-8 text-center text-red-600 shadow-sm">
                        <p className="text-base font-bold">Error al cargar datos</p>
                        <p className="text-xs text-slate-500 mt-1">{error}</p>
                        <button
                            type="button"
                            onClick={() => fetchSalidas(1)}
                            className="mt-3 px-4 py-2 bg-blue-900 text-white rounded-xl text-xs font-bold shadow-xs hover:bg-blue-800 cursor-pointer"
                        >
                            Reintentar
                        </button>
                    </div>
                ) : groupedSalidas.length === 0 ? (
                    <div className="bg-white border border-white/20 backdrop-blur-md rounded-2xl p-12 text-center shadow-sm animate-fadeIn">
                        <div className="w-24 h-24 mx-auto mb-4 rounded-full bg-blue-100 flex items-center justify-center">
                            <span style={{ fontSize: 48 }}>📭</span>
                        </div>
                        <h3 className="text-xl font-bold text-blue-900 mb-2">No hay registros de salida</h3>
                        <p className="text-gray-500 mb-6">Comienza agregando una nueva salida de consumibles de almacén</p>
                        {permissions.can_create && (
                            <button
                                type="button"
                                onClick={handleOpenCreate}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold transition-all text-xs uppercase tracking-wider text-white shadow-md active:translate-y-0.5 cursor-pointer"
                                style={{
                                    background: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)',
                                    boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)'
                                }}
                            >
                                <span>➕</span>
                                <span>Nueva Salida</span>
                            </button>
                        )}
                    </div>
                ) : (
                    <div className={`space-y-6 transition-opacity duration-200 ${loading ? 'opacity-60 pointer-events-none' : 'opacity-100'}`}>
                        {groupedSalidas.map((group) => {
                            const printer = group.printer;
                            const items = group.items;
                            const groupAllSelected = items.length > 0 && items.every(it => selectedIds.includes(it.id));

                            const hasLowStock = items.some(it => {
                                const restantes = Number(it.historico_unidades_asignadas_restantes);
                                const stockMin = Number(it.almacenamiento_impresora?.cartuchos?.stock_min ?? 0);
                                return !isNaN(restantes) && restantes < stockMin;
                            });

                            return (
                                <div key={group.printerId} className="space-y-3 animate-fadeIn">
                                    {/* Printer Header (Idéntico a Distribución Almacenamiento Impresoras) */}
                                    <div className={`bg-gradient-to-r ${hasLowStock ? 'from-red-900 to-red-800' : 'from-indigo-900 to-blue-800'} text-white rounded-2xl p-4 shadow-lg relative`}>
                                        {hasLowStock && (
                                            <div className="absolute top-2 right-2 bg-red-500 text-white text-xs px-2 py-1 rounded-full font-bold">
                                                ⚠️ Stock Bajo
                                            </div>
                                        )}
                                        <div className="flex items-center gap-4">
                                            <div className="flex-shrink-0">
                                                <input
                                                    type="checkbox"
                                                    checked={groupAllSelected}
                                                    onChange={() => togglePrinterGroup(group)}
                                                    title="Seleccionar todos de esta impresora"
                                                    className="w-5 h-5 text-blue-600 bg-white/20 border-white/40 rounded focus:ring-blue-400 cursor-pointer"
                                                />
                                            </div>
                                            <div className="w-20 h-20 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
                                                {printer?.imagen ? (
                                                    <img src={`/storage/${printer.imagen}`} alt={printer.impresora || 'Impresora'} className="w-[72px] h-[72px] object-cover rounded-xl" />
                                                ) : (
                                                    <span style={{ fontSize: 24 }}>🖨️</span>
                                                )}
                                            </div>
                                            <div>
                                                <h3 className="text-xl font-bold">{printer?.impresora || 'Impresora Desconocida'}</h3>
                                                <p className="text-blue-100">
                                                    {items.length} salida{items.length > 1 ? 's' : ''} registrada{items.length > 1 ? 's' : ''}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Salidas for this printer */}
                                    <div className="space-y-3 ml-4 sm:ml-8">
                                        {items.map((item) => {
                                            const isSelected = selectedIds.includes(item.id);
                                            const cartucho = item.almacenamiento_impresora?.cartuchos;
                                            const color = item.almacenamiento_impresora?.colores;
                                            const fabricante = item.almacenamiento_impresora?.fabricantes;
                                            const gerencia = item.distribucion_almacenamiento_impresora?.gerencia;
                                            const area = gerencia?.area;

                                            const original = Number(item.historico_unidades_asignadas_originales) || 0;
                                            const restantes = Number(item.historico_unidades_asignadas_restantes) || 0;
                                            const stockMin = Number(cartucho?.stock_min ?? 0);
                                            const itemLowStock = !isNaN(restantes) && restantes < stockMin;
                                            const pctRemaining = original > 0 ? (restantes / original) * 100 : 0;
                                            const barColor = pctRemaining < 30 ? 'bg-red-500' : (pctRemaining < 60 ? 'bg-yellow-500' : 'bg-green-500');

                                            const colorName = (color?.colore || '').toLowerCase();
                                            let colorClass = 'bg-gray-300 text-black';
                                            if (colorName.includes('negro') || colorName.includes('black')) colorClass = 'bg-black text-white';
                                            else if (colorName.includes('amarillo') || colorName.includes('yellow')) colorClass = 'bg-yellow-400 text-black';
                                            else if (colorName.includes('azul') || colorName.includes('cyan')) colorClass = 'bg-blue-500 text-white';
                                            else if (colorName.includes('magenta') || colorName.includes('rojo')) colorClass = 'bg-pink-500 text-white';
                                            else if (colorName.includes('tambor')) colorClass = 'bg-gray-500 text-white';

                                            return (
                                                <div
                                                    key={item.id}
                                                    className={`bg-white border ${isSelected ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-white/20'} backdrop-blur-md rounded-2xl p-6 hover:scale-105 transition-transform duration-200`}
                                                >
                                                    <div className="flex flex-col md:flex-row items-start gap-4 md:gap-6">
                                                        <div className="flex-shrink-0 pt-2">
                                                            <input
                                                                type="checkbox"
                                                                checked={isSelected}
                                                                onChange={() => {
                                                                    if (isSelected) {
                                                                        setSelectedIds(prev => prev.filter(x => x !== item.id));
                                                                    } else {
                                                                        setSelectedIds(prev => [...prev, item.id]);
                                                                    }
                                                                }}
                                                                className="w-5 h-5 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 cursor-pointer"
                                                            />
                                                        </div>

                                                        {/* Imagen de la impresora */}
                                                        <div className="w-20 h-20 rounded-xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 flex items-center justify-center flex-shrink-0 self-center md:self-start">
                                                            {printer?.imagen ? (
                                                                <img src={`/storage/${printer.imagen}`} alt="Impresora" className="w-20 h-20 object-cover rounded-xl" />
                                                            ) : (
                                                                <span className="text-blue-400" style={{ fontSize: 32 }}>🖨️</span>
                                                            )}
                                                        </div>

                                                        {/* Información principal */}
                                                        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                                            <div>
                                                                <p className="text-base text-blue-900 font-semibold mt-1">ITEM #</p>
                                                                <p className="font-mono text-sm">{printer ? String(printer.id).padStart(4, '0') : 'N/A'}</p>
                                                                <p className="text-xs text-blue-900 font-semibold mt-2">Fecha de Salida</p>
                                                                <p className="font-mono text-sm">{formatDisplayDate(item.fecha_salida)}</p>
                                                                {item.almacenamiento_impresora?.fecha_ingreso && (
                                                                    <>
                                                                        <p className="text-xs text-blue-900 font-semibold mt-2">Fecha de Ingreso</p>
                                                                        <p className="font-mono text-sm">{formatDisplayDate(item.almacenamiento_impresora.fecha_ingreso)}</p>
                                                                    </>
                                                                )}
                                                            </div>

                                                            <div>
                                                                <p className="text-xs text-blue-900 font-semibold mb-1">Consumible</p>
                                                                <p className="font-semibold">{cartucho?.cartucho || 'N/A'}</p>
                                                                <p className={`text-xs px-2 py-1 rounded-full ${colorClass} inline-block mt-1`}>
                                                                    {color?.colore || 'N/A'}
                                                                </p>
                                                                <p className="text-xs text-blue-900 font-semibold mt-2">Impresora</p>
                                                                <p className="text-sm">{printer?.impresora || 'N/A'}</p>
                                                            </div>

                                                            <div>
                                                                <p className="text-xs text-blue-900 font-semibold mb-1">Gerencia</p>
                                                                <p className="text-sm px-2 py-1 rounded-full bg-blue-300/20 text-gray-600 inline-block">
                                                                    {gerencia?.gerencia || 'N/A'}
                                                                </p>
                                                                <p className="text-xs text-blue-900 font-semibold mt-2">Área</p>
                                                                <p className="text-sm">{area?.area || 'N/A'}</p>
                                                                {item.almacenamiento_impresora?.n_factura && (
                                                                    <p className="text-xs text-slate-500 mt-2">
                                                                        Factura: <span className="font-mono">{item.almacenamiento_impresora.n_factura}</span>
                                                                    </p>
                                                                )}
                                                            </div>

                                                            <div>
                                                                <p className="text-xs text-blue-900 font-semibold mb-1">Tipo de Impresora</p>
                                                                <p className="text-sm">{fabricante?.fabricante || 'N/A'}</p>
                                                            </div>
                                                        </div>

                                                        {/* Unidades y acciones */}
                                                        <div className="flex flex-col items-center md:items-end gap-4 w-full md:w-auto">
                                                            {/* Cantidad entregada y restantes */}
                                                            <div className="text-center md:text-right">
                                                                <p className="text-sm text-black font-bold mb-1">Cantidad Entregada</p>
                                                                <div className="flex items-center justify-center md:justify-end gap-2">
                                                                    <span className="text-3xl font-bold text-blue-600">{item.cantidad}</span>
                                                                    <span className="text-xs font-bold text-slate-500">UNDS</span>
                                                                </div>
                                                                {original > 0 && (
                                                                    <div className="mt-2 min-w-[160px]">
                                                                        <div className="flex items-center justify-center md:justify-end gap-1.5 text-xs mb-1">
                                                                            <span className="text-slate-500">QUEDAN</span>
                                                                            <span className={`font-bold ${itemLowStock ? 'text-red-500' : 'text-green-500'}`}>{restantes}</span>
                                                                            <span className="text-slate-500">DE</span>
                                                                            <span className={`font-bold ${itemLowStock ? 'text-red-500' : 'text-green-500'}`}>{original}</span>
                                                                        </div>
                                                                        <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                                                                            <div className={`h-full ${barColor}`} style={{ width: `${Math.min(100, Math.max(0, pctRemaining))}%` }}></div>
                                                                        </div>
                                                                        {itemLowStock && (
                                                                            <span className="text-xs text-red-500 mt-1 inline-block">⚠️ Stock bajo en almacenamiento</span>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>

                                                            {/* Acciones */}
                                                            <div className="flex flex-wrap justify-center md:justify-end gap-2">
                                                                {permissions.can_edit && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleOpenEdit(item)}
                                                                        className="inline-flex h-fit items-center gap-2 px-3 py-2 rounded-xl font-semibold transition-all bg-green-600 border text-white border-white/20 hover:bg-green-700 active:translate-y-0.5 text-xs cursor-pointer"
                                                                        title="Editar salida"
                                                                    >
                                                                        <span>✏️</span>
                                                                        Editar
                                                                    </button>
                                                                )}
                                                                {permissions.can_destroy && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleDelete(item.id)}
                                                                        className="inline-flex items-center gap-2 px-3 py-2 rounded-xl font-semibold transition-all bg-red-500 hover:bg-red-600 text-white active:translate-y-0.5 text-xs cursor-pointer"
                                                                        title="Eliminar salida"
                                                                    >
                                                                        <span>🗑️</span>
                                                                        Eliminar
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Paginación */}
                <Pagination
                    pagination={pagination}
                    itemCount={salidas.length}
                    itemLabel="salida(s)"
                    onPageChange={fetchSalidas}
                    loading={loading}
                />
            </div>

            {/* Modal de Crear / Editar Salida de Almacén (Portal al Body, estilo corporativo) */}
            {modalOpen && createPortal(
                <div
                    className="fixed inset-0 z-[99999999] flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-md animate-modal-backdrop"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !submitting) {
                            handleCloseModal();
                        }
                    }}
                >
                    <div
                        className="modal-content animate-modal-expand bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Cabecera del Modal con degradado corporativo */}
                        <div
                            className="p-5 sm:p-6 text-white rounded-t-3xl flex items-center justify-between relative overflow-hidden"
                            style={{
                                background: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)'
                            }}
                        >
                            <div>
                                <h3 className="text-lg sm:text-xl font-black tracking-tight">
                                    {modalMode === 'create' ? 'Registrar Salida de Almacén' : 'Editar Salida de Almacén'}
                                </h3>
                                <p className="text-xs text-blue-100 mt-0.5">
                                    {modalMode === 'create'
                                        ? 'Asigna la salida de un consumible en almacén hacia su distribución y destino'
                                        : `Actualizando registro #${selectedSalida?.id || ''}`}
                                </p>
                            </div>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={handleCloseModal}
                                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white font-bold grid place-items-center text-sm transition-all cursor-pointer"
                                title="Cerrar modal"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Formulario */}
                        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
                            {/* Fecha de Salida */}
                            <div>
                                <label className="block text-xs font-bold text-blue-900 mb-1">
                                    📅 Fecha de Salida <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="date"
                                    value={formData.fecha_salida}
                                    onChange={(e) => setFormData(prev => ({ ...prev, fecha_salida: e.target.value }))}
                                    className={`w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border bg-blue-100/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 transition-all ${
                                        formErrors.fecha_salida ? 'border-red-400 bg-red-50' : 'border-white/20'
                                    }`}
                                    required
                                    disabled={submitting}
                                />
                                {formErrors.fecha_salida && (
                                    <p className="text-[11px] text-red-500 mt-1 font-medium">{formErrors.fecha_salida[0] || formErrors.fecha_salida}</p>
                                )}
                            </div>

                            {/* Select 1: Consumible en Almacén (SearchableSelect) */}
                            <div>
                                <SearchableSelect
                                    label="🖨️ Consumible Disponible en Almacén"
                                    required
                                    icon="🗃️"
                                    options={modalAlmacenamientoOptions}
                                    value={formData.almacenamiento_impresora_id}
                                    onChange={(val) => {
                                        setFormData(prev => ({
                                            ...prev,
                                            almacenamiento_impresora_id: val,
                                            // Resetear distribución casada al cambiar almacén
                                            distribucion_almacenamiento_impresora_id: ''
                                        }));
                                    }}
                                    placeholder="Seleccione el consumible disponible en almacén..."
                                    allLabel={null}
                                    disabled={submitting}
                                    error={formErrors.almacenamiento_impresora_id?.[0] || formErrors.almacenamiento_impresora_id}
                                />

                                {/* Vista Previa del Almacenamiento Seleccionado */}
                                {selectedAlmacenItem && (
                                    <div className="mt-2 p-3 bg-blue-50/70 rounded-xl border border-blue-200/60 text-xs flex items-center justify-between">
                                        <div>
                                            <span className="font-bold text-blue-900">
                                                {selectedAlmacenItem.impresoras?.impresora || 'Impresora'}
                                            </span>
                                            <p className="text-slate-600">
                                                {selectedAlmacenItem.cartuchos?.cartucho || 'Consumible'} — Color: {selectedAlmacenItem.colores?.colore || 'N/A'} ({selectedAlmacenItem.fabricantes?.fabricante || 'N/A'})
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-[10px] font-bold uppercase text-slate-400">Stock Almacén</span>
                                            <p className="font-black text-blue-900 text-sm">
                                                {selectedAlmacenItem.unidades_disponibles} unds
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Select 2: Distribución de Destino (CASADA con el Almacenamiento seleccionado) */}
                            <div>
                                <SearchableSelect
                                    label="🏢 Distribución Asignada (Gerencia / Área Destino)"
                                    required
                                    icon="🏢"
                                    options={modalDistribucionesOptions}
                                    value={formData.distribucion_almacenamiento_impresora_id}
                                    onChange={(val) => setFormData(prev => ({ ...prev, distribucion_almacenamiento_impresora_id: val }))}
                                    placeholder={
                                        formData.almacenamiento_impresora_id
                                            ? (modalDistribucionesOptions.length > 0 ? "Seleccione la gerencia y área de destino..." : "No hay distribuciones para este consumible")
                                            : "Primero seleccione un consumible en almacén..."
                                    }
                                    disabled={submitting || !formData.almacenamiento_impresora_id}
                                    error={formErrors.distribucion_almacenamiento_impresora_id?.[0] || formErrors.distribucion_almacenamiento_impresora_id}
                                />

                                {formData.distribucion_almacenamiento_impresora_id && (
                                    <p className="text-[11px] text-blue-800 font-semibold mt-1">
                                        💡 Unidades disponibles para despachar: <span className="font-bold text-blue-950">{maxAvailableQuantity}</span>
                                    </p>
                                )}
                            </div>

                            {/* Cantidad */}
                            <div>
                                <label className="block text-xs font-bold text-blue-900 mb-1">
                                    🔢 Cantidad a Despachar <span className="text-red-500">*</span>
                                </label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        min="1"
                                        max={maxAvailableQuantity > 0 ? maxAvailableQuantity : undefined}
                                        value={formData.cantidad}
                                        onChange={(e) => setFormData(prev => ({ ...prev, cantidad: e.target.value }))}
                                        placeholder="1"
                                        className={`w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border bg-blue-100/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 transition-all ${
                                            formErrors.cantidad ? 'border-red-400 bg-red-50' : 'border-white/20'
                                        }`}
                                        required
                                        disabled={submitting}
                                    />
                                    {maxAvailableQuantity > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setFormData(prev => ({ ...prev, cantidad: maxAvailableQuantity }))}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2 py-1 bg-blue-900 text-white text-[10px] font-bold rounded-lg hover:bg-blue-800 transition-all cursor-pointer"
                                            title="Despachar el total disponible"
                                        >
                                            Máx ({maxAvailableQuantity})
                                        </button>
                                    )}
                                </div>
                                {formErrors.cantidad && (
                                    <p className="text-[11px] text-red-500 mt-1 font-medium">{formErrors.cantidad[0] || formErrors.cantidad}</p>
                                )}
                            </div>

                            {/* Botones de Acción */}
                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                                <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={handleCloseModal}
                                    className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold transition-all text-xs uppercase tracking-wider text-white shadow-md active:translate-y-0.5 cursor-pointer disabled:opacity-50"
                                    style={{
                                        background: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)',
                                        boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)'
                                    }}
                                >
                                    {submitting ? (
                                        <>
                                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                            <span>Guardando...</span>
                                        </>
                                    ) : (
                                        <span>{modalMode === 'create' ? 'Registrar Salida' : 'Actualizar Salida'}</span>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
