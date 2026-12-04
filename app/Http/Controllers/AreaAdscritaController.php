<?php

namespace App\Http\Controllers;

use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\DB;
use App\Models\AreaAdscrita;
use Illuminate\Http\Request;

class AreaAdscritaController extends Controller
{
    public function index(Request $request)
    {
        abort_if(Gate::denies('area_adscrita_index'), 403);

        $search = trim($request->get('search', '') ?: $request->get('busqueda', ''));
        $sort = $request->get('sort', 'area_adscrita');
        $direction = $request->get('direction', 'asc');

        $direction = in_array($direction, ['asc', 'desc']) ? $direction : 'asc';
        $allowedSorts = ['area_adscrita', 'id', 'created_at'];
        $sort = in_array($sort, $allowedSorts) ? $sort : 'area_adscrita';

        $query = AreaAdscrita::query();

        if ($request->filled('area_adscrita_id')) {
            $query->where('id', $request->area_adscrita_id);
        }

        if (!empty($search)) {
            $query->where('area_adscrita', 'LIKE', '%' . $search . '%');
        }

        $area_adscritas = $query->orderBy($sort, $direction)->paginate(15);
        $all_areas_adscritas = AreaAdscrita::orderBy('area_adscrita', 'asc')->get(['id', 'area_adscrita']);

        if ($request->wantsJson() || $request->ajax() || $request->is('api/*')) {
            return response()->json([
                'status' => 200,
                'success' => true,
                'data' => [
                    'area_adscritas' => $area_adscritas,
                    'all_areas_adscritas' => $all_areas_adscritas,
                    'permissions' => [
                        'can_create' => Gate::allows('area_adscrita_create'),
                        'can_edit' => Gate::allows('area_adscrita_edit'),
                        'can_destroy' => Gate::allows('area_adscrita_destroy'),
                    ]
                ]
            ]);
        }

        return view('gestion-humana.area_adscrita.index', compact('area_adscritas', 'search', 'sort', 'direction'));
    }

    public function create(AreaAdscrita $area_adscrita)
    {
        abort_if(Gate::denies('area_adscrita_create'), 403);
        return view('gestion-humana.area_adscrita.create', ['area_adscrita' => $area_adscrita]);
    }

    public function store(Request $request)
    {
        abort_if(Gate::denies('area_adscrita_create'), 403);

        $request->validate([
            'area_adscrita' => 'required|string|max:255|unique:area_adscritas,area_adscrita',
        ]);

        $area_adscrita = AreaAdscrita::create([
            'area_adscrita' => $request->area_adscrita
        ]);

        if ($request->wantsJson() || $request->ajax() || $request->is('api/*')) {
            return response()->json([
                'status' => 200,
                'success' => true,
                'message' => 'Área adscrita creada exitosamente.',
                'data' => $area_adscrita
            ]);
        }

        return redirect()->route('gestion-humana.area_adscrita.index')->with('status', 'Área adscrita creada exitosamente.');
    }

    public function edit(AreaAdscrita $area_adscrita)
    {
        abort_if(Gate::denies('area_adscrita_edit'), 403);
        return view('gestion-humana.area_adscrita.edit', compact('area_adscrita'));
    }

    public function update(Request $request, AreaAdscrita $area_adscrita)
    {
        abort_if(Gate::denies('area_adscrita_edit'), 403);

        $request->validate([
            'area_adscrita' => 'required|string|max:255|unique:area_adscritas,area_adscrita,' . $area_adscrita->id,
        ]);

        $area_adscrita->update($request->only('area_adscrita'));

        if ($request->wantsJson() || $request->ajax() || $request->is('api/*')) {
            return response()->json([
                'status' => 200,
                'success' => true,
                'message' => 'Área adscrita actualizada correctamente.',
                'data' => $area_adscrita
            ]);
        }

        return redirect()->route('gestion-humana.area_adscrita.index')->with('status', 'Área adscrita actualizada correctamente.');
    }

    public function destroy(AreaAdscrita $area_adscrita, Request $request)
    {
        abort_if(Gate::denies('area_adscrita_destroy'), 403);

        $area_adscrita->delete();

        if ($request->wantsJson() || $request->ajax() || $request->is('api/*')) {
            return response()->json([
                'status' => 200,
                'success' => true,
                'message' => 'Área adscrita eliminada correctamente.'
            ]);
        }

        return redirect()->route('gestion-humana.area_adscrita.index')->with('status', 'Área adscrita eliminada correctamente.');
    }
}
