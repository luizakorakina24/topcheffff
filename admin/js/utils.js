/* =========================================================
   Общие утилиты панели управления
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};
    const U = {};

    const ESC_MAP = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    };

    U.esc = function (value) {
        return String(value === null || value === undefined ? '' : value)
            .replace(/[&<>"']/g, function (ch) { return ESC_MAP[ch]; });
    };

    U.uid = function (prefix) {
        return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    };

    U.initials = function (name) {
        const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return '?';
        if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
        return (parts[0][0] + parts[1][0]).toUpperCase();
    };

    U.clamp = function (n, min, max) {
        return Math.min(max, Math.max(min, n));
    };

    U.sum = function (arr, key) {
        return (arr || []).reduce(function (acc, item) {
            return acc + (key ? Number(item[key]) || 0 : Number(item) || 0);
        }, 0);
    };

    U.by = function (key, dir) {
        const sign = dir === 'desc' ? -1 : 1;
        return function (a, b) {
            const av = typeof key === 'function' ? key(a) : a[key];
            const bv = typeof key === 'function' ? key(b) : b[key];
            if (av === bv) return 0;
            return av > bv ? sign : -sign;
        };
    };

    U.clone = function (obj) {
        return JSON.parse(JSON.stringify(obj));
    };

    /* ------------------------- Даты ------------------------- */

    U.asDate = function (value) {
        if (!value) return null;
        const d = value instanceof Date ? value : new Date(value);
        return isNaN(d.getTime()) ? null : d;
    };

    U.fmtDate = function (value) {
        const d = U.asDate(value);
        if (!d) return '—';
        return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
    };

    U.fmtShortDate = function (value) {
        const d = U.asDate(value);
        if (!d) return '—';
        return d.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' });
    };

    U.fmtTime = function (value) {
        const d = U.asDate(value);
        if (!d) return '—';
        return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    };

    U.fmtDateTime = function (value) {
        const d = U.asDate(value);
        if (!d) return '—';
        return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
            ', ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    };

    U.fmtWeekday = function (value) {
        const d = U.asDate(value);
        if (!d) return '';
        return d.toLocaleDateString('ru-RU', { weekday: 'short' });
    };

    U.fmtDuration = function (minutes) {
        const m = Math.max(0, Math.round(Number(minutes) || 0));
        if (m < 60) return m + ' мин';
        const h = Math.floor(m / 60);
        const rest = m % 60;
        return h + ' ч' + (rest ? ' ' + rest + ' мин' : '');
    };

    U.dateInput = function (value) {
        const d = U.asDate(value);
        if (!d) return '';
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return d.getFullYear() + '-' + m + '-' + day;
    };

    U.datetimeInput = function (value) {
        const d = U.asDate(value);
        if (!d) return '';
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        return U.dateInput(d) + 'T' + hh + ':' + mm;
    };

    U.todayInput = function () {
        return U.dateInput(new Date());
    };

    U.daysAgoInput = function (days) {
        const d = new Date();
        d.setDate(d.getDate() - (Number(days) || 0));
        return U.dateInput(d);
    };

    U.dayKey = function (value) {
        return U.dateInput(value);
    };

    U.startOfDay = function (value) {
        const d = value ? new Date(value) : new Date();
        d.setHours(0, 0, 0, 0);
        return d;
    };

    U.endOfDay = function (value) {
        const d = value ? new Date(value) : new Date();
        d.setHours(23, 59, 59, 999);
        return d;
    };

    U.inRange = function (value, from, to) {
        const d = U.asDate(value);
        if (!d) return false;
        if (from && d < U.startOfDay(from)) return false;
        if (to && d > U.endOfDay(to)) return false;
        return true;
    };

    U.minutesBetween = function (a, b) {
        const da = U.asDate(a);
        const db = U.asDate(b);
        if (!da || !db) return 0;
        return Math.max(0, Math.round((db - da) / 60000));
    };

    /* ------------------------- Деньги ------------------------- */

    U.money = function (value) {
        const settings = (window.App && App.db && App.db.data && App.db.data.settings) || {};
        const currency = settings.currency || '₽';
        const n = Number(value) || 0;
        return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(n) + ' ' + currency;
    };

    U.number = function (value, digits) {
        return new Intl.NumberFormat('ru-RU', {
            minimumFractionDigits: digits || 0,
            maximumFractionDigits: digits || 0
        }).format(Number(value) || 0);
    };

    U.percent = function (part, total) {
        if (!total) return 0;
        return Math.round((Number(part) / Number(total)) * 100);
    };

    /* ------------------------- Цвета / бейджи ------------------------- */

    U.hexToRgb = function (hex) {
        let h = String(hex || '').replace('#', '').trim();
        if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
        if (!/^[0-9a-fA-F]{6}$/.test(h)) return { r: 107, g: 114, b: 128 };
        return {
            r: parseInt(h.slice(0, 2), 16),
            g: parseInt(h.slice(2, 4), 16),
            b: parseInt(h.slice(4, 6), 16)
        };
    };

    U.tint = function (hex, amount) {
        const rgb = U.hexToRgb(hex);
        const a = amount === undefined ? 0.13 : amount;
        return 'rgba(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ', ' + a + ')';
    };

    U.badge = function (text, color, extraClass) {
        const c = color || '#6B7280';
        return '<span class="badge ' + (extraClass || '') + '" style="background:' + U.tint(c) + ';color:' +
            U.esc(c) + '">' + U.esc(text) + '</span>';
    };

    U.statusBadge = function (status) {
        if (!status) return U.badge('Неизвестно', '#6B7280');
        return U.badge(status.name, status.color);
    };

    U.courierBadge = function (state) {
        const map = {
            free: { label: 'Свободен', color: '#2E7D32' },
            busy: { label: 'На доставке', color: '#5A5FE0' },
            offline: { label: 'Не на смене', color: '#9CA3AF' }
        };
        const item = map[state] || map.offline;
        return U.badge(item.label, item.color);
    };

    /* ------------------------- Иконки ------------------------- */

    U.icon = function (name, cls) {
        return '<svg class="icon ' + (cls || '') + '" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
    };

    /* ------------------------- Тосты ------------------------- */

    function toastStack() {
        let stack = document.querySelector('.toast-stack');
        if (!stack) {
            stack = document.createElement('div');
            stack.className = 'toast-stack';
            document.body.appendChild(stack);
        }
        return stack;
    }

    U.toast = function (message, type) {
        const map = {
            success: { icon: 'check', cls: 'toast--success' },
            error: { icon: 'alert', cls: 'toast--error' },
            info: { icon: 'alert', cls: 'toast--info' }
        };
        const meta = map[type] || map.info;
        const toast = document.createElement('div');
        toast.className = 'toast ' + meta.cls;
        toast.innerHTML = '<span class="toast__icon">' + U.icon(meta.icon) + '</span><div>' + U.esc(message) + '</div>';
        toastStack().appendChild(toast);
        setTimeout(function () {
            toast.classList.add('is-leaving');
            setTimeout(function () { toast.remove(); }, 220);
        }, 3800);
    };

    /* ------------------------- Модальные окна ------------------------- */

    U.modal = function (options) {
        const opts = options || {};
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML =
            '<div class="modal ' + (opts.size || '') + '" role="dialog" aria-modal="true">' +
                '<div class="modal__head">' +
                    '<div><h3>' + U.esc(opts.title || '') + '</h3>' +
                    (opts.subtitle ? '<p>' + U.esc(opts.subtitle) + '</p>' : '') + '</div>' +
                    '<button type="button" class="icon-btn" data-close aria-label="Закрыть">' + U.icon('x') + '</button>' +
                '</div>' +
                '<div class="modal__body">' + (opts.body || '') + '</div>' +
                (opts.footer ? '<div class="modal__foot">' + opts.footer + '</div>' : '') +
            '</div>';

        document.body.appendChild(overlay);
        document.body.classList.add('modal-open');

        let closed = false;
        function close() {
            if (closed) return;
            closed = true;
            overlay.classList.remove('open');
            document.removeEventListener('keydown', onKey);
            setTimeout(function () {
                overlay.remove();
                if (!document.querySelector('.modal-overlay')) {
                    document.body.classList.remove('modal-open');
                }
            }, 160);
            if (typeof opts.onClose === 'function') opts.onClose();
        }

        function onKey(e) {
            if (e.key === 'Escape' && opts.dismissible !== false) close();
        }

        overlay.addEventListener('click', function (e) {
            if (e.target === overlay && opts.dismissible !== false) close();
            if (e.target.closest && e.target.closest('[data-close]')) close();
        });
        document.addEventListener('keydown', onKey);

        requestAnimationFrame(function () { overlay.classList.add('open'); });

        setTimeout(function () {
            const focusable = overlay.querySelector('input:not([type="hidden"]), select, textarea, button');
            if (focusable) focusable.focus();
        }, 60);

        return {
            overlay: overlay,
            root: overlay.querySelector('.modal'),
            close: close
        };
    };

    U.confirm = function (options) {
        const opts = typeof options === 'string' ? { message: options } : (options || {});
        return new Promise(function (resolve) {
            let settled = false;
            function done(value) {
                if (settled) return;
                settled = true;
                resolve(value);
            }
            const modal = U.modal({
                title: opts.title || 'Подтвердите действие',
                body: '<p class="confirm-text">' + (opts.html || U.esc(opts.message || '')) + '</p>',
                footer:
                    '<button type="button" class="btn btn--ghost" data-close>' + U.esc(opts.cancelText || 'Отмена') + '</button>' +
                    '<button type="button" class="btn ' + (opts.danger ? 'btn--danger' : 'btn--primary') + '" data-ok>' +
                        U.esc(opts.confirmText || 'Подтвердить') + '</button>',
                size: 'modal--sm',
                onClose: function () { done(false); }
            });
            modal.root.querySelector('[data-ok]').addEventListener('click', function () {
                done(true);
                modal.close();
            });
        });
    };

    function fieldHtml(field, formId) {
        const id = formId + '_' + field.name;
        const req = field.required ? ' required' : '';
        const mark = field.required ? ' <span class="field__req">*</span>' : '';
        const full = field.full ? ' field--full' : '';

        if (field.type === 'checkbox') {
            return '<label class="checkbox' + (field.full ? ' field--full' : '') + '" for="' + id + '">' +
                '<input type="checkbox" id="' + id + '" name="' + U.esc(field.name) + '"' +
                (field.value ? ' checked' : '') + (field.disabled ? ' disabled' : '') + '>' +
                '<span>' + U.esc(field.label) + '</span></label>';
        }

        let control = '';
        if (field.type === 'textarea') {
            control = '<textarea class="textarea" id="' + id + '" name="' + U.esc(field.name) + '" rows="' +
                (field.rows || 3) + '" placeholder="' + U.esc(field.placeholder || '') + '"' + req +
                (field.disabled ? ' disabled' : '') + '>' + U.esc(field.value || '') + '</textarea>';
        } else if (field.type === 'select') {
            control = '<select class="select" id="' + id + '" name="' + U.esc(field.name) + '"' + req +
                (field.disabled ? ' disabled' : '') + '>' +
                (field.placeholder ? '<option value="">' + U.esc(field.placeholder) + '</option>' : '') +
                (field.options || []).map(function (opt) {
                    const value = typeof opt === 'object' ? opt.value : opt;
                    const label = typeof opt === 'object' ? opt.label : opt;
                    return '<option value="' + U.esc(value) + '"' +
                        (String(value) === String(field.value) ? ' selected' : '') + '>' + U.esc(label) + '</option>';
                }).join('') + '</select>';
        } else if (field.type === 'color') {
            control = '<div class="form-row"><input class="input" style="max-width:70px;padding:4px" type="color" id="' + id +
                '" name="' + U.esc(field.name) + '" value="' + U.esc(field.value || '#14AFBF') + '">' +
                '<span class="text-muted text-sm">' + U.esc(field.value || '#14AFBF') + '</span></div>';
        } else {
            control = '<input class="input" id="' + id + '" name="' + U.esc(field.name) + '" type="' +
                U.esc(field.type || 'text') + '" value="' + U.esc(field.value === null || field.value === undefined ? '' : field.value) + '"' +
                ' placeholder="' + U.esc(field.placeholder || '') + '"' +
                (field.min !== undefined ? ' min="' + U.esc(field.min) + '"' : '') +
                (field.max !== undefined ? ' max="' + U.esc(field.max) + '"' : '') +
                (field.step !== undefined ? ' step="' + U.esc(field.step) + '"' : '') +
                (field.autocomplete ? ' autocomplete="' + U.esc(field.autocomplete) + '"' : '') +
                req + (field.disabled ? ' disabled' : '') + '>';
        }

        return '<div class="field' + full + '">' +
            '<label for="' + id + '">' + U.esc(field.label) + mark + '</label>' +
            control +
            (field.hint ? '<span class="field__hint">' + U.esc(field.hint) + '</span>' : '') +
            '</div>';
    }

    U.formModal = function (options) {
        const opts = options || {};
        const formId = U.uid('form');
        const fields = opts.fields || [];
        const body = (opts.intro || '') +
            '<form id="' + formId + '" class="form-grid" novalidate>' +
            fields.map(function (f) { return fieldHtml(f, formId); }).join('') +
            '</form>' +
            (opts.after || '');

        const modal = U.modal({
            title: opts.title,
            subtitle: opts.subtitle,
            body: body,
            size: opts.size || '',
            footer:
                '<button type="button" class="btn btn--ghost" data-close>' + U.esc(opts.cancelText || 'Отмена') + '</button>' +
                '<button type="button" class="btn ' + (opts.dangerSubmit ? 'btn--danger' : 'btn--primary') + '" data-submit>' +
                    U.esc(opts.submitText || 'Сохранить') + '</button>'
        });

        const form = modal.root.querySelector('#' + formId);
        const submit = modal.root.querySelector('[data-submit]');

        function collect() {
            const values = {};
            fields.forEach(function (f) {
                const input = form.elements[f.name];
                if (!input) return;
                if (f.type === 'checkbox') {
                    values[f.name] = !!input.checked;
                } else if (f.type === 'number') {
                    values[f.name] = input.value === '' ? null : Number(input.value);
                } else {
                    values[f.name] = String(input.value).trim();
                }
            });
            return values;
        }

        form.addEventListener('submit', function (e) {
            e.preventDefault();
            submit.click();
        });

        submit.addEventListener('click', async function () {
            if (!form.reportValidity()) return;
            const values = collect();
            try {
                submit.disabled = true;
                submit.classList.add('is-disabled');
                const result = await opts.onSubmit(values, modal);
                if (result !== false) modal.close();
            } catch (err) {
                U.toast(err && err.message ? err.message : 'Не удалось сохранить данные', 'error');
            } finally {
                submit.disabled = false;
                submit.classList.remove('is-disabled');
            }
        });

        if (typeof opts.onMount === 'function') opts.onMount(modal, form);
        return modal;
    };

    /* ------------------------- Пагинация ------------------------- */

    U.paginate = function (items, page, perPage) {
        const total = items.length;
        const pages = Math.max(1, Math.ceil(total / perPage));
        const current = U.clamp(Number(page) || 1, 1, pages);
        const start = (current - 1) * perPage;
        return {
            items: items.slice(start, start + perPage),
            total: total,
            page: current,
            pages: pages,
            perPage: perPage,
            from: total ? start + 1 : 0,
            to: Math.min(start + perPage, total)
        };
    };

    U.renderPagination = function (container, options) {
        if (!container) return;
        const opts = options || {};
        const total = Number(opts.total) || 0;
        const perPage = Number(opts.perPage) || 10;
        const pages = Math.max(1, Math.ceil(total / perPage));
        const page = U.clamp(Number(opts.page) || 1, 1, pages);

        const parts = [];
        for (let i = 1; i <= pages; i++) {
            if (i === 1 || i === pages || (i >= page - 1 && i <= page + 1)) {
                parts.push(i);
            } else if (parts[parts.length - 1] !== '…') {
                parts.push('…');
            }
        }

        let html = '<div class="pagination">';
        html += '<button type="button" class="pagination__btn" data-page="' + (page - 1) + '"' +
            (page <= 1 ? ' disabled' : '') + ' aria-label="Назад">' + U.icon('chevron-left') + '</button>';
        parts.forEach(function (part) {
            if (part === '…') {
                html += '<span class="pagination__ellipsis">…</span>';
            } else {
                html += '<button type="button" class="pagination__btn' + (part === page ? ' is-active' : '') +
                    '" data-page="' + part + '">' + part + '</button>';
            }
        });
        html += '<button type="button" class="pagination__btn" data-page="' + (page + 1) + '"' +
            (page >= pages ? ' disabled' : '') + ' aria-label="Вперёд">' + U.icon('chevron-right') + '</button>';
        html += '</div>';

        if (opts.perPageChange) {
            html += '<div class="per-page"><span>На странице</span><select class="select" data-per-page>' +
                [10, 20, 50].map(function (n) {
                    return '<option value="' + n + '"' + (n === perPage ? ' selected' : '') + '>' + n + '</option>';
                }).join('') + '</select></div>';
        }

        container.innerHTML = html;

        container.querySelectorAll('[data-page]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                const next = Number(btn.getAttribute('data-page'));
                if (next >= 1 && next <= pages && next !== page && typeof opts.onChange === 'function') {
                    opts.onChange(next, perPage);
                }
            });
        });

        const perPageSelect = container.querySelector('[data-per-page]');
        if (perPageSelect) {
            perPageSelect.addEventListener('change', function () {
                if (typeof opts.onPerPageChange === 'function') {
                    opts.onPerPageChange(Number(perPageSelect.value));
                }
            });
        }
    };

    /* ------------------------- Экспорт ------------------------- */

    U.download = function (filename, content, mime) {
        const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        setTimeout(function () {
            link.remove();
            URL.revokeObjectURL(url);
        }, 300);
    };

    function csvCell(value) {
        const s = value === null || value === undefined ? '' : String(value);
        return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }

    U.csv = function (filename, headers, rows) {
        const lines = [];
        lines.push(headers.map(csvCell).join(';'));
        rows.forEach(function (row) { lines.push(row.map(csvCell).join(';')); });
        U.download(filename, '\uFEFF' + lines.join('\r\n'), 'text/csv;charset=utf-8;');
    };

    U.csvSections = function (filename, sections) {
        const blocks = sections.map(function (section) {
            const lines = ['### ' + section.title];
            lines.push(section.headers.map(csvCell).join(';'));
            section.rows.forEach(function (row) { lines.push(row.map(csvCell).join(';')); });
            return lines.join('\r\n');
        });
        U.download(filename, '\uFEFF' + blocks.join('\r\n\r\n'), 'text/csv;charset=utf-8;');
    };

    U.excel = function (filename, sections) {
        const tables = sections.map(function (section) {
            return '<h3>' + U.esc(section.title) + '</h3>' +
                '<table border="1" cellspacing="0" cellpadding="4"><thead><tr>' +
                section.headers.map(function (h) { return '<th>' + U.esc(h) + '</th>'; }).join('') +
                '</tr></thead><tbody>' +
                section.rows.map(function (row) {
                    return '<tr>' + row.map(function (cell) {
                        return '<td>' + U.esc(cell) + '</td>';
                    }).join('') + '</tr>';
                }).join('') +
                '</tbody></table><br>';
        }).join('');

        const html = '<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8">' +
            '<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>' +
            '<x:Name>Отчёт</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>' +
            '</x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->' +
            '</head><body>' + tables + '</body></html>';

        U.download(filename, '\uFEFF' + html, 'application/vnd.ms-excel;charset=utf-8;');
    };

    U.exportTimestamp = function () {
        const d = new Date();
        const pad = function (n) { return String(n).padStart(2, '0'); };
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '_' +
            pad(d.getHours()) + '-' + pad(d.getMinutes());
    };

    /* ------------------------- Заглушки ------------------------- */

    U.emptyState = function (options) {
        const opts = options || {};
        return '<div class="empty">' +
            '<span class="empty__icon">' + U.icon(opts.icon || 'box') + '</span>' +
            '<h3>' + U.esc(opts.title || 'Ничего не найдено') + '</h3>' +
            '<p>' + U.esc(opts.text || '') + '</p>' +
            (opts.action || '') + '</div>';
    };

    U.avatar = function (name, cls) {
        return '<span class="avatar ' + (cls || '') + '">' + U.esc(U.initials(name)) + '</span>';
    };

    U.optionList = function (items, selected, options) {
        const opts = options || {};
        return items.map(function (item) {
            const value = typeof item === 'object' ? item.value : item;
            const label = typeof item === 'object' ? item.label : item;
            return '<option value="' + U.esc(value) + '"' +
                (String(value) === String(selected) ? ' selected' : '') + '>' + U.esc(label) + '</option>';
        }).join('');
    };

    U.debounce = function (fn, wait) {
        let timer = null;
        return function () {
            const args = arguments;
            const self = this;
            clearTimeout(timer);
            timer = setTimeout(function () { fn.apply(self, args); }, wait);
        };
    };

    window.App.utils = U;
})();
