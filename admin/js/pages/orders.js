/* =========================================================
   Заказы: список, фильтры, пагинация, детали, смена статуса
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
        client: '',
        courier: '',
        from: '',
        to: '',
        page: 1,
        perPage: 10
    };

    const PAYMENT_LABELS = { card: 'Картой', cash: 'Наличными', online: 'Онлайн' };
    const SOURCE_LABELS = { site: 'Сайт', phone: 'Телефон', repeat: 'Повторный' };

    function clientName(id) {
        const client = DB.getClient(id);
        return client ? client.name : 'Клиент удалён';
    }

    function courierName(id) {
        const courier = DB.getCourier(id);
        return courier ? courier.name : '';
    }

    function getFiltered(ignoreStatus) {
        const search = state.search.trim().toLowerCase();

        return DB.all('orders')
            .filter(function (order) {
                if (!ignoreStatus && state.status && order.statusId !== state.status) return false;
                if (state.client && order.clientId !== state.client) return false;
                if (state.courier === 'none') {
                    if (order.courierId) return false;
                } else if (state.courier && order.courierId !== state.courier) {
                    return false;
                }
                if (state.from && !U.inRange(order.createdAt, state.from, null)) return false;
                if (state.to && !U.inRange(order.createdAt, null, state.to)) return false;

                if (search) {
                    const client = DB.getClient(order.clientId);
                    const courier = DB.getCourier(order.courierId);
                    const haystack = [
                        order.number, order.address, order.comment,
                        client ? client.name : '', client ? client.phone : '',
                        courier ? courier.name : ''
                    ].join(' ').toLowerCase();
                    if (haystack.indexOf(search) === -1) return false;
                }
                return true;
            })
            .sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });
    }

    function resetFilters() {
        state.search = '';
        state.status = '';
        state.client = '';
        state.courier = '';
        state.from = '';
        state.to = '';
        state.page = 1;
    }

    function nextStatusFor(order) {
        const allowed = DB.allowedStatuses(order);
        return allowed.find(function (status) {
            return status.id !== order.statusId && status.code !== 'cancelled';
        }) || null;
    }

    function renderList(root, ctx) {
        if (ctx.query && ctx.query.status) state.status = ctx.query.status;
        if (ctx.query && ctx.query.client) state.client = ctx.query.client;

        const canEdit = App.auth.can('orders', 'edit');
        const allOrders = getFiltered(false);
        const pageData = U.paginate(allOrders, state.page, state.perPage);
        state.page = pageData.page;

        const statuses = DB.statuses();
        const clients = DB.all('clients').slice().sort(U.by('name'));
        const couriers = DB.all('couriers').slice().sort(U.by('name'));

        const baseForCounts = getFiltered(true);
        const countFor = function (statusId) {
            if (!statusId) return baseForCounts.length;
            return baseForCounts.filter(function (order) { return order.statusId === statusId; }).length;
        };

        const chipItems = [{ id: '', name: 'Все', count: baseForCounts.length }].concat(statuses.map(function (status) {
            return { id: status.id, name: status.name, count: countFor(status.id) };
        }));

        let html = '';

        html +=
            '<div class="page-head">' +
                '<div><p class="page-head__eyebrow">Операции</p><h2>Заказы</h2>' +
                    '<p class="page-head__sub">Всего заказов: ' + DB.all('orders').length +
                    ' · активных: ' + DB.all('orders').filter(function (order) {
                        const status = DB.getStatus(order.statusId);
                        return status && !status.final;
                    }).length + '</p></div>' +
                '<div class="page-head__actions">' +
                    '<button type="button" class="btn btn--ghost" id="exportOrders">' + U.icon('download') + ' Экспорт CSV</button>' +
                    (canEdit ? '<a class="btn btn--primary" href="#/deliveries">' + U.icon('truck') + ' Доставки</a>' : '') +
                '</div>' +
            '</div>';

        html +=
            '<div class="card">' +
                '<div class="toolbar">' +
                    '<form class="toolbar__search" id="ordersSearchForm">' +
                        U.icon('search') +
                        '<input class="input" type="search" id="ordersSearch" placeholder="Поиск по номеру, клиенту, телефону, адресу…" value="' + U.esc(state.search) + '">' +
                    '</form>' +
                    '<button type="submit" form="ordersSearchForm" class="btn btn--dark btn--sm">Найти</button>' +
                    '<span class="toolbar__spacer"></span>' +
                    '<span class="table-foot__info">Найдено: <strong>' + allOrders.length + '</strong></span>' +
                '</div>' +
                '<div class="filters">' +
                    '<div class="field"><label for="filterFrom">Дата с</label>' +
                        '<input class="input" type="date" id="filterFrom" value="' + U.esc(state.from) + '"></div>' +
                    '<div class="field"><label for="filterTo">Дата по</label>' +
                        '<input class="input" type="date" id="filterTo" value="' + U.esc(state.to) + '"></div>' +
                    '<div class="field"><label for="filterStatus">Статус</label>' +
                        '<select class="select" id="filterStatus"><option value="">Все статусы</option>' +
                        U.optionList(statuses.map(function (s) { return { value: s.id, label: s.name }; }), state.status) +
                        '</select></div>' +
                    '<div class="field"><label for="filterClient">Клиент</label>' +
                        '<select class="select" id="filterClient"><option value="">Все клиенты</option>' +
                        U.optionList(clients.map(function (c) { return { value: c.id, label: c.name }; }), state.client) +
                        '</select></div>' +
                    '<div class="field"><label for="filterCourier">Курьер</label>' +
                        '<select class="select" id="filterCourier"><option value="">Все курьеры</option>' +
                        '<option value="none"' + (state.courier === 'none' ? ' selected' : '') + '>Без курьера</option>' +
                        U.optionList(couriers.map(function (c) { return { value: c.id, label: c.name }; }), state.courier) +
                        '</select></div>' +
                '</div>' +
                '<div class="toolbar" style="padding-top:10px;padding-bottom:10px;border-bottom:1px solid var(--line)">' +
                    '<div class="chip-row">' +
                        chipItems.map(function (chip) {
                            return '<button type="button" class="chip' + (state.status === chip.id ? ' is-active' : '') +
                                '" data-status-chip="' + U.esc(chip.id) + '">' + U.esc(chip.name) +
                                ' <span class="chip__count">' + chip.count + '</span></button>';
                        }).join('') +
                    '</div>' +
                    '<span class="toolbar__spacer"></span>' +
                    '<button type="button" class="filter-reset" id="resetFilters">' + U.icon('refresh', 'icon--sm') + ' Сбросить</button>' +
                '</div>' +
                '<div class="table-wrap">' +
                    '<table class="table table--orders">' +
                        '<thead><tr>' +
                            '<th>Заказ</th><th>Клиент</th><th>Адрес</th><th>Статус</th>' +
                            '<th>Курьер</th><th class="cell-right">Сумма</th><th></th>' +
                        '</tr></thead>' +
                        '<tbody>' +
                            (pageData.items.length ? pageData.items.map(function (order) {
                                const client = DB.getClient(order.clientId);
                                const status = DB.getStatus(order.statusId);
                                const courier = DB.getCourier(order.courierId);
                                const next = nextStatusFor(order);
                                return '<tr>' +
                                    '<td><a class="order-number" href="#/orders/' + U.esc(order.id) + '">' + U.esc(order.number) + '</a>' +
                                        '<span class="cell-sub">' + U.fmtDate(order.createdAt) + ', ' + U.fmtTime(order.createdAt) + '</span></td>' +
                                    '<td><span class="cell-title">' + U.esc(client ? client.name : '—') + '</span>' +
                                        '<span class="cell-sub">' + U.esc(client ? client.phone : '') + '</span></td>' +
                                    '<td><div class="order-address" title="' + U.esc(order.address) + '">' + U.esc(order.address) + '</div></td>' +
                                    '<td>' + U.statusBadge(status) + '</td>' +
                                    '<td>' + (courier ? '<span class="cell-title">' + U.esc(courier.name) + '</span>' : '<span class="cell-muted">Не назначен</span>') + '</td>' +
                                    '<td class="cell-right cell-strong">' + U.money(DB.orderTotal(order)) + '</td>' +
                                    '<td><div class="row-actions">' +
                                        '<a class="icon-btn" href="#/orders/' + U.esc(order.id) + '" title="Открыть заказ">' + U.icon('eye') + '</a>' +
                                        (canEdit && next ? '<button type="button" class="icon-btn" data-next-order="' + U.esc(order.id) +
                                            '" title="Перевести в «' + U.esc(next.name) + '»">' + U.icon('check') + '</button>' : '') +
                                    '</div></td>' +
                                '</tr>';
                            }).join('') : '<tr><td colspan="7">' + U.emptyState({
                                icon: 'orders',
                                title: 'Заказы не найдены',
                                text: 'Попробуйте изменить фильтры или поисковый запрос.',
                                action: '<button type="button" class="btn btn--ghost btn--sm" id="emptyReset">Сбросить фильтры</button>'
                            }) + '</td></tr>') +
                        '</tbody>' +
                    '</table>' +
                '</div>' +
                '<div class="table-foot">' +
                    '<span class="table-foot__info">Показано <strong>' + pageData.from + '–' + pageData.to +
                        '</strong> из <strong>' + pageData.total + '</strong></span>' +
                    '<div id="ordersPager"></div>' +
                '</div>' +
            '</div>';

        root.innerHTML = html;

        const searchForm = root.querySelector('#ordersSearchForm');
        searchForm.addEventListener('submit', function (event) {
            event.preventDefault();
            state.search = root.querySelector('#ordersSearch').value;
            state.page = 1;
            App.pages.orders.render(root, ctx);
        });

        function bindFilter(id, key) {
            const input = root.querySelector('#' + id);
            if (!input) return;
            input.addEventListener('change', function () {
                state[key] = input.value;
                state.page = 1;
                App.pages.orders.render(root, ctx);
            });
        }

        bindFilter('filterFrom', 'from');
        bindFilter('filterTo', 'to');
        bindFilter('filterStatus', 'status');
        bindFilter('filterClient', 'client');
        bindFilter('filterCourier', 'courier');

        root.querySelectorAll('[data-status-chip]').forEach(function (button) {
            button.addEventListener('click', function () {
                state.status = button.getAttribute('data-status-chip');
                state.page = 1;
                App.pages.orders.render(root, ctx);
            });
        });

        const reset = function () {
            resetFilters();
            App.pages.orders.render(root, ctx);
        };

        const resetBtn = root.querySelector('#resetFilters');
        if (resetBtn) resetBtn.addEventListener('click', reset);
        const emptyReset = root.querySelector('#emptyReset');
        if (emptyReset) emptyReset.addEventListener('click', reset);

        root.querySelectorAll('[data-next-order]').forEach(function (button) {
            button.addEventListener('click', async function () {
                const order = DB.getOrder(button.getAttribute('data-next-order'));
                const next = order ? nextStatusFor(order) : null;
                if (!order || !next) return;
                const ok = await U.confirm({
                    title: 'Смена статуса',
                    message: 'Перевести заказ ' + order.number + ' в статус «' + next.name + '»?',
                    confirmText: 'Перевести'
                });
                if (!ok) return;
                DB.setOrderStatus(order.id, next.id, { userId: App.auth.currentUser().id });
                U.toast('Заказ ' + order.number + ' переведён в статус «' + next.name + '»', 'success');
                App.pages.orders.render(root, ctx);
            });
        });

        const exportBtn = root.querySelector('#exportOrders');
        if (exportBtn) {
            exportBtn.addEventListener('click', function () {
                const rows = allOrders.map(function (order) {
                    const client = DB.getClient(order.clientId);
                    const status = DB.getStatus(order.statusId);
                    return [
                        order.number,
                        U.fmtDateTime(order.createdAt),
                        client ? client.name : '',
                        client ? client.phone : '',
                        order.address,
                        status ? status.name : '',
                        courierName(order.courierId) || 'Не назначен',
                        DB.orderItemsCount(order),
                        DB.orderTotal(order),
                        PAYMENT_LABELS[order.payment] || order.payment
                    ];
                });
                U.csv('orders_' + U.exportTimestamp() + '.csv',
                    ['Номер', 'Дата', 'Клиент', 'Телефон', 'Адрес', 'Статус', 'Курьер', 'Позиций', 'Сумма', 'Оплата'],
                    rows);
                U.toast('Экспортировано заказов: ' + rows.length, 'success');
            });
        }

        U.renderPagination(root.querySelector('#ordersPager'), {
            page: state.page,
            perPage: state.perPage,
            total: allOrders.length,
            onChange: function (page) {
                state.page = page;
                App.pages.orders.render(root, ctx);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            },
            onPerPageChange: function (perPage) {
                state.perPage = perPage;
                state.page = 1;
                App.pages.orders.render(root, ctx);
            },
            perPageChange: true
        });
    }

    function renderDetail(root, ctx) {
        const order = DB.getOrder(ctx.params.id);

        if (!order) {
            root.innerHTML = '<div class="forbidden">' +
                '<div class="forbidden__code">404</div>' +
                '<h2>Заказ не найден</h2>' +
                '<p>Возможно, он был удалён или ссылка устарела.</p>' +
                '<a class="btn btn--primary" href="#/orders">К списку заказов</a>' +
            '</div>';
            return;
        }

        const client = DB.getClient(order.clientId);
        const status = DB.getStatus(order.statusId);
        const courier = DB.getCourier(order.courierId);
        const delivery = DB.getDeliveryByOrder(order.id);
        const deliveryMeta = delivery ? DB.getDeliveryStatusMeta(delivery.status) : null;
        const canEdit = App.auth.can('orders', 'edit');
        const allowed = DB.allowedStatuses(order);
        const transitions = allowed.filter(function (item) { return item.id !== order.statusId; });
        const history = (order.history || []).slice().sort(function (a, b) { return new Date(a.at) - new Date(b.at); });

        let html = '';

        html += '<a class="back-link" href="#/orders">' + U.icon('arrow-left') + ' Назад к заказам</a>';

        html +=
            '<div class="detail-head">' +
                '<div>' +
                    '<div class="detail-head__title"><h2>Заказ ' + U.esc(order.number) + '</h2>' + U.statusBadge(status) + '</div>' +
                    '<div class="detail-head__meta">' +
                        '<span>' + U.icon('calendar') + U.fmtDateTime(order.createdAt) + '</span>' +
                        '<span>' + U.icon('user') + U.esc(client ? client.name : 'Клиент удалён') + '</span>' +
                        '<span>' + U.icon('box') + DB.orderItemsCount(order) + ' поз.</span>' +
                        '<span>' + U.icon('money') + U.money(DB.orderTotal(order)) + '</span>' +
                    '</div>' +
                '</div>' +
                '<div class="page-head__actions">' +
                    (canEdit ? '<button type="button" class="btn btn--primary" id="assignCourierBtn">' + U.icon('bike') + ' ' +
                        (courier ? 'Изменить курьера' : 'Назначить курьера') + '</button>' : '') +
                    '<a class="btn btn--ghost" href="#/deliveries?order=' + encodeURIComponent(order.id) + '">' + U.icon('truck') + ' Доставка</a>' +
                '</div>' +
            '</div>';

        html += '<div class="grid grid--sidebar">';

        /* Левая колонка */
        html += '<div class="stack">';

        html +=
            '<div class="card">' +
                '<div class="card__head"><div><h3>Состав заказа</h3><p>' + (order.items || []).length + ' позиции</p></div></div>' +
                '<div class="card__body">' +
                    '<table class="order-items">' +
                        '<thead><tr><th>Блюдо</th><th>Кол-во</th><th>Цена</th><th>Сумма</th></tr></thead>' +
                        '<tbody>' +
                            (order.items || []).map(function (item) {
                                return '<tr>' +
                                    '<td><span class="cell-title">' + U.esc(item.name) + '</span></td>' +
                                    '<td><span class="qty">× ' + U.esc(item.qty) + '</span></td>' +
                                    '<td>' + U.money(item.price) + '</td>' +
                                    '<td>' + U.money(item.price * item.qty) + '</td>' +
                                '</tr>';
                            }).join('') +
                        '</tbody>' +
                    '</table>' +
                    '<div class="totals">' +
                        '<div class="totals__row"><span>Блюда</span><span>' + U.money(DB.orderSubtotal(order)) + '</span></div>' +
                        '<div class="totals__row"><span>Доставка</span><span>' + (order.deliveryFee ? U.money(order.deliveryFee) : 'Бесплатно') + '</span></div>' +
                        '<div class="totals__row totals__row--total"><span>Итого</span><span>' + U.money(DB.orderTotal(order)) + '</span></div>' +
                    '</div>' +
                '</div>' +
            '</div>';

        html +=
            '<div class="card">' +
                '<div class="card__head"><div><h3>История статусов</h3><p>' + history.length + ' событий</p></div></div>' +
                '<div class="card__body">' +
                    (history.length ? '<div class="timeline">' + history.map(function (entry) {
                        const entryStatus = DB.getStatus(entry.statusId);
                        const actor = DB.getUser(entry.userId);
                        return '<div class="tl-item">' +
                            '<span class="tl-item__dot" style="background:' + U.esc(entryStatus ? entryStatus.color : '#C8CDD5') + '"></span>' +
                            '<div class="tl-item__head">' + U.esc(entryStatus ? entryStatus.name : 'Статус') +
                                '<span class="tl-item__time">' + U.fmtDateTime(entry.at) + '</span></div>' +
                            '<div class="tl-item__sub">' + U.esc(actor ? actor.name : 'Система') + '</div>' +
                            (entry.note ? '<div class="tl-item__note">' + U.esc(entry.note) + '</div>' : '') +
                        '</div>';
                    }).join('') + '</div>' : '<p class="text-muted text-sm">Событий пока нет.</p>') +
                '</div>' +
            '</div>';

        html += '</div>';

        /* Правая колонка */
        html += '<aside class="stack">';

        html +=
            '<div class="card">' +
                '<div class="card__head"><div><h3>Статус заказа</h3></div>' + U.statusBadge(status) + '</div>' +
                '<div class="card__body">' +
                    (canEdit && transitions.length ?
                        '<div class="status-actions">' +
                            transitions.map(function (item) {
                                return '<button type="button" class="btn ' +
                                    (item.code === 'cancelled' ? 'btn--danger-ghost' : 'btn--ghost') +
                                    '" data-set-status="' + U.esc(item.id) + '">' +
                                    U.icon(item.code === 'cancelled' ? 'x' : 'check') +
                                    (item.code === 'cancelled' ? ' Отменить заказ' : ' Перевести в «' + U.esc(item.name) + '»') +
                                '</button>';
                            }).join('') +
                            '<p class="action-note">Переходы выполняются по цепочке статусов. Отмена доступна до доставки.</p>' +
                        '</div>'
                        : '<p class="text-muted text-sm">' + (canEdit ? 'Заказ в финальном статусе, дальнейшие переходы недоступны.' : 'Недостаточно прав для изменения статуса.') + '</p>') +
                '</div>' +
            '</div>';

        html +=
            '<div class="card">' +
                '<div class="card__head"><div><h3>Клиент</h3></div>' +
                    (client ? '<a class="card__link" href="#/clients/' + U.esc(client.id) + '">Карточка ' + U.icon('chevron-right') + '</a>' : '') +
                '</div>' +
                '<div class="card__body">' +
                    (client ?
                        '<div class="info-list">' +
                            '<div class="info-list__row"><span class="info-list__label">Имя</span><span class="info-list__value">' + U.esc(client.name) + '</span></div>' +
                            '<div class="info-list__row"><span class="info-list__label">Телефон</span><span class="info-list__value"><a href="tel:' + U.esc(client.phone) + '">' + U.esc(client.phone) + '</a></span></div>' +
                            '<div class="info-list__row"><span class="info-list__label">Email</span><span class="info-list__value">' + U.esc(client.email || '—') + '</span></div>' +
                            '<div class="info-list__row"><span class="info-list__label">Адрес</span><span class="info-list__value">' + U.esc(order.address) + '</span></div>' +
                        '</div>'
                        : '<p class="text-muted text-sm">Клиент не найден.</p>') +
                '</div>' +
            '</div>';

        html +=
            '<div class="card">' +
                '<div class="card__head"><div><h3>Доставка</h3></div>' +
                    (deliveryMeta ? '<span class="badge" style="background:' + U.tint(deliveryMeta.color) + ';color:' + U.esc(deliveryMeta.color) + '">' +
                        U.esc(deliveryMeta.name) + '</span>' : '') +
                '</div>' +
                '<div class="card__body">' +
                    '<div class="info-list">' +
                        '<div class="info-list__row"><span class="info-list__label">Курьер</span><span class="info-list__value">' +
                            (courier ? '<a href="#/couriers/' + U.esc(courier.id) + '">' + U.esc(courier.name) + '</a>' : '<span class="text-muted">Не назначен</span>') +
                        '</span></div>' +
                        (courier ? '<div class="info-list__row"><span class="info-list__label">Телефон</span><span class="info-list__value"><a href="tel:' + U.esc(courier.phone) + '">' + U.esc(courier.phone) + '</a></span></div>' : '') +
                        '<div class="info-list__row"><span class="info-list__label">Адрес</span><span class="info-list__value">' + U.esc(order.address) + '</span></div>' +
                        '<div class="info-list__row"><span class="info-list__label">Время</span><span class="info-list__value">' + U.fmtDateTime(order.deliveryAt) + '</span></div>' +
                        (order.deliveredAt ? '<div class="info-list__row"><span class="info-list__label">Доставлен</span><span class="info-list__value">' + U.fmtDateTime(order.deliveredAt) + '</span></div>' : '') +
                    '</div>' +
                    (delivery ? '<div class="divider"></div><a class="btn btn--ghost btn--sm btn--block" href="#/deliveries?order=' +
                        encodeURIComponent(order.id) + '">' + U.icon('truck') + ' Открыть доставку</a>' : '') +
                '</div>' +
            '</div>';

        html +=
            '<div class="card">' +
                '<div class="card__head"><div><h3>Детали</h3></div></div>' +
                '<div class="card__body"><div class="info-list">' +
                    '<div class="info-list__row"><span class="info-list__label">Оплата</span><span class="info-list__value">' + U.esc(PAYMENT_LABELS[order.payment] || '—') + '</span></div>' +
                    '<div class="info-list__row"><span class="info-list__label">Источник</span><span class="info-list__value">' + U.esc(SOURCE_LABELS[order.source] || '—') + '</span></div>' +
                    '<div class="info-list__row"><span class="info-list__label">Комментарий</span><span class="info-list__value">' + U.esc(order.comment || '—') + '</span></div>' +
                '</div></div>' +
            '</div>';

        html += '</aside></div>';

        root.innerHTML = html;

        root.querySelectorAll('[data-set-status]').forEach(function (button) {
            button.addEventListener('click', async function () {
                const target = DB.getStatus(button.getAttribute('data-set-status'));
                if (!target) return;
                const isCancel = target.code === 'cancelled';
                const ok = await U.confirm({
                    title: isCancel ? 'Отмена заказа' : 'Смена статуса',
                    message: isCancel
                        ? 'Отменить заказ ' + order.number + '? Действие изменит статус и освободит курьера.'
                        : 'Перевести заказ ' + order.number + ' в статус «' + target.name + '»?',
                    confirmText: isCancel ? 'Отменить заказ' : 'Перевести',
                    danger: isCancel
                });
                if (!ok) return;
                DB.setOrderStatus(order.id, target.id, {
                    userId: App.auth.currentUser().id,
                    note: isCancel ? 'Отменён из панели управления' : ''
                });
                U.toast('Статус заказа обновлён: ' + target.name, 'success');
                App.pages.orders.render(root, ctx);
            });
        });

        const assignBtn = root.querySelector('#assignCourierBtn');
        if (assignBtn) {
            assignBtn.addEventListener('click', function () {
                const couriers = DB.all('couriers').slice().sort(U.by('name'));
                const currentCourier = order.courierId || '';
                U.formModal({
                    title: courier ? 'Изменить курьера' : 'Назначить курьера',
                    subtitle: 'Заказ ' + order.number,
                    fields: [
                        {
                            name: 'courierId',
                            label: 'Курьер',
                            type: 'select',
                            required: false,
                            value: currentCourier,
                            placeholder: 'Без курьера',
                            options: couriers.map(function (item) {
                                const stateLabel = DB.courierState(item) === 'free' ? 'свободен' :
                                    DB.courierState(item) === 'busy' ? 'на доставке' : 'не на смене';
                                return { value: item.id, label: item.name + ' — ' + stateLabel };
                            }),
                            hint: 'Курьер должен быть на смене, чтобы получить заказ.'
                        },
                        {
                            name: 'address',
                            label: 'Адрес доставки',
                            type: 'text',
                            required: true,
                            full: true,
                            value: order.address
                        },
                        {
                            name: 'scheduledAt',
                            label: 'Время доставки',
                            type: 'datetime-local',
                            value: U.datetimeInput(order.deliveryAt || new Date())
                        }
                    ],
                    submitText: 'Сохранить',
                    onSubmit: function (values) {
                        const scheduled = values.scheduledAt ? new Date(values.scheduledAt).toISOString() : null;
                        DB.assignCourier(order.id, values.courierId || '', {
                            address: values.address,
                            scheduledAt: scheduled
                        });
                        U.toast(values.courierId ? 'Курьер назначен' : 'Курьер снят с заказа', 'success');
                        App.pages.orders.render(root, ctx);
                    }
                });
            });
        }
    }

    App.pages.orders = {
        title: 'Заказы',
        render: function (root, ctx) {
            if (ctx && ctx.params && ctx.params.id) {
                document.title = 'Заказ — TopChef';
                renderDetail(root, ctx);
            } else {
                document.title = 'Заказы — TopChef';
                renderList(root, ctx);
            }
        }
    };
})();
