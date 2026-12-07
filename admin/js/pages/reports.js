/* =========================================================
   Отчёты: сводки, выручка, блюда, курьеры, экспорт CSV/Excel
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};
    App.pages = App.pages || {};

    const U = App.utils;
    const DB = App.db;

    const state = {
        preset: '30',
        from: '',
        to: '',
        metric: 'orders'
    };

    function addDays(date, days) {
        const d = new Date(date);
        d.setDate(d.getDate() + days);
        return d;
    }

    function resolvePeriod() {
        const today = new Date();
        let from;
        let to = today;

        if (state.preset === 'today') {
            from = today;
        } else if (state.preset === '7') {
            from = addDays(today, -6);
        } else if (state.preset === '30') {
            from = addDays(today, -29);
        } else if (state.preset === 'month') {
            from = new Date(today.getFullYear(), today.getMonth(), 1);
        } else {
            from = state.from ? new Date(state.from) : addDays(today, -29);
            to = state.to ? new Date(state.to) : today;
        }

        if (from > to) {
            const temp = from;
            from = to;
            to = temp;
        }

        return { from: from, to: to };
    }

    function periodDays(range) {
        const from = U.startOfDay(range.from);
        const to = U.startOfDay(range.to);
        return Math.max(1, Math.round((to - from) / 86400000) + 1);
    }

    function statusCode(order) {
        const status = DB.getStatus(order.statusId);
        return status ? status.code : '';
    }

    function buildReport() {
        const range = resolvePeriod();
        const all = DB.all('orders');
        const orders = all.filter(function (order) {
            return U.inRange(order.createdAt, U.dateInput(range.from), U.dateInput(range.to));
        }).sort(function (a, b) { return new Date(a.createdAt) - new Date(b.createdAt); });

        const delivered = orders.filter(function (order) { return statusCode(order) === 'delivered'; });
        const cancelled = orders.filter(function (order) { return statusCode(order) === 'cancelled'; });
        const revenue = delivered.reduce(function (sum, order) { return sum + DB.orderTotal(order); }, 0);
        const avgCheck = delivered.length ? Math.round(revenue / delivered.length) : 0;

        const days = periodDays(range);
        const prevTo = U.endOfDay(addDays(U.startOfDay(range.from), -1));
        const prevFrom = U.startOfDay(addDays(prevTo, -(days - 1)));
        const prevOrders = all.filter(function (order) { return U.inRange(order.createdAt, prevFrom, prevTo); });
        const prevDelivered = prevOrders.filter(function (order) { return statusCode(order) === 'delivered'; });
        const prevRevenue = prevDelivered.reduce(function (sum, order) { return sum + DB.orderTotal(order); }, 0);

        const statusCounts = {};
        DB.statuses().forEach(function (status) { statusCounts[status.id] = 0; });
        orders.forEach(function (order) {
            if (statusCounts[order.statusId] !== undefined) statusCounts[order.statusId]++;
            else statusCounts[order.statusId] = 1;
        });

        const dishMap = {};
        delivered.forEach(function (order) {
            (order.items || []).forEach(function (item) {
                const key = item.dishId || item.name;
                if (!dishMap[key]) {
                    dishMap[key] = { name: item.name, qty: 0, revenue: 0 };
                }
                dishMap[key].qty += Number(item.qty) || 0;
                dishMap[key].revenue += (Number(item.price) || 0) * (Number(item.qty) || 0);
            });
        });
        const topDishes = Object.keys(dishMap).map(function (key) {
            return dishMap[key];
        }).sort(function (a, b) { return b.qty - a.qty; }).slice(0, 10);

        const courierMap = {};
        delivered.forEach(function (order) {
            const key = order.courierId || 'none';
            if (!courierMap[key]) {
                const courier = DB.getCourier(order.courierId);
                courierMap[key] = {
                    name: courier ? courier.name : 'Без курьера',
                    delivered: 0,
                    revenue: 0,
                    totalMinutes: 0,
                    measured: 0
                };
            }
            courierMap[key].delivered++;
            courierMap[key].revenue += DB.orderTotal(order);
            if (order.deliveredAt) {
                courierMap[key].totalMinutes += U.minutesBetween(order.createdAt, order.deliveredAt);
                courierMap[key].measured++;
            }
        });
        const couriers = Object.keys(courierMap).map(function (key) {
            const item = courierMap[key];
            return {
                name: item.name,
                delivered: item.delivered,
                revenue: item.revenue,
                avgMinutes: item.measured ? Math.round(item.totalMinutes / item.measured) : 0
            };
        }).sort(function (a, b) { return b.delivered - a.delivered; });

        const buckets = [];
        if (days <= 31) {
            for (let i = 0; i < days; i++) {
                const date = addDays(U.startOfDay(range.from), i);
                const key = U.dateInput(date);
                const dayOrders = orders.filter(function (order) { return U.dateInput(order.createdAt) === key; });
                const dayRevenue = dayOrders.filter(function (order) { return statusCode(order) === 'delivered'; })
                    .reduce(function (sum, order) { return sum + DB.orderTotal(order); }, 0);
                buckets.push({
                    label: date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }),
                    title: date.toLocaleDateString('ru-RU', { day: '2-digit', month: 'long' }),
                    orders: dayOrders.length,
                    revenue: dayRevenue,
                    date: date
                });
            }
        } else {
            const weeks = Math.ceil(days / 7);
            for (let i = 0; i < weeks; i++) {
                const start = addDays(U.startOfDay(range.from), i * 7);
                const end = U.endOfDay(addDays(start, 6));
                const weekOrders = orders.filter(function (order) {
                    const d = U.asDate(order.createdAt);
                    return d && d >= start && d <= end;
                });
                const weekRevenue = weekOrders.filter(function (order) { return statusCode(order) === 'delivered'; })
                    .reduce(function (sum, order) { return sum + DB.orderTotal(order); }, 0);
                buckets.push({
                    label: start.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }),
                    title: 'Неделя с ' + start.toLocaleDateString('ru-RU', { day: '2-digit', month: 'long' }),
                    orders: weekOrders.length,
                    revenue: weekRevenue,
                    date: start
                });
            }
        }

        return {
            range: range,
            days: days,
            orders: orders,
            delivered: delivered,
            cancelled: cancelled,
            revenue: revenue,
            avgCheck: avgCheck,
            prevOrders: prevOrders,
            prevRevenue: prevRevenue,
            statusCounts: statusCounts,
            topDishes: topDishes,
            couriers: couriers,
            buckets: buckets
        };
    }

    function trend(current, previous) {
        if (!previous) {
            return current ? '<span class="trend trend--up">▲ 100%</span>' : '<span class="text-muted">—</span>';
        }
        const delta = Math.round(((current - previous) / previous) * 100);
        if (delta === 0) return '<span class="text-muted">0%</span>';
        return '<span class="trend ' + (delta > 0 ? 'trend--up' : 'trend--down') + '">' +
            (delta > 0 ? '▲' : '▼') + ' ' + Math.abs(delta) + '%</span>';
    }

    function summarySections(report) {
        const rangeLabel = U.fmtDate(report.range.from) + ' — ' + U.fmtDate(report.range.to);
        const summaryRows = [
            ['Период', rangeLabel],
            ['Дней в периоде', report.days],
            ['Всего заказов', report.orders.length],
            ['Доставлено', report.delivered.length],
            ['Отменено', report.cancelled.length],
            ['Выручка (доставленные)', report.revenue],
            ['Средний чек', report.avgCheck]
        ];

        const dayRows = report.buckets.map(function (bucket) {
            return [bucket.label, bucket.orders, bucket.revenue];
        });

        const dishRows = report.topDishes.map(function (dish, index) {
            return [index + 1, dish.name, dish.qty, dish.revenue];
        });

        const courierRows = report.couriers.map(function (courier) {
            return [courier.name, courier.delivered, courier.revenue, courier.avgMinutes ? U.fmtDuration(courier.avgMinutes) : '—'];
        });

        const statusRows = DB.statuses().map(function (status) {
            const count = report.statusCounts[status.id] || 0;
            return [status.name, count, U.percent(count, report.orders.length) + '%'];
        });

        return [
            { title: 'Сводка', headers: ['Показатель', 'Значение'], rows: summaryRows },
            { title: 'Заказы по ' + (report.days <= 31 ? 'дням' : 'неделям'), headers: ['Период', 'Заказов', 'Выручка'], rows: dayRows },
            { title: 'Популярные блюда', headers: ['№', 'Блюдо', 'Количество', 'Выручка'], rows: dishRows },
            { title: 'Работа курьеров', headers: ['Курьер', 'Доставлено', 'Выручка', 'Среднее время'], rows: courierRows },
            { title: 'Статусы заказов', headers: ['Статус', 'Заказов', 'Доля'], rows: statusRows }
        ];
    }

    App.pages.reports = {
        title: 'Отчёты',
        render: function (root, ctx) {
            const report = buildReport();
            const range = report.range;
            const days = report.days;
            const exportBase = 'report_' + U.dateInput(range.from) + '_' + U.dateInput(range.to);

            const maxValue = report.buckets.reduce(function (max, bucket) {
                const value = state.metric === 'revenue' ? bucket.revenue : bucket.orders;
                return Math.max(max, value);
            }, 0);

            const step = Math.max(1, Math.ceil(report.buckets.length / 12));

            let html = '';

            html +=
                '<div class="page-head">' +
                    '<div><p class="page-head__eyebrow">Аналитика</p><h2>Отчёты</h2>' +
                        '<p class="page-head__sub">Период: ' + U.fmtDate(range.from) + ' — ' + U.fmtDate(range.to) +
                        ' · ' + days + ' дн.</p></div>' +
                    '<div class="page-head__actions">' +
                        '<button type="button" class="btn btn--ghost" id="printReport">' + U.icon('download') + ' Печать</button>' +
                        '<button type="button" class="btn btn--ghost" id="exportCsv">' + U.icon('download') + ' CSV</button>' +
                        '<button type="button" class="btn btn--primary" id="exportExcel">' + U.icon('download') + ' Excel</button>' +
                    '</div>' +
                '</div>';

            html +=
                '<div class="card">' +
                    '<div class="report-toolbar">' +
                        '<div class="period-form">' +
                            '<div class="field"><label for="reportPreset">Период</label>' +
                                '<select class="select" id="reportPreset">' +
                                    '<option value="today"' + (state.preset === 'today' ? ' selected' : '') + '>Сегодня</option>' +
                                    '<option value="7"' + (state.preset === '7' ? ' selected' : '') + '>7 дней</option>' +
                                    '<option value="30"' + (state.preset === '30' ? ' selected' : '') + '>30 дней</option>' +
                                    '<option value="month"' + (state.preset === 'month' ? ' selected' : '') + '>Текущий месяц</option>' +
                                    '<option value="custom"' + (state.preset === 'custom' ? ' selected' : '') + '>Произвольный</option>' +
                                '</select></div>' +
                            '<div class="field"><label for="reportFrom">С</label>' +
                                '<input class="input" type="date" id="reportFrom" value="' + U.dateInput(range.from) + '"></div>' +
                            '<div class="field"><label for="reportTo">По</label>' +
                                '<input class="input" type="date" id="reportTo" value="' + U.dateInput(range.to) + '"></div>' +
                        '</div>' +
                        '<div class="report-exports">' +
                            '<span class="text-sm text-muted">Выручка считается по доставленным заказам</span>' +
                        '</div>' +
                    '</div>' +
                    '<div class="card__body">' +
                        '<div class="kpi-grid">' +
                            '<div class="kpi"><div class="kpi__top"><span class="kpi__label">Заказы</span>' +
                                '<span class="kpi__icon kpi__icon--yellow">' + U.icon('orders') + '</span></div>' +
                                '<div class="kpi__value">' + U.number(report.orders.length) + '</div>' +
                                '<div class="kpi__foot">' + trend(report.orders.length, report.prevOrders.length) + ' к пред. периоду</div></div>' +
                            '<div class="kpi"><div class="kpi__top"><span class="kpi__label">Выручка</span>' +
                                '<span class="kpi__icon kpi__icon--green">' + U.icon('money') + '</span></div>' +
                                '<div class="kpi__value">' + U.money(report.revenue) + '</div>' +
                                '<div class="kpi__foot">' + trend(report.revenue, report.prevRevenue) + ' к пред. периоду</div></div>' +
                            '<div class="kpi"><div class="kpi__top"><span class="kpi__label">Средний чек</span>' +
                                '<span class="kpi__icon kpi__icon--teal">' + U.icon('chart') + '</span></div>' +
                                '<div class="kpi__value">' + U.money(report.avgCheck) + '</div>' +
                                '<div class="kpi__foot">по ' + report.delivered.length + ' доставленным</div></div>' +
                            '<div class="kpi"><div class="kpi__top"><span class="kpi__label">Доставлено / отменено</span>' +
                                '<span class="kpi__icon kpi__icon--blue">' + U.icon('truck') + '</span></div>' +
                                '<div class="kpi__value">' + report.delivered.length + '<small>/ ' + report.cancelled.length + '</small></div>' +
                                '<div class="kpi__foot">доля доставок: ' + U.percent(report.delivered.length, report.orders.length) + '%</div></div>' +
                        '</div>' +
                    '</div>' +
                '</div>';

            /* График */
            html +=
                '<div class="card mt-20">' +
                    '<div class="chart-head">' +
                        '<div><h3>' + (state.metric === 'revenue' ? 'Выручка' : 'Заказы') + ' по ' +
                            (days <= 31 ? 'дням' : 'неделям') + '</h3>' +
                            '<p class="text-sm text-muted">Наведите на столбец, чтобы увидеть точное значение</p></div>' +
                        '<div class="segmented">' +
                            '<button type="button" data-metric="orders" class="' + (state.metric === 'orders' ? 'is-active' : '') + '">Заказы</button>' +
                            '<button type="button" data-metric="revenue" class="' + (state.metric === 'revenue' ? 'is-active' : '') + '">Выручка</button>' +
                        '</div>' +
                    '</div>' +
                    '<div class="chart">' +
                        report.buckets.map(function (bucket, index) {
                            const value = state.metric === 'revenue' ? bucket.revenue : bucket.orders;
                            const height = maxValue ? Math.max(3, Math.round((value / maxValue) * 170)) : 3;
                            const showLabel = index % step === 0 || index === report.buckets.length - 1;
                            return '<div class="chart__col" title="' + U.esc(bucket.title + ': ' + value + (state.metric === 'revenue' ? ' ₽' : ' заказов')) + '">' +
                                '<div class="chart__bar' + (state.metric === 'revenue' ? ' chart__bar--teal' : '') + '" style="height:' + height + 'px"></div>' +
                                (showLabel ? '<span class="chart__label">' + U.esc(bucket.label) + '</span>' : '<span class="chart__label">&nbsp;</span>') +
                            '</div>';
                        }).join('') +
                    '</div>' +
                    '<div class="chart-axis"><span>' + U.fmtDate(range.from) + '</span><span>' + U.fmtDate(range.to) + '</span></div>' +
                '</div>';

            /* Популярные блюда + курьеры */
            html += '<div class="report-grid">';

            html +=
                '<div class="card">' +
                    '<div class="card__head"><div><h3>Популярные блюда</h3><p>По доставленным заказам за период</p></div></div>' +
                    '<div class="table-wrap">' +
                        (report.topDishes.length ? '<table class="table">' +
                            '<thead><tr><th>#</th><th>Блюдо</th><th class="cell-right">Кол-во</th><th class="cell-right">Выручка</th></tr></thead>' +
                            '<tbody>' + report.topDishes.map(function (dish, index) {
                                return '<tr>' +
                                    '<td><span class="rank' + (index < 3 ? ' rank--top' : '') + '">' + (index + 1) + '</span></td>' +
                                    '<td class="cell-strong">' + U.esc(dish.name) + '</td>' +
                                    '<td class="cell-right">' + dish.qty + '</td>' +
                                    '<td class="cell-right cell-strong">' + U.money(dish.revenue) + '</td>' +
                                '</tr>';
                            }).join('') + '</tbody>' +
                        '</table>' : U.emptyState({ icon: 'menu', title: 'Нет данных', text: 'За выбранный период доставленных заказов нет.' })) +
                    '</div>' +
                '</div>';

            html +=
                '<div class="card">' +
                    '<div class="card__head"><div><h3>Работа курьеров</h3><p>Доставленные заказы за период</p></div></div>' +
                    '<div class="table-wrap">' +
                        (report.couriers.length ? '<table class="table">' +
                            '<thead><tr><th>Курьер</th><th class="cell-right">Доставлено</th><th class="cell-right">Выручка</th><th class="cell-right">Ср. время</th></tr></thead>' +
                            '<tbody>' + report.couriers.map(function (courier) {
                                return '<tr>' +
                                    '<td class="cell-strong">' + U.esc(courier.name) + '</td>' +
                                    '<td class="cell-right">' + courier.delivered + '</td>' +
                                    '<td class="cell-right cell-strong">' + U.money(courier.revenue) + '</td>' +
                                    '<td class="cell-right">' + (courier.avgMinutes ? U.fmtDuration(courier.avgMinutes) : '—') + '</td>' +
                                '</tr>';
                            }).join('') + '</tbody>' +
                        '</table>' : U.emptyState({ icon: 'bike', title: 'Нет данных', text: 'За выбранный период доставленных заказов нет.' })) +
                    '</div>' +
                '</div>';

            html += '</div>';

            /* Статусы */
            html +=
                '<div class="card mt-20">' +
                    '<div class="card__head"><div><h3>Распределение по статусам</h3><p>' + report.orders.length + ' заказов за период</p></div></div>' +
                    '<div class="card__body">' +
                        (report.orders.length ? '<div class="status-bars">' + DB.statuses().map(function (status) {
                            const count = report.statusCounts[status.id] || 0;
                            return '<div class="status-bar">' +
                                '<div class="status-bar__top"><span><i class="status-bar__dot" style="background:' + U.esc(status.color) + '"></i>' +
                                    U.esc(status.name) + '</span><b>' + count + ' · ' + U.percent(count, report.orders.length) + '%</b></div>' +
                                '<div class="status-bar__track"><div class="status-bar__fill" style="width:' +
                                    U.percent(count, report.orders.length) + '%;background:' + U.esc(status.color) + '"></div></div>' +
                            '</div>';
                        }).join('') + '</div>' : U.emptyState({ icon: 'chart', title: 'Нет заказов', text: 'За выбранный период заказов нет.' })) +
                    '</div>' +
                '</div>';

            root.innerHTML = html;

            const rerender = function () { App.pages.reports.render(root, ctx); };

            root.querySelector('#reportPreset').addEventListener('change', function (event) {
                state.preset = event.target.value;
                if (state.preset !== 'custom') {
                    state.from = '';
                    state.to = '';
                }
                rerender();
            });

            root.querySelector('#reportFrom').addEventListener('change', function (event) {
                state.from = event.target.value;
                state.preset = 'custom';
                rerender();
            });

            root.querySelector('#reportTo').addEventListener('change', function (event) {
                state.to = event.target.value;
                state.preset = 'custom';
                rerender();
            });

            root.querySelectorAll('[data-metric]').forEach(function (button) {
                button.addEventListener('click', function () {
                    state.metric = button.getAttribute('data-metric');
                    rerender();
                });
            });

            const exportCsv = function () {
                U.csvSections(exportBase + '.csv', summarySections(report));
                U.toast('Отчёт экспортирован в CSV', 'success');
            };

            const exportExcel = function () {
                U.excel(exportBase + '.xls', summarySections(report));
                U.toast('Отчёт экспортирован в Excel', 'success');
            };

            root.querySelector('#exportCsv').addEventListener('click', exportCsv);
            root.querySelector('#exportExcel').addEventListener('click', exportExcel);
            root.querySelector('#printReport').addEventListener('click', function () { window.print(); });
        }
    };
})();
