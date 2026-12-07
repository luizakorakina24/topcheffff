/* =========================================================
   Дашборд
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};
    App.pages = App.pages || {};

    const U = App.utils;

    function greeting() {
        const hour = new Date().getHours();
        if (hour < 6) return 'Доброй ночи';
        if (hour < 12) return 'Доброе утро';
        if (hour < 18) return 'Добрый день';
        return 'Добрый вечер';
    }

    App.pages.dashboard = {
        title: 'Обзор',
        render: function (root) {
            const DB = App.db;
            const auth = App.auth;
            const user = auth.currentUser();
            const settings = DB.getSettings();

            const todayKey = U.dateInput(new Date());
            const orders = DB.all('orders');
            const todayOrders = orders.filter(function (order) { return U.dateInput(order.createdAt) === todayKey; });
            const activeOrders = orders.filter(function (order) {
                const status = DB.getStatus(order.statusId);
                return status && !status.final;
            });
            const inDelivery = orders.filter(function (order) {
                const status = DB.getStatus(order.statusId);
                return status && status.code === 'delivering';
            });
            const todayRevenue = todayOrders.filter(function (order) {
                const status = DB.getStatus(order.statusId);
                return status && status.code === 'delivered';
            }).reduce(function (sum, order) { return sum + DB.orderTotal(order); }, 0);
            const todayDelivered = todayOrders.filter(function (order) {
                const status = DB.getStatus(order.statusId);
                return status && status.code === 'delivered';
            }).length;
            const avgCheck = todayDelivered ? Math.round(todayRevenue / todayDelivered) : 0;
            const couriers = DB.all('couriers');
            const onShift = couriers.filter(function (courier) { return courier.onShift; });
            const freeCouriers = onShift.filter(function (courier) { return DB.courierState(courier) === 'free'; });

            const statuses = DB.statuses();
            const recentOrders = orders.slice(0, 8);

            const dateLabel = new Date().toLocaleDateString('ru-RU', {
                weekday: 'long', day: 'numeric', month: 'long'
            });

            const canOrders = auth.can('orders', 'view');
            const canReports = auth.can('reports', 'view');
            const canCouriers = auth.can('couriers', 'view');
            const canDeliveries = auth.can('deliveries', 'view');
            const canMenu = auth.can('menu', 'view');

            let html = '';

            html +=
                '<section class="dash-hero">' +
                    '<div class="dash-hero__text">' +
                        '<div class="dash-hero__eyebrow">' + U.icon('calendar', 'icon--sm') + ' ' + U.esc(dateLabel) + '</div>' +
                        '<h2>' + U.esc(greeting()) + ', ' + U.esc((user.name || '').split(' ')[0]) + '!</h2>' +
                        '<p>Краткая сводка по заказам и доставкам' + (canReports ? ' на сегодня' : '') + '. ' +
                            'У вас ' + activeOrders.length + ' активных заказ' + plural(activeOrders.length, '', 'а', 'ов') + '.</p>' +
                    '</div>' +
                    '<div class="dash-hero__actions">' +
                        (canOrders ? '<a class="btn btn--primary" href="#/orders">' + U.icon('orders') + ' Все заказы</a>' : '') +
                        (canReports ? '<a class="btn btn--ghost" href="#/reports">' + U.icon('chart') + ' Отчёты</a>' : '') +
                    '</div>' +
                '</section>';

            if (canOrders) {
                html +=
                    '<div class="kpi-grid">' +
                        kpi('Заказы сегодня', U.number(todayOrders.length), 'orders', 'yellow',
                            'Всего за неделю: ' + orders.filter(function (order) {
                                return U.inRange(order.createdAt, U.daysAgoInput(6), U.todayInput());
                            }).length) +
                        kpi('Выручка сегодня', U.money(todayRevenue), 'money', 'green',
                            todayDelivered ? 'Средний чек: ' + U.money(avgCheck) : 'Доставленных заказов пока нет') +
                        kpi('Активные заказы', U.number(activeOrders.length), 'box', 'teal',
                            'В доставке: ' + inDelivery.length) +
                        kpi('Свободные курьеры', U.number(freeCouriers.length) + '<small>/ ' + onShift.length + '</small>', 'bike', 'blue',
                            onShift.length ? 'На смене: ' + onShift.length : 'Нет курьеров на смене') +
                    '</div>';
            } else {
                html +=
                    '<div class="card card--pad">' +
                        '<div class="alert alert--info">' + U.icon('alert') +
                            '<div>У вашей учётной записи нет доступа к разделу заказов. Доступные разделы отображаются в меню слева.</div>' +
                        '</div>' +
                    '</div>';
            }

            if (canOrders) {
                html +=
                    '<div class="dash-grid">' +
                        '<div class="card">' +
                            '<div class="card__head">' +
                                '<div><h3>Последние заказы</h3><p>Свежие поступления</p></div>' +
                                '<a class="card__link" href="#/orders">Все заказы ' + U.icon('chevron-right') + '</a>' +
                            '</div>' +
                            '<div class="table-wrap">' +
                                '<table class="table table--compact">' +
                                    '<thead><tr><th>Заказ</th><th>Клиент</th><th>Статус</th><th class="cell-right">Сумма</th></tr></thead>' +
                                    '<tbody>' +
                                        (recentOrders.length ? recentOrders.map(function (order) {
                                            const client = DB.getClient(order.clientId);
                                            const status = DB.getStatus(order.statusId);
                                            return '<tr>' +
                                                '<td><a class="cell-title" href="#/orders/' + U.esc(order.id) + '">' + U.esc(order.number) + '</a>' +
                                                    '<span class="cell-sub">' + U.fmtTime(order.createdAt) + '</span></td>' +
                                                '<td><span class="cell-title">' + U.esc(client ? client.name : '—') + '</span>' +
                                                    '<span class="cell-sub">' + U.esc(order.address || '') + '</span></td>' +
                                                '<td>' + U.statusBadge(status) + '</td>' +
                                                '<td class="cell-right cell-strong">' + U.money(DB.orderTotal(order)) + '</td>' +
                                            '</tr>';
                                        }).join('') : '<tr><td colspan="4">' + U.emptyState({
                                            icon: 'orders', title: 'Заказов пока нет', text: 'Новые заказы появятся здесь.'
                                        }) + '</td></tr>') +
                                    '</tbody>' +
                                '</table>' +
                            '</div>' +
                        '</div>' +
                        '<div class="stack">' +
                            '<div class="card">' +
                                '<div class="card__head"><div><h3>Статусы заказов</h3><p>Распределение активных и завершённых</p></div></div>' +
                                '<div class="card__body">' +
                                    '<div class="status-bars">' +
                                        statuses.map(function (status) {
                                            const count = orders.filter(function (order) { return order.statusId === status.id; }).length;
                                            return '<div class="status-bar">' +
                                                '<div class="status-bar__top"><span><i class="status-bar__dot" style="background:' + U.esc(status.color) + '"></i>' +
                                                    U.esc(status.name) + '</span><b>' + count + '</b></div>' +
                                                '<div class="status-bar__track"><div class="status-bar__fill" style="width:' +
                                                    U.percent(count, orders.length) + '%;background:' + U.esc(status.color) + '"></div></div>' +
                                            '</div>';
                                        }).join('') +
                                    '</div>' +
                                '</div>' +
                            '</div>' +
                            (canCouriers ? '<div class="card">' +
                                '<div class="card__head"><div><h3>Курьеры на смене</h3><p>' + onShift.length + ' из ' + couriers.length + '</p></div>' +
                                    '<a class="card__link" href="#/couriers">Все ' + U.icon('chevron-right') + '</a></div>' +
                                '<div class="card__body">' +
                                    (onShift.length ? '<div class="mini-list">' + onShift.slice(0, 5).map(function (courier) {
                                        const state = DB.courierState(courier);
                                        return '<div class="mini-list__item">' +
                                            U.avatar(courier.name, 'avatar--sm') +
                                            '<div class="mini-list__body"><div class="mini-list__title">' + U.esc(courier.name) + '</div>' +
                                                '<div class="mini-list__sub">' + U.esc(courier.transport || '') + '</div></div>' +
                                            U.courierBadge(state) +
                                        '</div>';
                                    }).join('') + '</div>' : '<p class="text-muted text-sm">Курьеры не на смене.</p>') +
                                '</div>' +
                            '</div>' : '') +
                            '<div class="card">' +
                                '<div class="card__head"><div><h3>Быстрые действия</h3></div></div>' +
                                '<div class="card__body"><div class="quick-grid">' +
                                    (canOrders ? quick('orders', 'Открыть заказы', '#/orders') : '') +
                                    (canDeliveries ? quick('truck', 'Доставки', '#/deliveries') : '') +
                                    (canMenu ? quick('menu', 'Меню', '#/menu') : '') +
                                    (canCouriers ? quick('bike', 'Курьеры', '#/couriers') : '') +
                                    (canReports ? quick('chart', 'Отчёты', '#/reports') : '') +
                                    (auth.can('statuses', 'view') ? quick('tag', 'Статусы', '#/statuses') : '') +
                                '</div></div>' +
                            '</div>' +
                        '</div>' +
                    '</div>';
            }

            root.innerHTML = html;

            function kpi(label, value, icon, tone, foot) {
                return '<div class="kpi">' +
                    '<div class="kpi__top"><span class="kpi__label">' + U.esc(label) + '</span>' +
                        '<span class="kpi__icon kpi__icon--' + tone + '">' + U.icon(icon) + '</span></div>' +
                    '<div class="kpi__value">' + value + '</div>' +
                    '<div class="kpi__foot">' + foot + '</div>' +
                '</div>';
            }

            function quick(icon, label, href) {
                return '<a class="quick-link" href="' + href + '">' + U.icon(icon) + '<span>' + U.esc(label) + '</span></a>';
            }

            function plural(n, one, few, many) {
                const mod10 = n % 10;
                const mod100 = n % 100;
                if (mod10 === 1 && mod100 !== 11) return one;
                if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
                return many;
            }

            void settings;
        }
    };
})();
