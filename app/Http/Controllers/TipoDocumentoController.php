<?php

namespace App\Http\Controllers;

use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\DB;
use App\Models\TipoDocumento;
use Illuminate\Http\Request;

class TipoDocumentoController extends Controller
{
    public function index(Request $request)
    {
        abort_if(Gate::denies('tipo_documento_index'), 403);

        $search = trim($request->get('search', '') ?: $request->get('busqueda', ''));
        $sort = $request->get('sort', 'tipo_documento');
        $direction = $request->get('direction', 'asc');

        $direction = in_array($direction, ['asc', 'desc']) ? $direction : 'asc';
        $allowedSorts = ['tipo_documento', 'id', 'created_at'];
        $sort = in_array($sort, $allowedSorts) ? $sort : 'tipo_documento';

        $query = TipoDocumento::query();

        if ($request->filled('tipo_documento_id')) {
            $query->where('id', $request->tipo_documento_id);
        }

        if (!empty($search)) {
            $query->where('tipo_documento', 'LIKE', '%' . $search . '%');
        }

        $tipo_documentos = $query->orderBy($sort, $direction)->paginate(15);
        $all_tipo_documentos = TipoDocumento::orderBy('tipo_documento', 'asc')->get(['id', 'tipo_documento']);

        if ($request->wantsJson() || $request->ajax() || $request->is('api/*')) {
            return response()->json([
                'status' => 200,
                'success' => true,
                'data' => [
                    'tipo_documentos' => $tipo_documentos,
                    'all_tipo_documentos' => $all_tipo_documentos,
                    'permissions' => [
                        'can_create' => Gate::allows('tipo_documento_create'),
                        'can_edit' => Gate::allows('tipo_documento_edit'),
                        'can_destroy' => Gate::allows('tipo_documento_destroy'),
                    ]
                ]
            ]);
        }

        return view('gestion-humana.tipo_documentos.index', compact('tipo_documentos', 'search', 'sort', 'direction'));
    }

    public function create(TipoDocumento $tipo_documento)
    {
        abort_if(Gate::denies('tipo_documento_create'), 403);
        return view('gestion-humana.tipo_documentos.create', ['tipo_documento' => $tipo_documento]);
    }

    public function store(Request $request)
    {
        abort_if(Gate::denies('tipo_documento_create'), 403);

        $request->validate([
            'tipo_documento' => 'required|string|max:255|unique:tipo_documentos,tipo_documento',
        ]);

        $tipo_documento = TipoDocumento::create([
            'tipo_documento' => $request->tipo_documento
        ]);

        if ($request->wantsJson() || $request->ajax() || $request->is('api/*')) {
            return response()->json([
                'status' => 200,
                'success' => true,
                'message' => 'Tipo de documento creado exitosamente.',
                'data' => $tipo_documento
            ]);
        }

        return redirect()->route('gestion-humana.tipo_documentos.index')->with('status', 'Tipo de documento creado exitosamente.');
    }

    public function edit(TipoDocumento $tipo_documento)
    {
        abort_if(Gate::denies('tipo_documento_edit'), 403);
        return view('gestion-humana.tipo_documentos.edit', compact('tipo_documento'));
    }

    public function update(Request $request, TipoDocumento $tipo_documento)
    {
        abort_if(Gate::denies('tipo_documento_edit'), 403);

        $request->validate([
            'tipo_documento' => 'required|string|max:255|unique:tipo_documentos,tipo_documento,' . $tipo_documento->id,
        ]);

        $tipo_documento->update($request->only('tipo_documento'));

        if ($request->wantsJson() || $request->ajax() || $request->is('api/*')) {
            return response()->json([
                'status' => 200,
                'success' => true,
                'message' => 'Tipo de documento actualizado correctamente.',
                'data' => $tipo_documento
            ]);
        }

        return redirect()->route('gestion-humana.tipo_documentos.index')->with('status', 'Tipo de documento actualizado correctamente.');
    }

    public function destroy(TipoDocumento $tipo_documento, Request $request)
    {
        abort_if(Gate::denies('tipo_documento_destroy'), 403);

        $tipo_documento->delete();

        if ($request->wantsJson() || $request->ajax() || $request->is('api/*')) {
            return response()->json([
                'status' => 200,
                'success' => true,
                'message' => 'Tipo de documento eliminado correctamente.'
            ]);
        }

        return redirect()->route('gestion-humana.tipo_documentos.index')->with('status', 'Tipo de documento eliminado correctamente.');
    }
}
