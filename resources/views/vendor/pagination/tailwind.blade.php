@if ($paginator->total() > 0)
    @php
        $currentPage = $paginator->currentPage();
        $lastPage = $paginator->lastPage();
        $windowCount = min(5, $lastPage);
    @endphp
    <nav role="navigation" aria-label="Navegación de páginas" class="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div class="text-xs font-semibold text-slate-600">
            Mostrando {{ $paginator->count() }} de {{ $paginator->total() }} resultado(s)
            @if ($lastPage > 1)
                (Página {{ $currentPage }} de {{ $lastPage }})
            @endif
        </div>

        @if ($paginator->hasPages())
            <div class="flex items-center gap-1.5 flex-wrap justify-center">
                @if ($paginator->onFirstPage())
                    <span aria-disabled="true" class="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-300 cursor-not-allowed">
                        ◀ Anterior
                    </span>
                @else
                    <a href="{{ $paginator->previousPageUrl() }}" rel="prev" class="px-3 py-2 rounded-xl text-xs font-bold transition-all bg-white text-slate-700 hover:bg-blue-50 border border-slate-200">
                        ◀ Anterior
                    </a>
                @endif

                @for ($i = 0; $i < $windowCount; $i++)
                    @php
                        if ($lastPage <= 5) {
                            $pageNum = $i + 1;
                        } elseif ($currentPage <= 3) {
                            $pageNum = $i + 1;
                        } elseif ($currentPage >= $lastPage - 2) {
                            $pageNum = $lastPage - 4 + $i;
                        } else {
                            $pageNum = $currentPage - 2 + $i;
                        }
                    @endphp
                    @if ($pageNum === $currentPage)
                        <span aria-current="page" class="inline-flex items-center justify-center w-8 h-8 rounded-xl text-xs font-bold bg-blue-900 text-white shadow-sm">
                            {{ $pageNum }}
                        </span>
                    @else
                        <a href="{{ $paginator->url($pageNum) }}" class="inline-flex items-center justify-center w-8 h-8 rounded-xl text-xs font-bold transition-all bg-white text-slate-700 hover:bg-blue-50 border border-slate-200" aria-label="Ir a página {{ $pageNum }}">
                            {{ $pageNum }}
                        </a>
                    @endif
                @endfor

                @if ($paginator->hasMorePages())
                    <a href="{{ $paginator->nextPageUrl() }}" rel="next" class="px-3 py-2 rounded-xl text-xs font-bold transition-all bg-white text-slate-700 hover:bg-blue-50 border border-slate-200">
                        Siguiente ▶
                    </a>
                @else
                    <span aria-disabled="true" class="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-300 cursor-not-allowed">
                        Siguiente ▶
                    </span>
                @endif
            </div>
        @endif
    </nav>
@endif
