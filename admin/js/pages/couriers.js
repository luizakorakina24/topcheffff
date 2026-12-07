/* =========================================================
   Курьеры: список, смены, назначение заказов, история
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};
    App.pages = App.pages || {};

    const U = App.utils;
    const DB = App.db;

    const state = {
        search: '',
        availability: ''
    };

    const TRANSPORTS = ['Автомобиль', 'Мотоцикл', 'Велосипед', 'Пешком'];

    function openCourierModal(courier, onDone) {
        const isEdit = !!courier;

        U.formModal({
            title: isEdit ? 'Редактировать курьера' : 'Новый курьер',
            subtitle: isEdit ? courier.name : 'Добавьте курьера в штат',
            fields: [
                { name: 'name', label: 'Имя', type: 'text', required: true, value: isEdit ? courier.name : '', placeholder: 'Артём Белов' },
                { name: 'phone', label: 'Телефон', type: 'tel', required: true, value: isEdit ? courier.phone : '', placeholder: '+7 918 000-00-00' },
                { name: 'transport', label: 'Транспорт', type: 'select', value: isEdit ? courier.transport : TRANSPORTS[0], options: TRANSPORTS },
                { name: 'rating', label: 'Рейтинг', type: 'number', min: 0, max: 5, step: 0.1, value: isEdit ? courier.rating : 5 },
                { name: 'onShift', label: 'На смене', type: 'checkbox', full: true, value: isEdit ? !!courier.onShift : true }
            ],
            submitText: isEdit ? 'Сохранить' : 'Добавить курьера',
            onSubmit: function (values) {
                if (!values.name) throw new Error('Укажите имя курьера');
                if (!values.phone) throw new Error('Укажите телефон');
                const payload = {
                    name: values.name,
                    phone: values.phone,
                    transport: values.transport,
                    rating: Math.min(5, Math.max(0, Number(values.rating) || 0)),
                    onShift: !!values.onShift
                };
                if (isEdit) {
                    DB.update('couriers', courier.id, payload);
                    U.toast('Курьер обновлён', 'success');
                } else {
                    payload.id = U.uid('cour');
                    payload.createdAt = new Date().toISOString();
                    DB.insert('couriers', payload);
                    U.toast('Курьер добавлен', 'success');
                }
                onDone();
            }
        });
    }

    function openAssignModal(courier, onDone) {
        const activeOrders = DB.all('orders').filter(function (order) {
            const status = DB.getStatus(order.statusId);
            return status && !status.final;
        }).sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });

        if (!activeOrders.length) {
            U.toast('Нет активных заказов для назначения', 'info');
            return;
        }

        U.formModal({
            title: 'Назначить заказ',
            subtitle: courier.name,
            size: 'modal--lg',
            fields: [{
                name: 'orderId',
                label: 'Активный заказ',
                type: 'select',
                required: true,
                full: true,
                value: activeOrders[0].id,
                options: activeOrders.map(function (order) {
                    const client = DB.getClient(order.clientId);
                    const status = DB.getStatus(order.statusId);
                    const current = DB.getCourier(order.courierId);
                    return {
                        value: order.id,
                        label: order.number + ' · ' + (client ? client.name : '—') + ' · ' + (status ? status.name : '') +
                            (current ? ' · курьер: ' + current.name : ' · без курьера')
                    };
                })
            }],
            submitText: 'Назначить',
            onSubmit: function (values) {
                const order = DB.getOrder(values.orderId);
                if (!order) throw new Error('Заказ не найден');
                DB.assignCourier(order.id, courier.id, {
                    address: order.address,
                    scheduledAt: order.deliveryAt
                });
                const status = DB.getStatus(order.statusId);
                if (status && status.code === 'delivering') {
                    const delivery = DB.getDeliveryByOrder(order.id);
                    if (delivery) DB.updateDelivery(delivery.id, { status: 'on_way', courierId: courier.id });
                }
                U.toast('Заказ ' + order.number + ' назначен на ' + courier.name, 'success');
                onDone();
            }
        });
    }

    function renderList(root, ctx) {
        const canEdit = App.auth.can('couriers', 'edit');
        const search = state.search.trim().toLowerCase();
        const all = DB.all('couriers');
        const couriers = all.filter(function (courier) {
            const stateValue = DB.courierState(courier);
            if (state.availability && stateValue !== state.availability) return false;
            if (search) {
                const haystack = [courier.name, courier.phone, courier.transport].join(' ').toLowerCase();
                if (haystack.indexOf(search) === -1) return false;
            }
            return true;
        }).sort(U.by('name'));

        const onShift = all.filter(function (courier) { return courier.onShift; }).length;
        const free = all.filter(function (courier) { return DB.courierState(courier) === 'free'; }).length;

        const chips = [
            { value: '', label: 'Все', count: all.length },
            { value: 'free', label: 'Свободен', count: all.filter(function (c) { return DB.courierState(c) === 'free'; }).length },
            { value: 'busy', label: 'На доставке', count: all.filter(function (c) { return DB.courierState(c) === 'busy'; }).length },
            { value: 'offline', label: 'Не на смене', count: all.filter(function (c) { return DB.courierState(c) === 'offline'; }).length }
        ];

        let html = '';

        html +=
            '<div class="page-head">' +
                '<div><p class="page-head__eyebrow">Операции</p><h2>Курьеры</h2>' +
                    '<p class="page-head__sub">Всего: ' + all.length + ' · на смене: ' + onShift + ' · свободны: ' + free + '</p></div>' +
                '<div class="page-head__actions">' +
                    (canEdit ? '<button type="button" class="btn btn--primary" id="addCourier">' + U.icon('plus') + ' Добавить курьера</button>' : '') +
                '</div>' +
            '</div>';

        html +=
            '<div class="card">' +
                '<div class="toolbar">' +
                    '<form class="toolbar__search" id="couriersSearchForm">' + U.icon('search') +
                        '<input class="input" type="search" id="couriersSearch" placeholder="Поиск по имени, телефону, транспорту…" value="' + U.esc(state.search) + '">' +
                    '</form>' +
                    '<button type="submit" form="couriersSearchForm" class="btn btn--dark btn--sm">Найти</button>' +
                    '<span class="toolbar__spacer"></span>' +
                    '<div class="chip-row">' +
                        chips.map(function (chip) {
                            return '<button type="button" class="chip' + (state.availability === chip.value ? ' is-active' : '') +
                                '" data-courier-chip="' + U.esc(chip.value) + '">' + U.esc(chip.label) +
                                ' <span class="chip__count">' + chip.count + '</span></button>';
                        }).join('') +
                    '</div>' +
                '</div>' +
                '<div class="table-wrap">' +
                    '<table class="table">' +
                        '<thead><tr><th>Курьер</th><th>Телефон</th><th>Статус</th><th class="cell-right">Активных</th>' +
                            '<th class="cell-right">Доставлено</th><th>Рейтинг</th><th>Смена</th><th></th></tr></thead>' +
                        '<tbody>' +
                            (couriers.length ? couriers.map(function (courier) {
                                const status = DB.courierState(courier);
                                const stats = DB.courierStats(courier.id);
                                return '<tr>' +
                                    '<td><div style="display:flex;align-items:center;gap:10px">' +
                                        U.avatar(courier.name, 'avatar--sm') +
                                        '<div><a class="cell-title" href="#/couriers/' + U.esc(courier.id) + '">' + U.esc(courier.name) + '</a>' +
                                        '<span class="cell-sub">' + U.esc(courier.transport || '') + '</span></div></div></td>' +
                                    '<td class="cell-nowrap">' + U.esc(courier.phone) + '</td>' +
                                    '<td>' + U.courierBadge(status) + '</td>' +
                                    '<td class="cell-right cell-strong">' + stats.active + '</td>' +
                                    '<td class="cell-right">' + stats.delivered + '</td>' +
                                    '<td class="cell-nowrap">' + U.icon('check', 'icon--sm') + ' ' + Number(courier.rating || 0).toFixed(1) + '</td>' +
                                    '<td>' + (canEdit ? '<label class="switch"><input type="checkbox" data-shift-courier="' + U.esc(courier.id) + '"' +
                                        (courier.onShift ? ' checked' : '') + '><span class="switch__track"></span></label>' :
                                        (courier.onShift ? 'Да' : 'Нет')) + '</td>' +
                                    '<td><div class="row-actions">' +
                                        (canEdit ? '<button type="button" class="btn btn--ghost btn--sm" data-assign-courier="' + U.esc(courier.id) +
                                            '">' + U.icon('orders') + ' Заказ</button>' : '') +
                                        '<a class="icon-btn" href="#/couriers/' + U.esc(courier.id) + '" title="Открыть">' + U.icon('eye') + '</a>' +
                                        (canEdit ? '<button type="button" class="icon-btn" data-edit-courier="' + U.esc(courier.id) +
                                            '" title="Редактировать">' + U.icon('edit') + '</button>' +
                                            '<button type="button" class="icon-btn icon-btn--danger" data-delete-courier="' + U.esc(courier.id) +
                                            '" title="Удалить">' + U.icon('trash') + '</button>' : '') +
                                    '</div></td>' +
                                '</tr>';
                            }).join('') : '<tr><td colspan="8">' + U.emptyState({
                                icon: 'bike',
                                title: 'Курьеры не найдены',
                                text: 'Измените фильтры или добавьте курьера.',
                                action: canEdit ? '<button type="button" class="btn btn--primary btn--sm" id="emptyAddCourier">Добавить курьера</button>' : ''
                            }) + '</td></tr>') +
                        '</tbody>' +
                    '</table>' +
                '</div>' +
                '<div class="table-foot"><span class="table-foot__info">Показано <strong>' + couriers.length + '</strong> курьеров</span></div>' +
            '</div>';

        root.innerHTML = html;

        const rerender = function () { App.pages.couriers.render(root, ctx); };

        root.querySelector('#couriersSearchForm').addEventListener('submit', function (event) {
            event.preventDefault();
            state.search = root.querySelector('#couriersSearch').value;
            rerender();
        });

        root.querySelectorAll('[data-courier-chip]').forEach(function (button) {
            button.addEventListener('click', function () {
                state.availability = button.getAttribute('data-courier-chip');
                rerender();
            });
        });

        const add = function () { openCourierModal(null, rerender); };
        const addBtn = root.querySelector('#addCourier');
        if (addBtn) addBtn.addEventListener('click', add);
        const emptyAdd = root.querySelector('#emptyAddCourier');
        if (emptyAdd) emptyAdd.addEventListener('click', add);

        root.querySelectorAll('[data-edit-courier]').forEach(function (button) {
            button.addEventListener('click', function () {
                const courier = DB.getCourier(button.getAttribute('data-edit-courier'));
                if (courier) openCourierModal(courier, rerender);
            });
        });

        root.querySelectorAll('[data-shift-courier]').forEach(function (input) {
            input.addEventListener('change', function () {
                const courier = DB.getCourier(input.getAttribute('data-shift-courier'));
                if (!courier) return;
                DB.update('couriers', courier.id, { onShift: input.checked });
                U.toast(courier.name + ' — ' + (input.checked ? 'на смене' : 'снят со смены'), 'success');
                rerender();
            });
        });

        root.querySelectorAll('[data-assign-courier]').forEach(function (button) {
            button.addEventListener('click', function () {
                const courier = DB.getCourier(button.getAttribute('data-assign-courier'));
                if (courier) openAssignModal(courier, rerender);
            });
        });

        root.querySelectorAll('[data-delete-courier]').forEach(function (button) {
            button.addEventListener('click', async function () {
                const courier = DB.getCourier(button.getAttribute('data-delete-courier'));
                if (!courier) return;
                const stats = DB.courierStats(courier.id);
                if (stats.total) {
                    U.toast('Нельзя удалить курьера: у него ' + stats.total + ' доставок в истории', 'error');
                    return;
                }
                const ok = await U.confirm({
                    title: 'Удалить курьера',
                    message: 'Удалить «' + courier.name + '» из списка курьеров?',
                    confirmText: 'Удалить',
                    danger: true
                });
                if (!ok) return;
                DB.remove('couriers', courier.id);
                U.toast('Курьер удалён', 'success');
                rerender();
            });
        });
    }

    function renderDetail(root, ctx) {
        const courier = DB.getCourier(ctx.params.id);

        if (!courier) {
            root.innerHTML = '<div class="forbidden"><div class="forbidden__code">404</div>' +
                '<h2>Курьер не найден</h2><p>Возможно, запись была удалена.</p>' +
                '<a class="btn btn--primary" href="#/couriers">К списку курьеров</a></div>';
            return;
        }

        const canEdit = App.auth.can('couriers', 'edit');
        const stats = DB.courierStats(courier.id);
        const stateValue = DB.courierState(courier);
        const deliveries = DB.all('deliveries')
            .filter(function (delivery) { return delivery.courierId === courier.id; })
            .sort(function (a, b) { return new Date(b.scheduledAt) - new Date(a.scheduledAt); });
        const active = deliveries.filter(function (delivery) {
            return ['waiting', 'assigned', 'on_way'].indexOf(delivery.status) !== -1;
        });

        let html = '';

        html += '<a class="back-link" href="#/couriers">' + U.icon('arrow-left') + ' Назад к курьерам</a>';

        html +=
            '<div class="card profile-head mb-16">' +
                U.avatar(courier.name, 'avatar--xl') +
                '<div class="profile-head__info">' +
                    '<h2>' + U.esc(courier.name) + ' ' + U.courierBadge(stateValue) + '</h2>' +
                    '<p>' + U.esc(courier.transport || '') + ' · рейтинг ' + Number(courier.rating || 0).toFixed(1) +
                        ' · в штате с ' + U.fmtDate(courier.createdAt) + '</p>' +
                '</div>' +
                '<div class="page-head__actions">' +
                    '<a class="btn btn--ghost" href="tel:' + U.esc(courier.phone) + '">' + U.icon('phone') + ' Позвонить</a>' +
                    (canEdit ? '<button type="button" class="btn btn--ghost" id="assignToCourier">' + U.icon('orders') + ' Назначить заказ</button>' +
                        '<button type="button" class="btn btn--primary" id="editCourier">' + U.icon('edit') + ' Редактировать</button>' : '') +
                '</div>' +
            '</div>';

        html +=
            '<div class="kpi-grid mb-16">' +
                '<div class="kpi"><div class="kpi__top"><span class="kpi__label">Активные доставки</span>' +
                    '<span class="kpi__icon kpi__icon--teal">' + U.icon('truck') + '</span></div>' +
                    '<div class="kpi__value">' + stats.active + '</div><div class="kpi__foot">из ' + stats.total + ' всего</div></div>' +
                '<div class="kpi"><div class="kpi__top"><span class="kpi__label">Выполнено</span>' +
                    '<span class="kpi__icon kpi__icon--green">' + U.icon('check') + '</span></div>' +
                    '<div class="kpi__value">' + stats.delivered + '</div><div class="kpi__foot">доставленных заказов</div></div>' +
                '<div class="kpi"><div class="kpi__top"><span class="kpi__label">Среднее время</span>' +
                    '<span class="kpi__icon kpi__icon--blue">' + U.icon('clock') + '</span></div>' +
                    '<div class="kpi__value">' + (stats.avgMinutes ? U.fmtDuration(stats.avgMinutes) : '—') + '</div>' +
                    '<div class="kpi__foot">от заказа до доставки</div></div>' +
                '<div class="kpi"><div class="kpi__top"><span class="kpi__label">На смене</span>' +
                    '<span class="kpi__icon kpi__icon--yellow">' + U.icon('bike') + '</span></div>' +
                    '<div class="kpi__value">' + (courier.onShift ? 'Да' : 'Нет') + '</div>' +
                    '<div class="kpi__foot">' + (canEdit ? '<label class="switch"><input type="checkbox" id="shiftDetail"' +
                        (courier.onShift ? ' checked' : '') + '><span class="switch__track"></span><span>Смена</span></label>' : '') + '</div></div>' +
            '</div>';

        html += '<div class="grid grid--sidebar"><div class="stack">';

        html +=
            '<div class="card">' +
                '<div class="card__head"><div><h3>Активные доставки</h3><p>' + active.length + ' в работе</p></div></div>' +
                '<div class="table-wrap">' +
                    (active.length ? '<table class="table">' +
                        '<thead><tr><th>Заказ</th><th>Адрес</th><th>Время</th><th>Статус</th></tr></thead>' +
                        '<tbody>' + active.map(function (delivery) {
                            const order = DB.getOrder(delivery.orderId);
                            const meta = DB.getDeliveryStatusMeta(delivery.status);
                            return '<tr>' +
                                '<td>' + (order ? '<a class="cell-title" href="#/orders/' + U.esc(order.id) + '">' + U.esc(order.number) + '</a>' : '—') + '</td>' +
                                '<td><div class="order-address">' + U.esc(delivery.address) + '</div></td>' +
                                '<td class="cell-nowrap">' + U.fmtTime(delivery.scheduledAt) + '<span class="cell-sub">' + U.fmtDate(delivery.scheduledAt) + '</span></td>' +
                                '<td>' + U.badge(meta.name, meta.color) + '</td>' +
                            '</tr>';
                        }).join('') + '</tbody></table>'
                        : U.emptyState({ icon: 'truck', title: 'Нет активных доставок', text: 'Назначьте курьеру заказ, чтобы он появился здесь.' })) +
                '</div>' +
            '</div>';

        html +=
            '<div class="card">' +
                '<div class="card__head"><div><h3>История доставок</h3><p>' + deliveries.length + ' записей</p></div></div>' +
                '<div class="table-wrap">' +
                    (deliveries.length ? '<table class="table">' +
                        '<thead><tr><th>Заказ</th><th>Адрес</th><th>Доставлено</th><th>Статус</th></tr></thead>' +
                        '<tbody>' + deliveries.slice(0, 30).map(function (delivery) {
                            const order = DB.getOrder(delivery.orderId);
                            const meta = DB.getDeliveryStatusMeta(delivery.status);
                            return '<tr>' +
                                '<td>' + (order ? '<a class="cell-title" href="#/orders/' + U.esc(order.id) + '">' + U.esc(order.number) + '</a>' : '—') + '</td>' +
                                '<td><div class="order-address">' + U.esc(delivery.address) + '</div></td>' +
                                '<td class="cell-nowrap">' + (delivery.deliveredAt ? U.fmtDateTime(delivery.deliveredAt) : '—') + '</td>' +
                                '<td>' + U.badge(meta.name, meta.color) + '</td>' +
                            '</tr>';
                        }).join('') + '</tbody></table>'
                        : U.emptyState({ icon: 'clock', title: 'История пуста', text: 'Доставки курьера появятся здесь.' })) +
                '</div>' +
            '</div>';

        html += '</div><aside class="stack">';

        html +=
            '<div class="card">' +
                '<div class="card__head"><div><h3>Контакты</h3></div></div>' +
                '<div class="card__body"><div class="info-list">' +
                    '<div class="info-list__row"><span class="info-list__label">Телефон</span><span class="info-list__value"><a href="tel:' + U.esc(courier.phone) + '">' + U.esc(courier.phone) + '</a></span></div>' +
                    '<div class="info-list__row"><span class="info-list__label">Транспорт</span><span class="info-list__value">' + U.esc(courier.transport || '—') + '</span></div>' +
                    '<div class="info-list__row"><span class="info-list__label">Рейтинг</span><span class="info-list__value">' + Number(courier.rating || 0).toFixed(1) + ' / 5</span></div>' +
                    '<div class="info-list__row"><span class="info-list__label">Статус</span><span class="info-list__value">' + U.courierBadge(stateValue) + '</span></div>' +
                '</div></div>' +
            '</div>';

        html +=
            '<div class="card">' +
                '<div class="card__head"><div><h3>Итого</h3></div></div>' +
                '<div class="card__body">' +
                    '<div class="stat-line"><span>Всего доставок</span><b>' + stats.total + '</b></div>' +
                    '<div class="stat-line"><span>Выполнено</span><b>' + stats.delivered + '</b></div>' +
                    '<div class="stat-line"><span>Активных</span><b>' + stats.active + '</b></div>' +
                    '<div class="stat-line"><span>Среднее время</span><b>' + (stats.avgMinutes ? U.fmtDuration(stats.avgMinutes) : '—') + '</b></div>' +
                '</div>' +
            '</div>';

        html += '</aside></div>';

        root.innerHTML = html;

        const rerender = function () { App.pages.couriers.render(root, ctx); };

        const editBtn = root.querySelector('#editCourier');
        if (editBtn) editBtn.addEventListener('click', function () { openCourierModal(courier, rerender); });

        const assignBtn = root.querySelector('#assignToCourier');
        if (assignBtn) assignBtn.addEventListener('click', function () { openAssignModal(courier, rerender); });

        const shift = root.querySelector('#shiftDetail');
        if (shift) {
            shift.addEventListener('change', function () {
                DB.update('couriers', courier.id, { onShift: shift.checked });
                U.toast(courier.name + ' — ' + (shift.checked ? 'на смене' : 'снят со смены'), 'success');
                rerender();
            });
        }
    }

    App.pages.couriers = {
        title: 'Курьеры',
        render: function (root, ctx) {
            if (ctx && ctx.params && ctx.params.id) {
                document.title = 'Курьер — TopChef';
                renderDetail(root, ctx);
            } else {
                document.title = 'Курьеры — TopChef';
                renderList(root, ctx);
            }
        }
    };
})();
