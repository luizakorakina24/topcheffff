/* =========================================================
   Клиенты: база, контакты, адреса, история заказов
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};
    App.pages = App.pages || {};

    const U = App.utils;
    const DB = App.db;

    const state = {
        search: ''
    };

    function openClientModal(client, onDone) {
        const isEdit = !!client;

        U.formModal({
            title: isEdit ? 'Редактировать клиента' : 'Новый клиент',
            subtitle: isEdit ? client.name : 'Добавьте клиента в базу',
            size: 'modal--lg',
            fields: [
                { name: 'name', label: 'Имя / организация', type: 'text', required: true, value: isEdit ? client.name : '', placeholder: 'Елена Соколова' },
                { name: 'phone', label: 'Телефон', type: 'tel', required: true, value: isEdit ? client.phone : '', placeholder: '+7 918 000-00-00' },
                { name: 'email', label: 'Email', type: 'email', value: isEdit ? client.email : '', placeholder: 'client@mail.ru' },
                {
                    name: 'addresses',
                    label: 'Адреса доставки',
                    type: 'textarea',
                    full: true,
                    rows: 4,
                    value: isEdit ? (client.addresses || []).join('\n') : '',
                    placeholder: 'Один адрес на строку',
                    hint: 'Каждый адрес — с новой строки. Первый адрес используется по умолчанию.'
                },
                { name: 'note', label: 'Заметка', type: 'textarea', rows: 2, full: true, value: isEdit ? client.note : '', placeholder: 'Особенности клиента, график обедов и т. п.' }
            ],
            submitText: isEdit ? 'Сохранить' : 'Добавить клиента',
            onSubmit: function (values) {
                if (!values.name) throw new Error('Укажите имя или организацию');
                if (!values.phone) throw new Error('Укажите телефон');
                const addresses = String(values.addresses || '').split('\n').map(function (line) {
                    return line.trim();
                }).filter(Boolean);

                const payload = {
                    name: values.name,
                    phone: values.phone,
                    email: values.email,
                    addresses: addresses,
                    note: values.note
                };

                if (isEdit) {
                    DB.update('clients', client.id, payload);
                    U.toast('Клиент обновлён', 'success');
                } else {
                    payload.id = U.uid('cli');
                    payload.createdAt = new Date().toISOString();
                    DB.insert('clients', payload);
                    U.toast('Клиент добавлен', 'success');
                }
                onDone();
            }
        });
    }

    function renderList(root, ctx) {
        const canEdit = App.auth.can('clients', 'edit');
        const search = state.search.trim().toLowerCase();

        const clients = DB.all('clients').filter(function (client) {
            if (!search) return true;
            const haystack = [client.name, client.phone, client.email, (client.addresses || []).join(' ')].join(' ').toLowerCase();
            return haystack.indexOf(search) !== -1;
        }).sort(U.by('name'));

        const totalOrders = DB.all('orders').length;

        let html = '';

        html +=
            '<div class="page-head">' +
                '<div><p class="page-head__eyebrow">База</p><h2>Клиенты</h2>' +
                    '<p class="page-head__sub">Всего клиентов: ' + DB.all('clients').length + ' · заказов: ' + totalOrders + '</p></div>' +
                '<div class="page-head__actions">' +
                    (canEdit ? '<button type="button" class="btn btn--primary" id="addClient">' + U.icon('plus') + ' Добавить клиента</button>' : '') +
                '</div>' +
            '</div>';

        html +=
            '<div class="card">' +
                '<div class="toolbar">' +
                    '<form class="toolbar__search" id="clientsSearchForm">' + U.icon('search') +
                        '<input class="input" type="search" id="clientsSearch" placeholder="Поиск по имени, телефону, email, адресу…" value="' + U.esc(state.search) + '">' +
                    '</form>' +
                    '<button type="submit" form="clientsSearchForm" class="btn btn--dark btn--sm">Найти</button>' +
                    '<span class="toolbar__spacer"></span>' +
                    '<span class="table-foot__info">Найдено: <strong>' + clients.length + '</strong></span>' +
                '</div>' +
                '<div class="table-wrap">' +
                    '<table class="table">' +
                        '<thead><tr><th>Клиент</th><th>Телефон</th><th>Адреса</th><th class="cell-right">Заказов</th>' +
                            '<th class="cell-right">Сумма</th><th>Последний заказ</th><th></th></tr></thead>' +
                        '<tbody>' +
                            (clients.length ? clients.map(function (client) {
                                const stats = DB.clientStats(client.id);
                                const address = (client.addresses || [])[0];
                                return '<tr>' +
                                    '<td><div style="display:flex;align-items:center;gap:10px">' +
                                        U.avatar(client.name, 'avatar--sm') +
                                        '<div><a class="cell-title" href="#/clients/' + U.esc(client.id) + '">' + U.esc(client.name) + '</a>' +
                                        '<span class="cell-sub">' + U.esc(client.email || '—') + '</span></div></div></td>' +
                                    '<td class="cell-nowrap">' + U.esc(client.phone) + '</td>' +
                                    '<td><div class="order-address" title="' + U.esc((client.addresses || []).join('; ')) + '">' +
                                        U.esc(address || '—') + ((client.addresses || []).length > 1 ? ' <span class="text-muted">+' + ((client.addresses || []).length - 1) + '</span>' : '') +
                                    '</div></td>' +
                                    '<td class="cell-right cell-strong">' + stats.orders + '</td>' +
                                    '<td class="cell-right cell-strong">' + U.money(stats.total) + '</td>' +
                                    '<td class="cell-nowrap">' + (stats.lastOrderAt ? U.fmtDate(stats.lastOrderAt) : '—') + '</td>' +
                                    '<td><div class="row-actions">' +
                                        '<a class="icon-btn" href="#/clients/' + U.esc(client.id) + '" title="Открыть">' + U.icon('eye') + '</a>' +
                                        (canEdit ? '<button type="button" class="icon-btn" data-edit-client="' + U.esc(client.id) +
                                            '" title="Редактировать">' + U.icon('edit') + '</button>' +
                                            '<button type="button" class="icon-btn icon-btn--danger" data-delete-client="' + U.esc(client.id) +
                                            '" title="Удалить">' + U.icon('trash') + '</button>' : '') +
                                    '</div></td>' +
                                '</tr>';
                            }).join('') : '<tr><td colspan="7">' + U.emptyState({
                                icon: 'users',
                                title: 'Клиенты не найдены',
                                text: 'Измените поисковый запрос или добавьте клиента.',
                                action: canEdit ? '<button type="button" class="btn btn--primary btn--sm" id="emptyAddClient">Добавить клиента</button>' : ''
                            }) + '</td></tr>') +
                        '</tbody>' +
                    '</table>' +
                '</div>' +
                '<div class="table-foot"><span class="table-foot__info">Показано <strong>' + clients.length + '</strong> клиентов</span></div>' +
            '</div>';

        root.innerHTML = html;

        root.querySelector('#clientsSearchForm').addEventListener('submit', function (event) {
            event.preventDefault();
            state.search = root.querySelector('#clientsSearch').value;
            App.pages.clients.render(root, ctx);
        });

        const add = function () {
            openClientModal(null, function () { App.pages.clients.render(root, ctx); });
        };
        const addBtn = root.querySelector('#addClient');
        if (addBtn) addBtn.addEventListener('click', add);
        const emptyAdd = root.querySelector('#emptyAddClient');
        if (emptyAdd) emptyAdd.addEventListener('click', add);

        root.querySelectorAll('[data-edit-client]').forEach(function (button) {
            button.addEventListener('click', function () {
                const client = DB.find('clients', button.getAttribute('data-edit-client'));
                if (client) openClientModal(client, function () { App.pages.clients.render(root, ctx); });
            });
        });

        root.querySelectorAll('[data-delete-client]').forEach(function (button) {
            button.addEventListener('click', async function () {
                const client = DB.find('clients', button.getAttribute('data-delete-client'));
                if (!client) return;
                const stats = DB.clientStats(client.id);
                if (stats.orders) {
                    U.toast('Нельзя удалить клиента: у него ' + stats.orders + ' заказов', 'error');
                    return;
                }
                const ok = await U.confirm({
                    title: 'Удалить клиента',
                    message: 'Удалить «' + client.name + '» из базы клиентов?',
                    confirmText: 'Удалить',
                    danger: true
                });
                if (!ok) return;
                DB.remove('clients', client.id);
                U.toast('Клиент удалён', 'success');
                App.pages.clients.render(root, ctx);
            });
        });
    }

    function renderDetail(root, ctx) {
        const client = DB.getClient(ctx.params.id);

        if (!client) {
            root.innerHTML = '<div class="forbidden"><div class="forbidden__code">404</div>' +
                '<h2>Клиент не найден</h2><p>Возможно, запись была удалена.</p>' +
                '<a class="btn btn--primary" href="#/clients">К списку клиентов</a></div>';
            return;
        }

        const canEdit = App.auth.can('clients', 'edit');
        const stats = DB.clientStats(client.id);
        const orders = DB.clientOrders(client.id);
        const avgCheck = stats.delivered ? Math.round(stats.total / stats.delivered) : 0;

        let html = '';

        html += '<a class="back-link" href="#/clients">' + U.icon('arrow-left') + ' Назад к клиентам</a>';

        html +=
            '<div class="card profile-head mb-16">' +
                U.avatar(client.name, 'avatar--xl avatar--teal') +
                '<div class="profile-head__info">' +
                    '<h2>' + U.esc(client.name) + '</h2>' +
                    '<p>Клиент с ' + U.fmtDate(client.createdAt) + ' · ' + stats.orders + ' заказов на ' + U.money(stats.total) + '</p>' +
                '</div>' +
                '<div class="page-head__actions">' +
                    '<a class="btn btn--ghost" href="tel:' + U.esc(client.phone) + '">' + U.icon('phone') + ' Позвонить</a>' +
                    (canEdit ? '<button type="button" class="btn btn--primary" id="editClient">' + U.icon('edit') + ' Редактировать</button>' : '') +
                '</div>' +
            '</div>';

        html += '<div class="grid grid--sidebar"><div class="stack">';

        html +=
            '<div class="card">' +
                '<div class="card__head"><div><h3>История заказов</h3><p>' + orders.length + ' записей</p></div></div>' +
                '<div class="table-wrap">' +
                    (orders.length ? '<table class="table">' +
                        '<thead><tr><th>Заказ</th><th>Дата</th><th>Статус</th><th>Курьер</th><th class="cell-right">Сумма</th></tr></thead>' +
                        '<tbody>' + orders.map(function (order) {
                            const status = DB.getStatus(order.statusId);
                            const courier = DB.getCourier(order.courierId);
                            return '<tr>' +
                                '<td><a class="cell-title" href="#/orders/' + U.esc(order.id) + '">' + U.esc(order.number) + '</a>' +
                                    '<span class="cell-sub">' + U.esc((order.items || []).length + ' поз.') + '</span></td>' +
                                '<td class="cell-nowrap">' + U.fmtDate(order.createdAt) + '</td>' +
                                '<td>' + U.statusBadge(status) + '</td>' +
                                '<td>' + (courier ? U.esc(courier.name) : '<span class="cell-muted">—</span>') + '</td>' +
                                '<td class="cell-right cell-strong">' + U.money(DB.orderTotal(order)) + '</td>' +
                            '</tr>';
                        }).join('') + '</tbody></table>'
                        : U.emptyState({ icon: 'orders', title: 'Заказов пока нет', text: 'История заказов клиента появится здесь.' })) +
                '</div>' +
            '</div>';

        html += '</div><aside class="stack">';

        html +=
            '<div class="card">' +
                '<div class="card__head"><div><h3>Контакты</h3></div></div>' +
                '<div class="card__body"><div class="info-list">' +
                    '<div class="info-list__row"><span class="info-list__label">Телефон</span><span class="info-list__value"><a href="tel:' + U.esc(client.phone) + '">' + U.esc(client.phone) + '</a></span></div>' +
                    '<div class="info-list__row"><span class="info-list__label">Email</span><span class="info-list__value">' + U.esc(client.email || '—') + '</span></div>' +
                    '<div class="info-list__row"><span class="info-list__label">В базе с</span><span class="info-list__value">' + U.fmtDate(client.createdAt) + '</span></div>' +
                '</div></div>' +
            '</div>';

        html +=
            '<div class="card">' +
                '<div class="card__head"><div><h3>Адреса доставки</h3><p>' + (client.addresses || []).length + '</p></div></div>' +
                '<div class="card__body">' +
                    ((client.addresses || []).length ?
                        '<div class="stack" style="gap:8px">' + client.addresses.map(function (address, index) {
                            return '<div class="info-list__row" style="padding:8px 0"><span class="info-list__label">' +
                                (index === 0 ? 'Основной' : 'Доп. ' + index) + '</span>' +
                                '<span class="info-list__value">' + U.esc(address) + '</span></div>';
                        }).join('') + '</div>'
                        : '<p class="text-muted text-sm">Адреса не указаны.</p>') +
                    (client.note ? '<div class="divider"></div><p class="text-sm text-muted">' + U.esc(client.note) + '</p>' : '') +
                '</div>' +
            '</div>';

        html +=
            '<div class="card">' +
                '<div class="card__head"><div><h3>Статистика</h3></div></div>' +
                '<div class="card__body">' +
                    '<div class="stat-line"><span>Всего заказов</span><b>' + stats.orders + '</b></div>' +
                    '<div class="stat-line"><span>Доставлено</span><b>' + stats.delivered + '</b></div>' +
                    '<div class="stat-line"><span>Отменено</span><b>' + stats.cancelled + '</b></div>' +
                    '<div class="stat-line"><span>Сумма доставленного</span><b>' + U.money(stats.total) + '</b></div>' +
                    '<div class="stat-line"><span>Средний чек</span><b>' + U.money(avgCheck) + '</b></div>' +
                    '<div class="stat-line"><span>Последний заказ</span><b>' + (stats.lastOrderAt ? U.fmtDate(stats.lastOrderAt) : '—') + '</b></div>' +
                '</div>' +
            '</div>';

        html += '</aside></div>';

        root.innerHTML = html;

        const editBtn = root.querySelector('#editClient');
        if (editBtn) {
            editBtn.addEventListener('click', function () {
                openClientModal(client, function () { App.pages.clients.render(root, ctx); });
            });
        }
    }

    App.pages.clients = {
        title: 'Клиенты',
        render: function (root, ctx) {
            if (ctx && ctx.params && ctx.params.id) {
                document.title = 'Клиент — TopChef';
                renderDetail(root, ctx);
            } else {
                document.title = 'Клиенты — TopChef';
                renderList(root, ctx);
            }
        }
    };
})();
