<?php

namespace App\Http\Controllers;

use App\Models\Digitalizacione;
use App\Models\DigitalizacionDocumento;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Exception;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Hash;
use App\Models\AreaAdscrita;
use App\Models\TipoDocumento;
use Illuminate\Http\Request;

class DigitalizacioneController extends Controller
{
    public function index(Request $request)
    {
        abort_if(Gate::denies('digitalizaciones_index'), 403);

        $search_general = trim($request->get('search_general', '') ?: $request->get('search', '') ?: $request->get('busqueda', ''));
        $sort = $request->get('sort', 'created_at');
        $direction = $request->get('direction', 'desc');

        // Validar ordenamiento y dirección
        $direction = in_array($direction, ['asc', 'desc']) ? $direction : 'desc';
        $allowedSorts = ['id', 'created_at', 'cedula', 'nombre_apellido', 'salud'];
        $sort = in_array($sort, $allowedSorts) ? $sort : 'created_at';

        $query = Digitalizacione::query()
            ->with('area_adscrita')
            ->with('documentos.tipo_documento');

        // Filtro por búsqueda general
        if ($search_general) {
            $query->where(function ($q) use ($search_general) {
                $q->where('cedula', 'LIKE', '%' . $search_general . '%')
                    ->orWhere('nombre_apellido', 'LIKE', '%' . $search_general . '%')
                    ->orWhere('salud', 'LIKE', '%' . $search_general . '%')
                    ->orWhereHas('area_adscrita', function ($q2) use ($search_general) {
                        $q2->where('area_adscrita', 'LIKE', '%' . $search_general . '%');
                    });
            });
        }

        // Filtros avanzados directos (combinables entre sí)
        if ($request->filled('area_adscrita_id')) {
            $query->where('area_adscrita_id', $request->area_adscrita_id);
        }

        if ($request->filled('tipo_usuario')) {
            $query->where('salud', $request->tipo_usuario);
        }

        if ($request->filled('tipo_documento_id')) {
            $tipoDocId = $request->tipo_documento_id;
            $query->whereHas('documentos', function ($q) use ($tipoDocId) {
                $q->where('tipo_documento_id', $tipoDocId);
            });
        }

        // Filtros avanzados (compatibilidad con filterType/secondFilter)
        if (request('filterType') && request('secondFilter')) {
            if (request('filterType') == 'area_adscrita_id') {
                $query->where('area_adscrita_id', request('secondFilter'));
            } elseif (request('filterType') == 'tipo_usuario') {
                $query->where('salud', request('secondFilter'));
            }
        }

        // Filtros de texto
        if (request('filterType') && request('search') && in_array(request('filterType'), ['cedula', 'nombre_apellido'])) {
            $query->where(request('filterType'), 'LIKE', '%' . request('search') . '%');
        }

        // Filtro por fecha (combinable o por filterType)
        if ($request->filled('fecha_desde') && $request->filled('fecha_hasta')) {
            $query->whereDate('created_at', '>=', $request->fecha_desde)
                  ->whereDate('created_at', '<=', $request->fecha_hasta);
        } elseif ($request->filled('fecha_desde')) {
            $query->whereDate('created_at', '>=', $request->fecha_desde);
        } elseif ($request->filled('fecha_hasta')) {
            $query->whereDate('created_at', '<=', $request->fecha_hasta);
        }

        $digitalizaciones = $query->orderBy($sort, $direction)->paginate(15);

        if ($request->wantsJson() || $request->is('api/*')) {
            return response()->json([
                'status' => 200,
                'success' => true,
                'data' => [
                    'digitalizaciones' => $digitalizaciones,
                    'areas_adscritas' => AreaAdscrita::all(),
                    'tipo_documentos' => TipoDocumento::all(),
                    'total' => Digitalizacione::count(),
                    'totalDocumentos' => DigitalizacionDocumento::count(),
                    'permissions' => [
                        'can_create' => auth()->user()?->can('digitalizaciones_create') ?? false,
                        'can_edit' => auth()->user()?->can('digitalizaciones_edit') ?? false,
                        'can_destroy' => auth()->user()?->can('digitalizaciones_destroy') ?? false,
                    ]
                ],
                'message' => 'Digitalizaciones obtenidas exitosamente'
            ], 200);
        }

        return view('gestion-humana.digitalizacion_documentos.index', [
            'digitalizaciones' => $digitalizaciones,
            'areas_adscritas' => AreaAdscrita::all(),
            'tipo_documentos' => TipoDocumento::all(),
            'search_general' => $search_general,
            'sort' => $sort,
            'direction' => $direction
        ]);
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        abort_if(Gate::denies('digitalizaciones_create'), 403);
        return view('gestion-humana.digitalizacion_documentos.create', [
            'area_adscritas' => AreaAdscrita::all(),
            'tipo_documentos' => TipoDocumento::all()
        ]);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $request->validate([
            'cedula' => 'required',
            'nombre_apellido' => 'required',
            'pdfs.*' => 'file|mimes:pdf',
            'tipo_documento_id.*' => 'required|exists:tipo_documentos,id'
        ]);

        try {
            DB::beginTransaction();

            // Crear digitalización
            $digitalizacione = new Digitalizacione;
            $digitalizacione->cedula = $request->get('cedula');
            $digitalizacione->nombre_apellido = $request->get('nombre_apellido');
            $digitalizacione->salud = $request->get('salud');
            $digitalizacione->area_adscrita_id = $request->get('area_adscrita_id');
            $digitalizacione->user_id = $request->user()->id;
            $digitalizacione->save();

            // Guardar múltiples PDFs con sus tipos de documento
            if ($request->hasFile('pdfs')) {
                $tipoDocumentos = $request->get('tipo_documento_id', []);
                foreach ($request->file('pdfs') as $index => $pdf) {
                    $fileName = Str::slug(pathinfo($pdf->getClientOriginalName(), PATHINFO_FILENAME), '-') . '.' . $pdf->getClientOriginalExtension();
                    $path = $fileName;

                    while (file_exists(public_path('documentos_ogh/' . $path))) {
                        $path = Str::random(10) . '-' . $fileName;
                    }

                    $pdf->move(public_path('documentos_ogh/'), $path);

                    DigitalizacionDocumento::create([
                        'digitalizacione_id' => $digitalizacione->id,
                        'nombre_archivo' => $pdf->getClientOriginalName(),
                        'ruta' => $path,
                        'user_id' => $request->user()->id,
                        'tipo_documento_id' => $tipoDocumentos[$index] ?? null
                    ]);
                }
            }

            DB::commit();

            if ($request->wantsJson() || $request->ajax() || $request->is('api/*')) {
                return response()->json([
                    'status' => 200,
                    'success' => true,
                    'message' => 'Documento(s) digitalizado(s) correctamente',
                    'data' => $digitalizacione->load('area_adscrita', 'documentos.tipo_documento')
                ]);
            }

            return redirect()->route('gestion-humana.digitalizacion_documentos.index')
                ->with('success', 'Documento(s) digitalizado(s) correctamente');
        } catch (Exception $e) {
            DB::rollBack();
            if ($request->wantsJson() || $request->ajax() || $request->is('api/*')) {
                return response()->json(['status' => 500, 'success' => false, 'message' => $e->getMessage()], 500);
            }
            return back()->withErrors(['error' => $e->getMessage()]);
        }
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit($id)
    {
        abort_if(Gate::denies('digitalizaciones_edit'), 403);
        $digitalizacione = Digitalizacione::with('documentos.tipo_documento')->find($id);
        return view('gestion-humana.digitalizacion_documentos.edit', [
            'digitalizacione' => $digitalizacione,
            'area_adscritas' => AreaAdscrita::all(),
            'tipo_documentos' => TipoDocumento::all()
        ]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, Digitalizacione $digitalizacione)
    {
        try {
            DB::beginTransaction();

            // Actualizar datos principales
            $digitalizacione->update([
                'cedula' => $request->get('cedula'),
                'nombre_apellido' => $request->get('nombre_apellido'),
                'salud' => $request->get('salud'),
                'area_adscrita_id' => $request->get('area_adscrita_id'),
            ]);

            // Actualizar tipos de documento de documentos existentes
            if ($request->has('tipo_documento_existente')) {
                foreach ($request->get('tipo_documento_existente') as $documentoId => $tipoDocumentoId) {
                    $documento = DigitalizacionDocumento::find($documentoId);
                    if ($documento) {
                        $documento->update(['tipo_documento_id' => $tipoDocumentoId]);
                    }
                }
            }

            // Agregar nuevos PDFs si se proporcionan
            if ($request->hasFile('pdfs')) {
                $tipoDocumentos = $request->get('tipo_documento_id', []);
                foreach ($request->file('pdfs') as $index => $pdf) {
                    $fileName = Str::slug(pathinfo($pdf->getClientOriginalName(), PATHINFO_FILENAME), '-') . '.' . $pdf->getClientOriginalExtension();
                    $path = $fileName;

                    while (file_exists(public_path('documentos_ogh/' . $path))) {
                        $path = Str::random(10) . '-' . $fileName;
                    }

                    $pdf->move(public_path('documentos_ogh/'), $path);

                    DigitalizacionDocumento::create([
                        'digitalizacione_id' => $digitalizacione->id,
                        'nombre_archivo' => $pdf->getClientOriginalName(),
                        'ruta' => $path,
                        'user_id' => $request->user()->id,
                        'tipo_documento_id' => $tipoDocumentos[$index] ?? null
                    ]);
                }
            }

            DB::commit();

            if ($request->wantsJson() || $request->ajax() || $request->is('api/*')) {
                return response()->json([
                    'status' => 200,
                    'success' => true,
                    'message' => 'Documento actualizado correctamente',
                    'data' => $digitalizacione->load('area_adscrita', 'documentos.tipo_documento')
                ]);
            }

            return redirect()->route('gestion-humana.digitalizacion_documentos.index')
                ->with('success', 'Documento actualizado correctamente');
        } catch (Exception $e) {
            DB::rollBack();
            if ($request->wantsJson() || $request->ajax() || $request->is('api/*')) {
                return response()->json(['status' => 500, 'success' => false, 'message' => $e->getMessage()], 500);
            }
            return back()->withErrors(['error' => $e->getMessage()]);
        }
    }

    /**
     * Eliminar un documento específico
     */
    public function destroyDocumento(DigitalizacionDocumento $documento)
    {
        try {
            DB::beginTransaction();

            // Eliminar archivo físico
            if ($documento->ruta && file_exists(public_path('documentos_ogh/' . $documento->ruta))) {
                unlink(public_path('documentos_ogh/' . $documento->ruta));
            }

            $digitalizacione_id = $documento->digitalizacione_id;
            $documento->delete();

            DB::commit();

            if (request()->wantsJson() || request()->ajax() || request()->is('api/*')) {
                return response()->json([
                    'status' => 200,
                    'success' => true,
                    'message' => 'Documento eliminado correctamente'
                ]);
            }

            return redirect()->route('gestion-humana.digitalizacion_documentos.edit', $digitalizacione_id)
                ->with('success', 'Documento eliminado correctamente');
        } catch (Exception $e) {
            DB::rollBack();
            if (request()->wantsJson() || request()->ajax() || request()->is('api/*')) {
                return response()->json(['status' => 500, 'success' => false, 'message' => $e->getMessage()], 500);
            }
            return back()->withErrors(['error' => $e->getMessage()]);
        }
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Digitalizacione $digitalizacione)
    {
        abort_if(Gate::denies('digitalizaciones_destroy'), 403);

        try {
            DB::beginTransaction();

            // Eliminar todos los documentos asociados
            foreach ($digitalizacione->documentos as $doc) {
                if ($doc->ruta && file_exists(public_path('documentos_ogh/' . $doc->ruta))) {
                    @unlink(public_path('documentos_ogh/' . $doc->ruta));
                }
                $doc->delete();
            }

            $digitalizacione->delete();

            DB::commit();

            if (request()->wantsJson() || request()->ajax() || request()->is('api/*')) {
                return response()->json([
                    'status' => 200,
                    'success' => true,
                    'message' => 'Expediente eliminado correctamente'
                ]);
            }

            return redirect()->route('gestion-humana.digitalizacion_documentos.index')
                ->with('success', 'Documento(s) eliminado(s) correctamente');
        } catch (Exception $e) {
            DB::rollBack();
            if (request()->wantsJson() || request()->ajax() || request()->is('api/*')) {
                return response()->json(['status' => 500, 'success' => false, 'message' => $e->getMessage()], 500);
            }
            return back()->withErrors(['error' => $e->getMessage()]);
        }
    }

    public function destroyMultiple(Request $request)
    {
        abort_if(Gate::denies('digitalizaciones_destroy'), 403);

        $request->validate([
            'ids' => 'required',
            'password' => 'required|string',
        ]);

        if (!Hash::check($request->password, auth()->user()->password)) {
            return response()->json(['success' => false, 'message' => 'La contraseña ingresada es incorrecta.'], 422);
        }

        $ids = is_array($request->ids) ? $request->ids : json_decode($request->ids, true);
        if (!is_array($ids) || count($ids) === 0) {
            return response()->json(['success' => false, 'message' => 'No se seleccionaron expedientes para eliminar.'], 422);
        }

        DB::beginTransaction();
        try {
            $digitalizaciones = Digitalizacione::whereIn('id', $ids)->with('documentos')->get();
            $count = count($digitalizaciones);
            foreach ($digitalizaciones as $dig) {
                foreach ($dig->documentos as $doc) {
                    if ($doc->ruta && file_exists(public_path('documentos_ogh/' . $doc->ruta))) {
                        @unlink(public_path('documentos_ogh/' . $doc->ruta));
                    }
                    $doc->delete();
                }
                $dig->delete();
            }
            DB::commit();

            return response()->json(['success' => true, 'message' => "Se eliminaron {$count} expedientes correctamente."]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json(['success' => false, 'message' => 'Error al eliminar expedientes: ' . $e->getMessage()], 500);
        }
    }

    public function destroyAll(Request $request)
    {
        abort_if(Gate::denies('digitalizaciones_destroy'), 403);

        $request->validate([
            'password' => 'required|string',
        ]);

        if (!Hash::check($request->password, auth()->user()->password)) {
            return response()->json(['success' => false, 'message' => 'La contraseña ingresada es incorrecta.'], 422);
        }

        DB::beginTransaction();
        try {
            $digitalizaciones = Digitalizacione::with('documentos')->get();
            $count = count($digitalizaciones);
            foreach ($digitalizaciones as $dig) {
                foreach ($dig->documentos as $doc) {
                    if ($doc->ruta && file_exists(public_path('documentos_ogh/' . $doc->ruta))) {
                        @unlink(public_path('documentos_ogh/' . $doc->ruta));
                    }
                    $doc->delete();
                }
                $dig->delete();
            }
            DB::commit();

            return response()->json(['success' => true, 'message' => "Se eliminaron todos los expedientes ({$count}) correctamente."]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json(['success' => false, 'message' => 'Error al eliminar todos los expedientes: ' . $e->getMessage()], 500);
        }
    }
}
