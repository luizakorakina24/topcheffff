/* =========================================================
   Справочник статусов заказов и цветовая индикация
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};
    App.pages = App.pages || {};

    const U = App.utils;
    const DB = App.db;

    function orderCount(statusId) {
        return DB.all('orders').filter(function (order) { return order.statusId === statusId; }).length;
    }

    function normalizeOrder() {
        DB.statuses().forEach(function (status, index) {
            status.order = index + 1;
        });
        DB.save();
    }

    function openStatusModal(status, onDone) {
        const isEdit = !!status;
        const statuses = DB.statuses();

        U.formModal({
            title: isEdit ? 'Редактировать статус' : 'Новый статус',
            subtitle: isEdit ? status.name : 'Добавьте статус в цепочку обработки заказа',
            fields: [
                { name: 'name', label: 'Название', type: 'text', required: true, value: isEdit ? status.name : '', placeholder: 'Например, Готов к выдаче' },
                {
                    name: 'code',
                    label: 'Код',
                    type: 'text',
                    required: true,
                    value: isEdit ? status.code : '',
                    placeholder: 'ready',
                    hint: 'Латиница, цифры, дефис. Для системных статусов код менять нельзя.',
                    disabled: isEdit && status.system
                },
                { name: 'color', label: 'Цвет индикатора', type: 'color', value: isEdit ? status.color : '#14AFBF' },
                { name: 'order', label: 'Позиция в цепочке', type: 'number', min: 1, step: 1, value: isEdit ? status.order : statuses.length + 1 },
                { name: 'final', label: 'Финальный статус (дальнейшие переходы запрещены)', type: 'checkbox', full: true, value: isEdit ? !!status.final : false }
            ],
            submitText: isEdit ? 'Сохранить' : 'Добавить статус',
            onSubmit: function (values) {
                const name = values.name.trim();
                const code = String(values.code || '').trim().toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_-]/g, '');
                if (!name) throw new Error('Введите название статуса');
                if (!code) throw new Error('Введите код статуса (латиницей)');
                const duplicate = DB.all('statuses').find(function (item) {
                    return item.code === code && (!isEdit || item.id !== status.id);
                });
                if (duplicate) throw new Error('Статус с таким кодом уже существует');

                if (isEdit) {
                    const patch = {
                        name: name,
                        color: values.color,
                        final: !!values.final,
                        order: Number(values.order) || status.order
                    };
                    if (!status.system) patch.code = code;
                    DB.update('statuses', status.id, patch);
                    U.toast('Статус обновлён', 'success');
                } else {
                    DB.insert('statuses', {
                        id: U.uid('st'),
                        name: name,
                        code: code,
                        color: values.color,
                        order: Number(values.order) || DB.all('statuses').length + 1,
                        final: !!values.final,
                        system: false
                    });
                    U.toast('Статус добавлен', 'success');
                }
                normalizeOrder();
                onDone();
            }
        });
    }

    App.pages.statuses = {
        title: 'Статусы заказов',
        render: function (root, ctx) {
            const canEdit = App.auth.can('statuses', 'edit');
            const statuses = DB.statuses();
            const totalOrders = DB.all('orders').length;

            let html = '';

            html +=
                '<div class="page-head">' +
                    '<div><p class="page-head__eyebrow">Каталог</p><h2>Статусы заказов</h2>' +
                        '<p class="page-head__sub">Справочник статусов и цветовая индикация. Порядок определяет цепочку переходов.</p></div>' +
                    '<div class="page-head__actions">' +
                        (canEdit ? '<button type="button" class="btn btn--primary" id="addStatus">' + U.icon('plus') + ' Добавить статус</button>' : '') +
                    '</div>' +
                '</div>';

            html +=
                '<div class="alert alert--info mb-16">' + U.icon('alert') +
                    '<div><strong>Как это работает.</strong> Статусы упорядочены: из текущего статуса заказ переводится в следующий по порядку или отменяется. ' +
                    'Системные статусы участвуют в автоматике доставки, поэтому их нельзя удалить и переименовать код.</div>' +
                '</div>';

            html +=
                '<div class="card">' +
                    '<div class="card__head"><div><h3>Справочник</h3><p>' + statuses.length + ' статусов · ' + totalOrders + ' заказов</p></div></div>' +
                    '<div class="table-wrap">' +
                        '<table class="table">' +
                            '<thead><tr><th style="width:70px">Порядок</th><th>Статус</th><th>Код</th><th>Цвет</th>' +
                                '<th>Тип</th><th class="cell-right">Заказов</th><th></th></tr></thead>' +
                            '<tbody>' +
                                statuses.map(function (status, index) {
                                    const count = orderCount(status.id);
                                    return '<tr>' +
                                        '<td><div class="row-actions" style="justify-content:flex-start">' +
                                            '<button type="button" class="icon-btn" data-move="up" data-status="' + U.esc(status.id) + '"' +
                                                (index === 0 ? ' disabled' : '') + ' title="Выше">' + U.icon('chevron-left') + '</button>' +
                                            '<span class="cell-muted">' + status.order + '</span>' +
                                            '<button type="button" class="icon-btn" data-move="down" data-status="' + U.esc(status.id) + '"' +
                                                (index === statuses.length - 1 ? ' disabled' : '') + ' title="Ниже">' + U.icon('chevron-right') + '</button>' +
                                        '</div></td>' +
                                        '<td>' + U.badge(status.name, status.color) + '</td>' +
                                        '<td><code class="text-sm">' + U.esc(status.code) + '</code></td>' +
                                        '<td><div class="form-row"><span style="width:18px;height:18px;border-radius:6px;background:' +
                                            U.esc(status.color) + ';display:inline-block;border:1px solid rgba(0,0,0,.08)"></span>' +
                                            '<span class="cell-muted text-sm">' + U.esc(status.color) + '</span></div></td>' +
                                        '<td>' + (status.final ? U.badge('Финальный', '#6B7280') : U.badge('В работе', '#14AFBF')) +
                                            (status.system ? ' <span class="badge badge--gray">Системный</span>' : '') + '</td>' +
                                        '<td class="cell-right cell-strong">' + count + '</td>' +
                                        '<td><div class="row-actions">' +
                                            (canEdit ? '<button type="button" class="icon-btn" data-edit-status="' + U.esc(status.id) +
                                                '" title="Редактировать">' + U.icon('edit') + '</button>' +
                                                '<button type="button" class="icon-btn icon-btn--danger" data-delete-status="' + U.esc(status.id) +
                                                '" title="Удалить"' + (status.system ? ' disabled' : '') + '>' + U.icon('trash') + '</button>' : '') +
                                        '</div></td>' +
                                    '</tr>';
                                }).join('') +
                            '</tbody>' +
                        '</table>' +
                    '</div>' +
                '</div>';

            root.innerHTML = html;

            const addBtn = root.querySelector('#addStatus');
            if (addBtn) {
                addBtn.addEventListener('click', function () {
                    openStatusModal(null, function () { App.pages.statuses.render(root, ctx); });
                });
            }

            root.querySelectorAll('[data-edit-status]').forEach(function (button) {
                button.addEventListener('click', function () {
                    const status = DB.getStatus(button.getAttribute('data-edit-status'));
                    if (status) openStatusModal(status, function () { App.pages.statuses.render(root, ctx); });
                });
            });

            root.querySelectorAll('[data-move]').forEach(function (button) {
                button.addEventListener('click', function () {
                    if (!canEdit) return;
                    const list = DB.statuses();
                    const status = DB.getStatus(button.getAttribute('data-status'));
                    const index = list.findIndex(function (item) { return item.id === status.id; });
                    const target = button.getAttribute('data-move') === 'up' ? index - 1 : index + 1;
                    if (target < 0 || target >= list.length) return;
                    const temp = list[index];
                    list[index] = list[target];
                    list[target] = temp;
                    list.forEach(function (item, i) { item.order = i + 1; });
                    DB.save();
                    App.pages.statuses.render(root, ctx);
                });
            });

            root.querySelectorAll('[data-delete-status]').forEach(function (button) {
                button.addEventListener('click', async function () {
                    const status = DB.getStatus(button.getAttribute('data-delete-status'));
                    if (!status) return;
                    if (status.system) {
                        U.toast('Системный статус нельзя удалить', 'error');
                        return;
                    }
                    const count = orderCount(status.id);
                    if (count) {
                        U.toast('Нельзя удалить статус: он используется в ' + count + ' заказах', 'error');
                        return;
                    }
                    if (DB.all('statuses').length <= 2) {
                        U.toast('В справочнике должно остаться минимум два статуса', 'error');
                        return;
                    }
                    const ok = await U.confirm({
                        title: 'Удалить статус',
                        message: 'Удалить статус «' + status.name + '» из справочника?',
                        confirmText: 'Удалить',
                        danger: true
                    });
                    if (!ok) return;
                    DB.remove('statuses', status.id);
                    normalizeOrder();
                    U.toast('Статус удалён', 'success');
                    App.pages.statuses.render(root, ctx);
                });
            });
        }
    };
})();
