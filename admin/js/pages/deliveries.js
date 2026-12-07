/* =========================================================
   Доставки: список, назначение курьера, статусы, время
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};
    App.pages = App.pages || {};

    const U = App.utils;
    const DB = App.db;

    const state = {
        search: '',
        status: '',
        courier: '',
        from: '',
        to: '',
        order: '',
        page: 1,
        perPage: 10
    };

    function currentOrderFilter() {
        return state.order ? DB.getOrder(state.order) : null;
    }

    function getFiltered(ignoreStatus) {
        const search = state.search.trim().toLowerCase();

        return DB.all('deliveries')
            .filter(function (delivery) {
                const order = DB.getOrder(delivery.orderId);
                if (!order) return false;
                if (state.order && delivery.orderId !== state.order) return false;
                if (!ignoreStatus && state.status && delivery.status !== state.status) return false;
                if (state.courier && delivery.courierId !== state.courier) return false;
                if (state.from && !U.inRange(delivery.scheduledAt, state.from, null)) return false;
                if (state.to && !U.inRange(delivery.scheduledAt, null, state.to)) return false;

                if (search) {
                    const client = DB.getClient(order.clientId);
                    const courier = DB.getCourier(delivery.courierId);
                    const haystack = [
                        order.number, delivery.address, delivery.note,
                        client ? client.name : '', client ? client.phone : '',
                        courier ? courier.name : ''
                    ].join(' ').toLowerCase();
                    if (haystack.indexOf(search) === -1) return false;
                }
                return true;
            })
            .sort(function (a, b) { return new Date(b.scheduledAt) - new Date(a.scheduledAt); });
    }

    function resetFilters() {
        state.search = '';
        state.status = '';
        state.courier = '';
        state.from = '';
        state.to = '';
        state.order = '';
        state.page = 1;
    }

    function openCreateModal(onDone) {
        const activeOrders = DB.all('orders').filter(function (order) {
            const status = DB.getStatus(order.statusId);
            return status && !status.final && !DB.getDeliveryByOrder(order.id);
        }).sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });

        if (!activeOrders.length) {
            U.toast('Нет активных заказов без доставки', 'info');
            return;
        }

        const couriers = DB.all('couriers').slice().sort(U.by('name'));
        const first = activeOrders[0];
        const firstClient = DB.getClient(first.clientId);

        U.formModal({
            title: 'Новая доставка',
            subtitle: 'Привяжите заказ к курьеру',
            size: 'modal--lg',
            fields: [
                {
                    name: 'orderId',
                    label: 'Заказ',
                    type: 'select',
                    required: true,
                    full: true,
                    value: first.id,
                    options: activeOrders.map(function (order) {
                        const client = DB.getClient(order.clientId);
                        const status = DB.getStatus(order.statusId);
                        return {
                            value: order.id,
                            label: order.number + ' · ' + (client ? client.name : '—') + ' · ' + (status ? status.name : '')
                        };
                    })
                },
                {
                    name: 'courierId',
                    label: 'Курьер',
                    type: 'select',
                    value: '',
                    placeholder: 'Ожидает курьера',
                    options: couriers.filter(function (courier) { return courier.onShift; }).map(function (courier) {
                        return { value: courier.id, label: courier.name + ' · ' + courier.transport };
                    })
                },
                { name: 'status', label: 'Статус доставки', type: 'select', value: 'waiting', options: [
                    { value: 'waiting', label: 'Ожидает курьера' },
                    { value: 'assigned', label: 'Курьер назначен' },
                    { value: 'on_way', label: 'В пути' }
                ] },
                { name: 'address', label: 'Адрес', type: 'text', required: true, full: true, value: first.address },
                { name: 'scheduledAt', label: 'Время доставки', type: 'datetime-local', value: U.datetimeInput(new Date(Date.now() + 45 * 60000)) },
                { name: 'note', label: 'Комментарий', type: 'text', value: '', placeholder: 'Необязательно' }
            ],
            intro: firstClient ? '<div class="alert alert--info mb-16">' + U.icon('alert') +
                '<div>Выбран заказ ' + U.esc(first.number) + ', адрес подставлен автоматически. Его можно изменить.</div></div>' : '',
            submitText: 'Создать доставку',
            onMount: function (modal, form) {
                const orderSelect = form.elements.orderId;
                const addressInput = form.elements.address;
                orderSelect.addEventListener('change', function () {
                    const order = DB.getOrder(orderSelect.value);
                    if (order) addressInput.value = order.address;
                });
            },
            onSubmit: function (values) {
                if (!values.orderId) throw new Error('Выберите заказ');
                if (!values.address) throw new Error('Укажите адрес доставки');
                const status = values.courierId && values.status === 'waiting' ? 'assigned' : values.status;
                DB.createDelivery({
                    orderId: values.orderId,
                    courierId: values.courierId,
                    address: values.address,
                    scheduledAt: values.scheduledAt ? new Date(values.scheduledAt).toISOString() : null,
                    status: status,
                    note: values.note
                });
                U.toast('Доставка создана', 'success');
                onDone();
            }
        });
    }

    function openEditModal(delivery, onDone) {
        const order = DB.getOrder(delivery.orderId);
        const couriers = DB.all('couriers').slice().sort(U.by('name'));
        const meta = DB.getDeliveryStatusMeta(delivery.status);

        U.formModal({
            title: 'Доставка по заказу ' + (order ? order.number : ''),
            subtitle: 'Курьер, адрес, время и статус',
            size: 'modal--lg',
            fields: [
                {
                    name: 'courierId',
                    label: 'Курьер',
                    type: 'select',
                    value: delivery.courierId || '',
                    placeholder: 'Ожидает курьера',
                    options: couriers.map(function (courier) {
                        return {
                            value: courier.id,
                            label: courier.name + (courier.onShift ? '' : ' (не на смене)')
                        };
                    })
                },
                {
                    name: 'status',
                    label: 'Статус доставки',
                    type: 'select',
                    value: delivery.status,
                    options: DB.all('deliveryStatuses').map(function (item) {
                        return { value: item.code, label: item.name };
                    })
                },
                { name: 'address', label: 'Адрес', type: 'text', required: true, full: true, value: delivery.address || (order ? order.address : '') },
                { name: 'scheduledAt', label: 'Время доставки', type: 'datetime-local', value: U.datetimeInput(delivery.scheduledAt) },
                { name: 'note', label: 'Комментарий', type: 'text', value: delivery.note || '', placeholder: 'Необязательно' }
            ],
            intro: '<div class="alert alert--info mb-16">' + U.icon('alert') +
                '<div>Текущий статус: <strong>' + U.esc(meta.name) + '</strong>. ' +
                (order ? 'Заказ ' + U.esc(order.number) + '.' : '') +
                ' Статус «Доставлена» автоматически переведёт заказ в «Доставлен», «Отменена» — отменит заказ.</div></div>',
            submitText: 'Сохранить',
            onSubmit: function (values) {
                if (!values.address) throw new Error('Укажите адрес доставки');
                DB.updateDelivery(delivery.id, {
                    courierId: values.courierId,
                    status: values.status,
                    address: values.address,
                    scheduledAt: values.scheduledAt ? new Date(values.scheduledAt).toISOString() : delivery.scheduledAt,
                    note: values.note,
                    userId: App.auth.currentUser().id
                });
                U.toast('Доставка обновлена', 'success');
                onDone();
            }
        });
    }

    App.pages.deliveries = {
        title: 'Доставки',
        render: function (root, ctx) {
            if (ctx.query && ctx.query.order) state.order = ctx.query.order;

            const canEdit = App.auth.can('deliveries', 'edit');
            const all = getFiltered(false);
            const pageData = U.paginate(all, state.page, state.perPage);
            state.page = pageData.page;

            const deliveryStatuses = DB.all('deliveryStatuses');
            const couriers = DB.all('couriers').slice().sort(U.by('name'));
            const base = getFiltered(true);
            const orderFilter = currentOrderFilter();
            const activeCount = DB.all('deliveries').filter(function (delivery) {
                return ['waiting', 'assigned', 'on_way'].indexOf(delivery.status) !== -1;
            }).length;

            const chips = [{ code: '', name: 'Все', count: base.length }].concat(deliveryStatuses.map(function (item) {
                return {
                    code: item.code,
                    name: item.name,
                    count: base.filter(function (delivery) { return delivery.status === item.code; }).length
                };
            }));

            let html = '';

            html +=
                '<div class="page-head">' +
                    '<div><p class="page-head__eyebrow">Операции</p><h2>Доставки</h2>' +
                        '<p class="page-head__sub">Всего: ' + DB.all('deliveries').length + ' · активных: ' + activeCount + '</p></div>' +
                    '<div class="page-head__actions">' +
                        '<button type="button" class="btn btn--ghost" id="exportDeliveries">' + U.icon('download') + ' Экспорт CSV</button>' +
                        (canEdit ? '<button type="button" class="btn btn--primary" id="createDelivery">' + U.icon('plus') + ' Новая доставка</button>' : '') +
                    '</div>' +
                '</div>';

            if (orderFilter) {
                html += '<div class="alert alert--info mb-16">' + U.icon('truck') +
                    '<div>Показана доставка по заказу <a href="#/orders/' + U.esc(orderFilter.id) + '"><strong>' +
                    U.esc(orderFilter.number) + '</strong></a>. ' +
                    '<button type="button" class="btn--link" id="clearOrderFilter">Сбросить фильтр</button></div></div>';
            }

            html +=
                '<div class="card">' +
                    '<div class="toolbar">' +
                        '<form class="toolbar__search" id="deliveriesSearchForm">' + U.icon('search') +
                            '<input class="input" type="search" id="deliveriesSearch" placeholder="Поиск по номеру заказа, клиенту, адресу…" value="' + U.esc(state.search) + '">' +
                        '</form>' +
                        '<button type="submit" form="deliveriesSearchForm" class="btn btn--dark btn--sm">Найти</button>' +
                        '<span class="toolbar__spacer"></span>' +
                        '<span class="table-foot__info">Найдено: <strong>' + all.length + '</strong></span>' +
                    '</div>' +
                    '<div class="filters" style="grid-template-columns:repeat(4,minmax(0,1fr))">' +
                        '<div class="field"><label for="deliveryFrom">Дата с</label>' +
                            '<input class="input" type="date" id="deliveryFrom" value="' + U.esc(state.from) + '"></div>' +
                        '<div class="field"><label for="deliveryTo">Дата по</label>' +
                            '<input class="input" type="date" id="deliveryTo" value="' + U.esc(state.to) + '"></div>' +
                        '<div class="field"><label for="deliveryStatus">Статус</label>' +
                            '<select class="select" id="deliveryStatus"><option value="">Все статусы</option>' +
                            U.optionList(deliveryStatuses.map(function (item) { return { value: item.code, label: item.name }; }), state.status) +
                            '</select></div>' +
                        '<div class="field"><label for="deliveryCourier">Курьер</label>' +
                            '<select class="select" id="deliveryCourier"><option value="">Все курьеры</option>' +
                            U.optionList(couriers.map(function (courier) { return { value: courier.id, label: courier.name }; }), state.courier) +
                            '</select></div>' +
                    '</div>' +
                    '<div class="toolbar" style="padding-top:10px;padding-bottom:10px;border-bottom:1px solid var(--line)">' +
                        '<div class="chip-row">' +
                            chips.map(function (chip) {
                                return '<button type="button" class="chip' + (state.status === chip.code ? ' is-active' : '') +
                                    '" data-delivery-chip="' + U.esc(chip.code) + '">' + U.esc(chip.name) +
                                    ' <span class="chip__count">' + chip.count + '</span></button>';
                            }).join('') +
                        '</div>' +
                        '<span class="toolbar__spacer"></span>' +
                        '<button type="button" class="filter-reset" id="resetDeliveryFilters">' + U.icon('refresh', 'icon--sm') + ' Сбросить</button>' +
                    '</div>' +
                    '<div class="table-wrap">' +
                        '<table class="table">' +
                            '<thead><tr><th>Заказ</th><th>Клиент</th><th>Адрес</th><th>Курьер</th>' +
                                '<th>Время</th><th>Статус</th><th></th></tr></thead>' +
                            '<tbody>' +
                                (pageData.items.length ? pageData.items.map(function (delivery) {
                                    const order = DB.getOrder(delivery.orderId);
                                    const client = order ? DB.getClient(order.clientId) : null;
                                    const courier = DB.getCourier(delivery.courierId);
                                    const meta = DB.getDeliveryStatusMeta(delivery.status);
                                    return '<tr>' +
                                        '<td>' + (order ? '<a class="cell-title" href="#/orders/' + U.esc(order.id) + '">' +
                                            U.esc(order.number) + '</a>' : '<span class="cell-muted">Заказ удалён</span>') +
                                            '<span class="cell-sub">' + U.fmtDate(delivery.createdAt) + '</span></td>' +
                                        '<td><span class="cell-title">' + U.esc(client ? client.name : '—') + '</span>' +
                                            '<span class="cell-sub">' + U.esc(client ? client.phone : '') + '</span></td>' +
                                        '<td><div class="order-address" title="' + U.esc(delivery.address) + '">' + U.esc(delivery.address) + '</div></td>' +
                                        '<td>' + (courier ? '<span class="cell-title">' + U.esc(courier.name) + '</span>' +
                                            '<span class="cell-sub">' + U.esc(courier.phone) + '</span>' : '<span class="cell-muted">Не назначен</span>') + '</td>' +
                                        '<td class="cell-nowrap"><span class="cell-title">' + U.fmtTime(delivery.scheduledAt) + '</span>' +
                                            '<span class="cell-sub">' + U.fmtDate(delivery.scheduledAt) + '</span></td>' +
                                        '<td>' + U.badge(meta.name, meta.color) + '</td>' +
                                        '<td><div class="row-actions">' +
                                            (order ? '<a class="icon-btn" href="#/orders/' + U.esc(order.id) + '" title="Открыть заказ">' + U.icon('eye') + '</a>' : '') +
                                            (canEdit ? '<button type="button" class="icon-btn" data-edit-delivery="' + U.esc(delivery.id) +
                                                '" title="Редактировать">' + U.icon('edit') + '</button>' : '') +
                                        '</div></td>' +
                                    '</tr>';
                                }).join('') : '<tr><td colspan="7">' + U.emptyState({
                                    icon: 'truck',
                                    title: 'Доставки не найдены',
                                    text: 'Измените фильтры или создайте новую доставку.',
                                    action: canEdit ? '<button type="button" class="btn btn--primary btn--sm" id="emptyCreateDelivery">Создать доставку</button>' : ''
                                }) + '</td></tr>') +
                            '</tbody>' +
                        '</table>' +
                    '</div>' +
                    '<div class="table-foot">' +
                        '<span class="table-foot__info">Показано <strong>' + pageData.from + '–' + pageData.to +
                            '</strong> из <strong>' + pageData.total + '</strong></span>' +
                        '<div id="deliveriesPager"></div>' +
                    '</div>' +
                '</div>';

            root.innerHTML = html;

            const rerender = function () { App.pages.deliveries.render(root, ctx); };

            root.querySelector('#deliveriesSearchForm').addEventListener('submit', function (event) {
                event.preventDefault();
                state.search = root.querySelector('#deliveriesSearch').value;
                state.page = 1;
                rerender();
            });

            [['deliveryFrom', 'from'], ['deliveryTo', 'to'], ['deliveryStatus', 'status'], ['deliveryCourier', 'courier']].forEach(function (pair) {
                const input = root.querySelector('#' + pair[0]);
                input.addEventListener('change', function () {
                    state[pair[1]] = input.value;
                    state.page = 1;
                    rerender();
                });
            });

            root.querySelectorAll('[data-delivery-chip]').forEach(function (button) {
                button.addEventListener('click', function () {
                    state.status = button.getAttribute('data-delivery-chip');
                    state.page = 1;
                    rerender();
                });
            });

            const reset = function () { resetFilters(); rerender(); };
            root.querySelector('#resetDeliveryFilters').addEventListener('click', reset);
            const clearOrder = root.querySelector('#clearOrderFilter');
            if (clearOrder) clearOrder.addEventListener('click', reset);

            const create = function () { openCreateModal(rerender); };
            const createBtn = root.querySelector('#createDelivery');
            if (createBtn) createBtn.addEventListener('click', create);
            const emptyCreate = root.querySelector('#emptyCreateDelivery');
            if (emptyCreate) emptyCreate.addEventListener('click', create);

            root.querySelectorAll('[data-edit-delivery]').forEach(function (button) {
                button.addEventListener('click', function () {
                    const delivery = DB.getDelivery(button.getAttribute('data-edit-delivery'));
                    if (delivery) openEditModal(delivery, rerender);
                });
            });

            const exportBtn = root.querySelector('#exportDeliveries');
            if (exportBtn) {
                exportBtn.addEventListener('click', function () {
                    const rows = all.map(function (delivery) {
                        const order = DB.getOrder(delivery.orderId);
                        const client = order ? DB.getClient(order.clientId) : null;
                        const courier = DB.getCourier(delivery.courierId);
                        const meta = DB.getDeliveryStatusMeta(delivery.status);
                        return [
                            order ? order.number : '',
                            U.fmtDateTime(delivery.scheduledAt),
                            client ? client.name : '',
                            client ? client.phone : '',
                            delivery.address,
                            courier ? courier.name : 'Не назначен',
                            meta.name,
                            delivery.deliveredAt ? U.fmtDateTime(delivery.deliveredAt) : '',
                            delivery.note || ''
                        ];
                    });
                    U.csv('deliveries_' + U.exportTimestamp() + '.csv',
                        ['Заказ', 'Время доставки', 'Клиент', 'Телефон', 'Адрес', 'Курьер', 'Статус', 'Доставлено', 'Комментарий'],
                        rows);
                    U.toast('Экспортировано доставок: ' + rows.length, 'success');
                });
            }

            U.renderPagination(root.querySelector('#deliveriesPager'), {
                page: state.page,
                perPage: state.perPage,
                total: all.length,
                perPageChange: true,
                onChange: function (page) {
                    state.page = page;
                    rerender();
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                },
                onPerPageChange: function (perPage) {
                    state.perPage = perPage;
                    state.page = 1;
                    rerender();
                }
            });
        }
    };
})();
