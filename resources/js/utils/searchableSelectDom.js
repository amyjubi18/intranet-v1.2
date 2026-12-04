/**
 * Convierte un <select> HTML tradicional (en vistas Blade) en un selector interactivo
 * con buscador e identidad visual idéntica a SearchableSelect.jsx.
 */
export function initSearchableSelect(target, config = {}) {
    const select = typeof target === 'string' ? document.querySelector(target) : target;
    if (!select || select.dataset.searchableInit === '1') return null;

    select.dataset.searchableInit = '1';

    const icon = config.icon || select.dataset.icon || '📋';
    const allLabel = config.allLabel !== undefined ? config.allLabel : (select.dataset.allLabel ?? '');
    const placeholderFallback = config.placeholder || select.dataset.placeholder || 'Seleccionar...';

    // Ocultar el select original manteniendo su participación en el formulario
    select.classList.add('hidden');

    const wrapper = document.createElement('div');
    wrapper.className = 'relative w-full z-20';
    select.parentNode.insertBefore(wrapper, select.nextSibling);

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = config.triggerClass ||
        'w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-blue-200/60 bg-[#f0f5ff] hover:bg-white text-slate-800 transition-all text-left focus:outline-none focus:ring-2 focus:ring-blue-500/50 cursor-pointer';

    const leftSpan = document.createElement('div');
    leftSpan.className = 'flex items-center gap-2 truncate';

    const iconSpan = document.createElement('span');
    iconSpan.className = 'text-sm flex-shrink-0';
    iconSpan.textContent = icon;

    const textSpan = document.createElement('span');
    textSpan.className = 'truncate';

    leftSpan.appendChild(iconSpan);
    leftSpan.appendChild(textSpan);

    const rightSpan = document.createElement('div');
    rightSpan.className = 'flex items-center gap-1 flex-shrink-0';

    const arrowSpan = document.createElement('span');
    arrowSpan.className = 'text-slate-400 text-[10px] transition-transform';
    arrowSpan.textContent = '▼';
    rightSpan.appendChild(arrowSpan);

    trigger.appendChild(leftSpan);
    trigger.appendChild(rightSpan);
    wrapper.appendChild(trigger);

    const menu = document.createElement('div');
    menu.className = 'select-spring-menu hidden absolute z-[100] left-0 mt-1 w-full min-w-[240px] bg-white border border-slate-200 rounded-2xl shadow-2xl p-2.5 ring-1 ring-black/5';

    const searchWrap = document.createElement('div');
    searchWrap.className = 'relative mb-2';
    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.placeholder = 'Buscar en la lista...';
    searchInput.className = 'w-full pl-7 pr-3 py-1.5 text-xs bg-slate-50 rounded-xl border border-slate-200 focus:border-blue-500 focus:bg-white focus:outline-none transition-all';
    const searchIcon = document.createElement('span');
    searchIcon.className = 'absolute left-2.5 top-1.5 text-xs text-slate-400';
    searchIcon.textContent = '🔍';
    searchWrap.appendChild(searchInput);
    searchWrap.appendChild(searchIcon);

    const listEl = document.createElement('div');
    listEl.className = 'max-h-48 overflow-y-auto space-y-1 text-xs pr-0.5';

    menu.appendChild(searchWrap);
    menu.appendChild(listEl);
    wrapper.appendChild(menu);

    let isOpen = false;

    const renderTriggerText = () => {
        const currentVal = select.value;
        const selectedOpt = Array.from(select.options).find(o => String(o.value) === String(currentVal));
        const isDisabled = select.disabled;

        if (isDisabled) {
            trigger.disabled = true;
            trigger.className = 'w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed text-left';
        } else {
            trigger.disabled = false;
            trigger.className = config.triggerClass ||
                'w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-blue-200/60 bg-[#f0f5ff] hover:bg-white text-slate-800 transition-all text-left focus:outline-none focus:ring-2 focus:ring-blue-500/50 cursor-pointer';
        }

        if (selectedOpt && selectedOpt.value !== '') {
            textSpan.textContent = selectedOpt.textContent.trim();
            textSpan.classList.remove('text-slate-400');
        } else {
            const emptyOpt = Array.from(select.options).find(o => o.value === '');
            textSpan.textContent = allLabel || (emptyOpt ? emptyOpt.textContent.trim() : placeholderFallback);
            textSpan.classList.add('text-slate-400');
        }
    };

    const renderList = () => {
        listEl.innerHTML = '';
        const q = (searchInput.value || '').trim().toLowerCase();
        const opts = Array.from(select.options);
        const currentVal = select.value;

        let visibleCount = 0;

        opts.forEach(opt => {
            if (opt.hidden || opt.disabled) return;
            const labelText = (opt.textContent || '').trim();
            if (opt.value === '') {
                if (!q) {
                    const emptyItem = document.createElement('div');
                    emptyItem.className = `select-spring-item px-3 py-2 rounded-xl cursor-pointer font-medium transition-all ${
                        !currentVal ? 'bg-blue-900 text-white font-bold shadow-xs' : 'text-slate-600 hover:bg-blue-50'
                    }`;
                    emptyItem.textContent = allLabel || labelText || placeholderFallback;
                    emptyItem.addEventListener('click', () => {
                        select.value = '';
                        closeMenu();
                        renderTriggerText();
                        select.dispatchEvent(new Event('change', { bubbles: true }));
                    });
                    listEl.appendChild(emptyItem);
                    visibleCount++;
                }
                return;
            }

            if (q && !labelText.toLowerCase().includes(q)) return;

            const item = document.createElement('div');
            const isSelected = String(opt.value) === String(currentVal);
            item.className = `select-spring-item px-3 py-2 rounded-xl cursor-pointer font-medium transition-all flex items-center justify-between gap-2 ${
                isSelected ? 'bg-blue-900 text-white font-bold shadow-xs' : 'text-slate-700 hover:bg-blue-50'
            }`;

            const lbl = document.createElement('span');
            lbl.className = 'truncate';
            lbl.textContent = labelText;
            item.appendChild(lbl);

            item.addEventListener('click', () => {
                select.value = opt.value;
                closeMenu();
                renderTriggerText();
                select.dispatchEvent(new Event('change', { bubbles: true }));
            });

            listEl.appendChild(item);
            visibleCount++;
        });

        if (visibleCount === 0) {
            const emptyMsg = document.createElement('div');
            emptyMsg.className = 'px-3 py-2 text-center text-xs text-slate-400 font-medium';
            emptyMsg.textContent = 'Sin coincidencias';
            listEl.appendChild(emptyMsg);
        }
    };

    const openMenu = () => {
        if (select.disabled) return;
        isOpen = true;
        wrapper.classList.remove('z-20');
        wrapper.classList.add('z-[99]');
        if (wrapper.parentElement) {
            wrapper.parentElement.style.zIndex = '99';
            wrapper.parentElement.style.position = 'relative';
        }
        menu.classList.remove('hidden');
        arrowSpan.classList.add('rotate-180');
        searchInput.value = '';
        renderList();
        setTimeout(() => searchInput.focus(), 10);
    };

    const closeMenu = () => {
        isOpen = false;
        wrapper.classList.remove('z-[99]');
        wrapper.classList.add('z-20');
        if (wrapper.parentElement) {
            wrapper.parentElement.style.zIndex = '';
        }
        menu.classList.add('hidden');
        arrowSpan.classList.remove('rotate-180');
    };

    trigger.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (isOpen) {
            closeMenu();
        } else {
            openMenu();
        }
    });

    searchInput.addEventListener('input', renderList);
    searchInput.addEventListener('click', (e) => e.stopPropagation());

    document.addEventListener('mousedown', (e) => {
        if (isOpen && !wrapper.contains(e.target)) {
            closeMenu();
        }
    });

    // Sincronizar si el DOM del select o su value cambian externamente
    select.addEventListener('change', () => {
        renderTriggerText();
        if (isOpen) renderList();
    });

    // Soporte para validación requerida del formulario padre
    const parentForm = select.closest('form');
    if (parentForm && !parentForm.dataset.searchableSubmitHook) {
        parentForm.dataset.searchableSubmitHook = '1';
        parentForm.addEventListener('submit', (e) => {
            const requiredSelects = parentForm.querySelectorAll('select[data-searchable-init="1"][required]');
            for (const reqSel of requiredSelects) {
                if (!reqSel.disabled && !reqSel.value) {
                    e.preventDefault();
                    reqSel._syncSearchable?.();
                    const trig = reqSel.nextElementSibling?.querySelector('button');
                    if (trig) {
                        trig.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        trig.focus();
                        trig.click();
                    }
                    break;
                }
            }
        });
    }

    select._syncSearchable = () => {
        renderTriggerText();
        if (isOpen) renderList();
    };

    renderTriggerText();
    return select._syncSearchable;
}

export function syncSearchableSelect(target) {
    const select = typeof target === 'string' ? document.querySelector(target) : target;
    if (select && typeof select._syncSearchable === 'function') {
        select._syncSearchable();
    }
}
