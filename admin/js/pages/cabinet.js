/* =========================================================
   Личный кабинет клиента: профиль, заказы, история,
   избранное и адрес доставки
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};
    App.pages = App.pages || {};

    const U = App.utils;
    const DB = App.db;
    const auth = App.auth;

    const TABS = [
        { key: 'overview', label: 'Обзор', icon: 'grid', path: '/cabinet' },
        { key: 'profile', label: 'Профиль', icon: 'user', path: '/profile' },
        { key: 'orders', label: 'Заказы', icon: 'orders', path: '/cabinet/orders' },
        { key: 'history', label: 'История', icon: 'clock', path: '/cabinet/history' },
        { key: 'favorites', label: 'Избранное', icon: 'heart', path: '/cabinet/favorites' },
        { key: 'address', label: 'Адрес доставки', icon: 'pin', path: '/cabinet/address' }
    ];

    const INTERNAL_TABS = ['overview', 'orders', 'new-order', 'history', 'favorites', 'address'];

    const cart = {
        owner: null,
        items: {},
        address: '',
        payment: 'card',
        comment: ''
    };

    const catalogState = {
        search: '',
        category: ''
    };

    function tabsHtml(active) {
        return '<nav class="cabinet-tabs" aria-label="Разделы личного кабинета">' +
            TABS.map(function (tab) {
                return '<a class="cabinet-tabs__link' + (tab.key === active ? ' is-active' : '') + '" href="#' + tab.path + '">' +
                    U.icon(tab.icon) + '<span>' + U.esc(tab.label) + '</span></a>';
            }).join('') +
        '</nav>';
    }

    function greeting() {
        const hour = new Date().getHours();
        if (hour < 6) return 'Доброй ночи';
        if (hour < 12) return 'Доброе утро';
        if (hour < 18) return 'Добрый день';
        return 'Добрый вечер';
    }

    function plural(n, one, few, many) {
        const mod10 = n % 10;
        const mod100 = n % 100;
        if (mod10 === 1 && mod100 !== 11) return one;
        if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
        return many;
    }

    function pageHead(eyebrow, title, subtitle, actions) {
        return '<div class="page-head">' +
            '<div><p class="page-head__eyebrow">' + U.esc(eyebrow) + '</p>' +
                '<h2>' + U.esc(title) + '</h2>' +
                '<p class="page-head__sub">' + U.esc(subtitle) + '</p></div>' +
            '<div class="page-head__actions">' + (actions || '') + '</div>' +
        '</div>';
    }

    function kpi(label, value, icon, tone, foot) {
        return '<div class="kpi">' +
            '<div class="kpi__top"><span class="kpi__label">' + U.esc(label) + '</span>' +
                '<span class="kpi__icon kpi__icon--' + tone + '">' + U.icon(icon) + '</span></div>' +
            '<div class="kpi__value">' + value + '</div>' +
            '<div class="kpi__foot">' + U.esc(foot || '') + '</div>' +
        '</div>';
    }

    function paymentMeta(order) {
        const paid = order.paymentStatus === 'paid';
        const labels = { card: 'Картой', online: 'Онлайн', cash: 'Наличными' };
        const method = labels[order.payment] || 'Оплата';
        if (paid) return { label: 'Оплачен', color: '#2E7D32', method: method };
        return { label: 'Ожидает оплаты', color: '#B7791F', method: method };
    }

    function paymentBadge(order) {
        const meta = paymentMeta(order);
        return U.badge(meta.label, meta.color);
    }

    function canPay(order) {
        const status = DB.getStatus(order.statusId);
        return order.paymentStatus !== 'paid' && !(status && status.code === 'cancelled');
    }

    function clientContext() {
        const user = auth.currentUser();
        if (!user || user.role !== 'customer') return null;
        const client = DB.ensureCustomerClient(user);
        if (!client) return null;
        return { user: user, client: client };
    }

    function ensureCart(clientId) {
        if (cart.owner === clientId) return;
        cart.owner = clientId;
        cart.items = {};
        cart.address = '';
        cart.payment = 'card';
        cart.comment = '';
    }

    function cartLines() {
        return Object.keys(cart.items).map(function (dishId) {
            const dish = DB.find('dishes', dishId);
            const qty = Number(cart.items[dishId]) || 0;
            if (!dish || !qty) return null;
            return { dish: dish, qty: qty };
        }).filter(Boolean);
    }

    function cartTotals() {
        const settings = DB.getSettings();
        const lines = cartLines();
        const subtotal = lines.reduce(function (sum, line) {
            return sum + (Number(line.dish.price) || 0) * line.qty;
        }, 0);
        const deliveryFee = subtotal >= 1200 ? 0 : (Number(settings.deliveryFee) || 0);
        return {
            lines: lines,
            subtotal: subtotal,
            deliveryFee: deliveryFee,
            total: subtotal + deliveryFee,
            minOrder: Number(settings.minOrder) || 0
        };
    }

    function addToCart(dishId, delta) {
        const current = Number(cart.items[dishId]) || 0;
        const next = Math.max(0, current + (Number(delta) || 0));
        if (next) cart.items[dishId] = next;
        else delete cart.items[dishId];
    }

    function itemsHtml(order) {
        const items = order.items || [];
        if (!items.length) return '<p class="text-muted text-sm">Состав заказа не указан.</p>';
        return '<ul class="cust-items">' + items.map(function (item) {
            return '<li class="cust-item">' +
                '<span class="cust-item__name">' + U.esc(item.name) + '</span>' +
                '<span class="cust-item__qty">× ' + (Number(item.qty) || 0) + '</span>' +
                '<span class="cust-item__price">' + U.money((Number(item.price) || 0) * (Number(item.qty) || 0)) + '</span>' +
            '</li>';
        }).join('') + '</ul>';
    }

    function summaryHtml(order) {
        const subtotal = DB.orderSubtotal(order);
        return '<div class="order-summary">' +
            '<div class="stat-line"><span>Блюда</span><b>' + U.money(subtotal) + '</b></div>' +
            '<div class="stat-line"><span>Доставка</span><b>' + (order.deliveryFee ? U.money(order.deliveryFee) : 'Бесплатно') + '</b></div>' +
            '<div class="stat-line"><span>Итого</span><b>' + U.money(DB.orderTotal(order)) + '</b></div>' +
            '<div class="stat-line"><span>Оплата</span><b>' + U.esc(paymentMeta(order).method) + '</b></div>' +
        '</div>';
    }

    function timelineHtml(order) {
        const history = (order.history || []).slice().sort(function (a, b) {
            return new Date(a.at) - new Date(b.at);
        });
        if (!history.length) return '';
        return '<ol class="order-timeline">' + history.map(function (item, index) {
            const status = DB.getStatus(item.statusId);
            const color = status ? status.color : '#6B7280';
            const current = index === history.length - 1;
            return '<li class="order-timeline__item' + (current ? ' is-current' : '') + '">' +
                '<span class="order-timeline__dot" style="background:' + U.esc(color) + '"></span>' +
                '<div class="order-timeline__body">' +
                    '<div class="order-timeline__title">' + U.esc(status ? status.name : 'Статус') +
                        '<span class="order-timeline__time">' + U.esc(U.fmtDateTime(item.at)) + '</span></div>' +
                    (item.note ? '<div class="order-timeline__note">' + U.esc(item.note) + '</div>' : '') +
                '</div>' +
            '</li>';
        }).join('') + '</ol>';
    }

    function orderCard(order, options) {
        const opts = options || {};
        const status = DB.getStatus(order.statusId);
        const active = !DB.isFinalOrder(order);
        return '<article class="customer-order card' + (active ? ' is-active' : '') + '">' +
            '<div class="customer-order__head">' +
                '<div>' +
                    '<div class="customer-order__num">Заказ ' + U.esc(order.number) + '</div>' +
                    '<div class="customer-order__meta">' + U.esc(U.fmtDateTime(order.createdAt)) +
                        (order.address ? ' · ' + U.esc(order.address) : '') + '</div>' +
                '</div>' +
                '<div class="customer-order__badges">' + U.statusBadge(status) + paymentBadge(order) + '</div>' +
            '</div>' +
            '<div class="customer-order__body">' +
                '<div class="customer-order__items">' + itemsHtml(order) + '</div>' +
                '<div class="customer-order__summary">' + summaryHtml(order) + '</div>' +
            '</div>' +
            (opts.timeline ? '<div class="customer-order__timeline">' + timelineHtml(order) + '</div>' : '') +
            '<div class="customer-order__foot">' +
                '<span class="text-sm text-muted">' +
                    (active ? 'Курьер: ' + U.esc((DB.getCourier(order.courierId) || {}).name || 'будет назначен') : 'Заказ завершён') +
                '</span>' +
                '<div class="customer-order__actions">' +
                    '<button type="button" class="btn btn--ghost btn--sm" data-open-order="' + U.esc(order.id) + '">' +
                        U.icon('eye') + ' Детали</button>' +
                    (canPay(order) ? '<button type="button" class="btn btn--primary btn--sm" data-pay-order="' + U.esc(order.id) + '">' +
                        U.icon('money') + ' Оплатить</button>' : '') +
                '</div>' +
            '</div>' +
        '</article>';
    }

    function openPaymentModal(order, onDone) {
        const total = DB.orderTotal(order);
        U.formModal({
            title: 'Оплата заказа ' + order.number,
            subtitle: 'Демонстрационная оплата: реальные деньги не списываются',
            fields: [
                {
                    name: 'method',
                    label: 'Способ оплаты',
                    type: 'select',
                    value: order.payment || 'card',
                    options: [
                        { value: 'card', label: 'Банковская карта' },
                        { value: 'online', label: 'СБП / онлайн-платёж' }
                    ],
                    full: true
                },
                { name: 'card', label: 'Номер карты', type: 'text', placeholder: '0000 0000 0000 0000', hint: 'Для демо введите любые 16 цифр' },
                { name: 'expiry', label: 'Срок действия', type: 'text', placeholder: 'ММ/ГГ' },
                { name: 'cvc', label: 'CVC', type: 'text', placeholder: '123' },
                { name: 'holder', label: 'Владелец карты', type: 'text', placeholder: 'IVAN IVANOV', full: true }
            ],
            submitText: 'Оплатить ' + U.money(total),
            onSubmit: function (values) {
                const digits = String(values.card || '').replace(/\D/g, '');
                if (digits.length < 16) throw new Error('Введите 16 цифр номера карты');
                if (!/^\d{2}\s*\/\s*\d{2}$/.test(String(values.expiry || '').trim())) {
                    throw new Error('Срок действия укажите в формате ММ/ГГ');
                }
                if (!/^\d{3,4}$/.test(String(values.cvc || '').trim())) {
                    throw new Error('Введите корректный CVC');
                }
                DB.payOrder(order.id, values.method);
                U.toast('Оплата прошла успешно', 'success');
                if (typeof onDone === 'function') setTimeout(onDone, 40);
            }
        });
    }

    function openOrderModal(order, onChange) {
        const status = DB.getStatus(order.statusId);
        const body =
            '<div class="order-modal__top">' +
                U.statusBadge(status) + paymentBadge(order) +
                '<span class="text-sm text-muted">' + U.esc(U.fmtDateTime(order.createdAt)) + '</span>' +
            '</div>' +
            '<div class="order-modal__grid">' +
                '<div>' +
                    '<h4 class="order-modal__title">Состав заказа</h4>' +
                    itemsHtml(order) +
                    '<h4 class="order-modal__title mt-16">Адрес и комментарий</h4>' +
                    '<p class="text-sm">' + U.esc(order.address || 'Адрес не указан') + '</p>' +
                    (order.comment ? '<p class="text-sm text-muted mt-8">' + U.esc(order.comment) + '</p>' : '') +
                    '<h4 class="order-modal__title mt-16">История статусов</h4>' +
                    timelineHtml(order) +
                '</div>' +
                '<div>' + summaryHtml(order) + '</div>' +
            '</div>';

        const modal = U.modal({
            title: 'Заказ ' + order.number,
            subtitle: status ? status.name : '',
            size: 'modal--lg',
            body: body,
            footer: canPay(order)
                ? '<button type="button" class="btn btn--ghost" data-close>Закрыть</button>' +
                    '<button type="button" class="btn btn--primary" data-pay-modal>' + U.icon('money') + ' Оплатить ' + U.money(DB.orderTotal(order)) + '</button>'
                : '<button type="button" class="btn btn--ghost" data-close>Закрыть</button>'
        });

        const pay = modal.root.querySelector('[data-pay-modal]');
        if (pay) {
            pay.addEventListener('click', function () {
                modal.close();
                openPaymentModal(order, onChange);
            });
        }
    }

    function bindOrderActions(root, rerender) {
        root.querySelectorAll('[data-open-order]').forEach(function (button) {
            button.addEventListener('click', function () {
                const order = DB.getOrder(button.getAttribute('data-open-order'));
                if (order) openOrderModal(order, rerender);
            });
        });
        root.querySelectorAll('[data-pay-order]').forEach(function (button) {
            button.addEventListener('click', function () {
                const order = DB.getOrder(button.getAttribute('data-pay-order'));
                if (order) openPaymentModal(order, rerender);
            });
        });
    }

    function favoriteButton(client, dish) {
        const active = DB.isFavorite(client.id, dish.id);
        return '<button type="button" class="favorite-btn' + (active ? ' is-active' : '') +
            '" data-fav="' + U.esc(dish.id) + '" title="' +
            (active ? 'Убрать из избранного' : 'В избранное') + '" aria-label="' +
            (active ? 'Убрать из избранного' : 'В избранное') + '">' + U.icon('heart') + '</button>';
    }

    function dishImage(dish) {
        return '<div class="dish-card__placeholder">' + U.icon('menu') + '</div>' +
            (dish.image ? '<img src="' + U.esc(dish.image) + '" alt="' + U.esc(dish.name) + '" loading="lazy" onerror="this.remove()">' : '');
    }

    function catalogCard(client, dish, withCart) {
        const qty = Number(cart.items[dish.id]) || 0;
        return '<article class="dish-card">' +
            '<div class="dish-card__img">' + dishImage(dish) + favoriteButton(client, dish) + '</div>' +
            '<div class="dish-card__body">' +
                '<div class="dish-card__cat">' + U.esc(dish.category || '') + '</div>' +
                '<h3 class="dish-card__name">' + U.esc(dish.name) + '</h3>' +
                '<p class="dish-card__desc">' + U.esc(dish.description || 'Без описания') + '</p>' +
                '<div class="dish-card__row">' +
                    '<span class="dish-card__price">' + U.money(dish.price) + '</span>' +
                    '<div class="dish-card__actions">' +
                        (withCart ? (qty
                            ? '<div class="qty-control">' +
                                '<button type="button" data-cart-minus="' + U.esc(dish.id) + '" aria-label="Уменьшить">−</button>' +
                                '<span>' + qty + '</span>' +
                                '<button type="button" data-cart-plus="' + U.esc(dish.id) + '" aria-label="Увеличить">+</button>' +
                            '</div>'
                            : '<button type="button" class="btn btn--primary btn--sm" data-cart-add="' + U.esc(dish.id) + '">' +
                                U.icon('plus') + ' В заказ</button>')
                            : '<button type="button" class="btn btn--ghost btn--sm" data-cart-add="' + U.esc(dish.id) + '">' +
                                U.icon('plus') + ' В заказ</button>') +
                    '</div>' +
                '</div>' +
            '</div>' +
        '</article>';
    }

    function bindFavorites(root, client, rerender) {
        root.querySelectorAll('[data-fav]').forEach(function (button) {
            button.addEventListener('click', function () {
                const dish = DB.find('dishes', button.getAttribute('data-fav'));
                if (!dish) return;
                const added = DB.toggleFavorite(client.id, dish.id);
                U.toast(added ? '«' + dish.name + '» добавлено в избранное' : '«' + dish.name + '» убрано из избранного', 'success');
                rerender();
            });
        });
    }

    /* ------------------------- Обзор ------------------------- */

    function renderOverview(client, rerender) {
        const active = DB.customerActiveOrders(client.id);
        const history = DB.customerHistory(client.id);
        const stats = DB.clientStats(client.id);
        const favorites = DB.favoriteIds(client.id);
        const current = active[0] || null;
        const user = auth.currentUser();
        const firstName = String(user.name || '').split(' ')[0];

        let html = pageHead(
            'Личный кабинет',
            greeting() + ', ' + firstName + '!',
            'Ваши заказы, статусы и избранное — в одном месте.',
            '<a class="btn btn--primary" href="#/cabinet/new-order">' + U.icon('plus') + ' Новый заказ</a>'
        );

        html += '<div class="kpi-grid">' +
            kpi('Активные заказы', String(active.length), 'orders', 'yellow',
                active.length ? 'Следите за статусом ниже' : 'Нет заказов в работе') +
            kpi('Доставлено', String(stats.delivered), 'check', 'green',
                'Всего заказов: ' + stats.orders) +
            kpi('Сумма доставленных', U.money(stats.total), 'money', 'teal',
                'Средний чек: ' + U.money(stats.delivered ? Math.round(stats.total / stats.delivered) : 0)) +
            kpi('В избранном', String(favorites.length), 'heart', 'blue',
                favorites.length ? 'Любимые блюда сохранены' : 'Добавьте блюда в избранное') +
        '</div>';

        if (current) {
            html += '<div class="section-gap">' +
                '<div class="cabinet-section-title"><h3>Текущий заказ</h3>' +
                    '<a class="card__link" href="#/cabinet/orders">Все заказы ' + U.icon('chevron-right') + '</a></div>' +
                orderCard(current, { timeline: true }) +
            '</div>';
        } else {
            html += '<div class="section-gap card card--pad">' +
                U.emptyState({
                    icon: 'orders',
                    title: 'Сейчас нет активных заказов',
                    text: 'Выберите блюда в меню — мы приготовим и доставим их по вашему адресу.',
                    action: '<a class="btn btn--primary btn--sm" href="#/cabinet/new-order">' + U.icon('plus') + ' Оформить заказ</a>'
                }) +
            '</div>';
        }

        if (history.length) {
            html += '<div class="section-gap card">' +
                '<div class="card__head"><div><h3>Последние заказы</h3><p>Завершённые и отменённые</p></div>' +
                    '<a class="card__link" href="#/cabinet/history">Вся история ' + U.icon('chevron-right') + '</a></div>' +
                '<div class="table-wrap"><table class="table table--compact">' +
                    '<thead><tr><th>Заказ</th><th>Дата</th><th>Статус</th><th class="cell-right">Сумма</th><th></th></tr></thead>' +
                    '<tbody>' + history.slice(0, 5).map(function (order) {
                        const status = DB.getStatus(order.statusId);
                        return '<tr>' +
                            '<td><span class="cell-title">' + U.esc(order.number) + '</span>' +
                                '<span class="cell-sub">' + U.esc(order.address || '') + '</span></td>' +
                            '<td class="cell-nowrap cell-muted">' + U.esc(U.fmtDate(order.createdAt)) + '</td>' +
                            '<td>' + U.statusBadge(status) + '</td>' +
                            '<td class="cell-right cell-strong">' + U.money(DB.orderTotal(order)) + '</td>' +
                            '<td class="cell-right"><button type="button" class="icon-btn" data-open-order="' +
                                U.esc(order.id) + '" title="Детали">' + U.icon('eye') + '</button></td>' +
                        '</tr>';
                    }).join('') + '</tbody>' +
                '</table></div>' +
            '</div>';
        }

        return {
            html: html,
            bind: function (root) {
                bindOrderActions(root, rerender);
            }
        };
    }

    /* ------------------------- Заказы ------------------------- */

    function renderOrders(client, rerender) {
        const active = DB.customerActiveOrders(client.id);
        let html = pageHead(
            'Личный кабинет',
            'Мои заказы',
            'Активные заказы и их текущий статус.',
            '<a class="btn btn--primary" href="#/cabinet/new-order">' + U.icon('plus') + ' Новый заказ</a>'
        );

        if (!active.length) {
            html += '<div class="card card--pad">' + U.emptyState({
                icon: 'orders',
                title: 'Активных заказов нет',
                text: 'Оформите заказ — он появится здесь со статусом приготовления и доставки.',
                action: '<a class="btn btn--primary btn--sm" href="#/cabinet/new-order">' + U.icon('plus') + ' Оформить заказ</a>'
            }) + '</div>';
        } else {
            html += '<div class="stack">' + active.map(function (order) {
                return orderCard(order, { timeline: true });
            }).join('') + '</div>';
        }

        return {
            html: html,
            bind: function (root) {
                bindOrderActions(root, rerender);
            }
        };
    }

    /* ------------------------- Новый заказ ------------------------- */

    function renderNewOrder(client, rerender) {
        const addresses = Array.isArray(client.addresses) ? client.addresses : [];
        if (!cart.address) cart.address = client.defaultAddress || addresses[0] || '';

        const all = DB.all('dishes').filter(function (dish) { return dish.available !== false; });
        const categories = DB.categoriesList();
        const search = catalogState.search.trim().toLowerCase();
        const dishes = all.filter(function (dish) {
            if (catalogState.category && dish.category !== catalogState.category) return false;
            if (search && [dish.name, dish.description, dish.category].join(' ').toLowerCase().indexOf(search) === -1) return false;
            return true;
        }).sort(function (a, b) { return String(a.category).localeCompare(String(b.category), 'ru'); });

        const totals = cartTotals();
        const canSubmit = totals.lines.length && totals.subtotal >= totals.minOrder && !!cart.address;

        let html = pageHead(
            'Личный кабинет',
            'Оформление заказа',
            'Выберите блюда, укажите адрес и оплатите заказ.',
            '<a class="btn btn--ghost" href="#/cabinet/orders">' + U.icon('arrow-left') + ' К заказам</a>'
        );

        if (!addresses.length && !client.defaultAddress) {
            html += '<div class="alert alert--warning mb-16">' + U.icon('alert') +
                '<div>У вас пока не указан адрес доставки. <a href="#/cabinet/address">Добавьте адрес</a>, чтобы оформить заказ.</div>' +
            '</div>';
        }

        html += '<div class="grid grid--sidebar">' +
            '<div class="stack">' +
                '<div class="card">' +
                    '<div class="toolbar">' +
                        '<form class="toolbar__search" id="catalogSearchForm">' + U.icon('search') +
                            '<input class="input" type="search" id="catalogSearch" placeholder="Поиск по меню…" value="' + U.esc(catalogState.search) + '">' +
                        '</form>' +
                        '<button type="submit" form="catalogSearchForm" class="btn btn--dark btn--sm">Найти</button>' +
                        '<select class="select" id="catalogCategory" style="width:auto;min-width:170px">' +
                            '<option value="">Все категории</option>' + U.optionList(categories, catalogState.category) +
                        '</select>' +
                        '<span class="toolbar__spacer"></span>' +
                        '<span class="table-foot__info">Блюд: <strong>' + dishes.length + '</strong></span>' +
                    '</div>' +
                    '<div class="card__body">' +
                        (dishes.length
                            ? '<div class="menu-grid">' + dishes.map(function (dish) {
                                return catalogCard(client, dish, true);
                            }).join('') + '</div>'
                            : U.emptyState({
                                icon: 'menu',
                                title: 'Блюда не найдены',
                                text: 'Измените поиск или выберите другую категорию.'
                            })) +
                    '</div>' +
                '</div>' +
            '</div>' +
            '<aside class="stack">' +
                '<div class="card order-cart">' +
                    '<div class="card__head"><div><h3>Корзина</h3><p>' +
                        (totals.lines.length ? totals.lines.length + ' ' + plural(totals.lines.length, 'позиция', 'позиции', 'позиций') : 'Пока пусто') +
                    '</p></div></div>' +
                    '<div class="card__body">' +
                        (totals.lines.length
                            ? '<ul class="cart-list">' + totals.lines.map(function (line) {
                                return '<li class="cart-item">' +
                                    '<div class="cart-item__body">' +
                                        '<div class="cart-item__name">' + U.esc(line.dish.name) + '</div>' +
                                        '<div class="cart-item__price">' + U.money(line.dish.price) + '</div>' +
                                    '</div>' +
                                    '<div class="qty-control">' +
                                        '<button type="button" data-cart-minus="' + U.esc(line.dish.id) + '" aria-label="Уменьшить">−</button>' +
                                        '<span>' + line.qty + '</span>' +
                                        '<button type="button" data-cart-plus="' + U.esc(line.dish.id) + '" aria-label="Увеличить">+</button>' +
                                    '</div>' +
                                '</li>';
                            }).join('') + '</ul>'
                            : '<p class="text-sm text-muted">Добавьте блюда из меню слева.</p>') +
                        '<div class="divider"></div>' +
                        '<div class="stat-line"><span>Блюда</span><b>' + U.money(totals.subtotal) + '</b></div>' +
                        '<div class="stat-line"><span>Доставка</span><b>' + (totals.deliveryFee ? U.money(totals.deliveryFee) : 'Бесплатно') + '</b></div>' +
                        '<div class="stat-line"><span>Итого</span><b>' + U.money(totals.total) + '</b></div>' +
                        (totals.subtotal && totals.subtotal < totals.minOrder
                            ? '<div class="alert alert--warning mt-12">' + U.icon('alert') +
                                '<div>До минимальной суммы заказа: ' + U.money(totals.minOrder - totals.subtotal) + '</div></div>'
                            : '') +
                        '<div class="divider"></div>' +
                        '<div class="field"><label for="cartAddress">Адрес доставки</label>' +
                            (addresses.length || client.defaultAddress
                                ? '<select class="select" id="cartAddress">' +
                                    U.optionList(addresses.length ? addresses : [client.defaultAddress], cart.address) +
                                '</select>' +
                                '<span class="field__hint"><a href="#/cabinet/address">Изменить адрес</a></span>'
                                : '<span class="field__hint">Сначала добавьте адрес в личном кабинете.</span>') +
                        '</div>' +
                        '<div class="field mt-12"><label for="cartComment">Комментарий</label>' +
                            '<textarea class="textarea" id="cartComment" rows="2" placeholder="Например: позвонить за 10 минут">' +
                                U.esc(cart.comment) + '</textarea>' +
                        '</div>' +
                        '<div class="field mt-12"><label for="cartPayment">Оплата</label>' +
                            '<select class="select" id="cartPayment">' +
                                '<option value="card"' + (cart.payment === 'card' ? ' selected' : '') + '>Банковской картой онлайн</option>' +
                                '<option value="online"' + (cart.payment === 'online' ? ' selected' : '') + '>СБП / онлайн-платёж</option>' +
                            '</select>' +
                        '</div>' +
                    '</div>' +
                    '<div class="card__foot">' +
                        '<button type="button" class="btn btn--primary btn--block" id="checkoutSubmit"' +
                            (canSubmit ? '' : ' disabled') + '>' +
                            U.icon('check') + ' Оформить и оплатить' +
                        '</button>' +
                    '</div>' +
                '</div>' +
            '</aside>' +
        '</div>';

        return {
            html: html,
            bind: function (root) {
                const searchForm = root.querySelector('#catalogSearchForm');
                searchForm.addEventListener('submit', function (event) {
                    event.preventDefault();
                    catalogState.search = root.querySelector('#catalogSearch').value;
                    rerender();
                });

                root.querySelector('#catalogCategory').addEventListener('change', function (event) {
                    catalogState.category = event.target.value;
                    rerender();
                });

                bindFavorites(root, client, rerender);

                root.querySelectorAll('[data-cart-add]').forEach(function (button) {
                    button.addEventListener('click', function () {
                        addToCart(button.getAttribute('data-cart-add'), 1);
                        rerender();
                    });
                });
                root.querySelectorAll('[data-cart-plus]').forEach(function (button) {
                    button.addEventListener('click', function () {
                        addToCart(button.getAttribute('data-cart-plus'), 1);
                        rerender();
                    });
                });
                root.querySelectorAll('[data-cart-minus]').forEach(function (button) {
                    button.addEventListener('click', function () {
                        addToCart(button.getAttribute('data-cart-minus'), -1);
                        rerender();
                    });
                });

                const addressSelect = root.querySelector('#cartAddress');
                if (addressSelect) {
                    addressSelect.addEventListener('change', function () {
                        cart.address = addressSelect.value;
                        rerender();
                    });
                }

                const commentInput = root.querySelector('#cartComment');
                commentInput.addEventListener('input', function () {
                    cart.comment = commentInput.value;
                });

                const paymentSelect = root.querySelector('#cartPayment');
                paymentSelect.addEventListener('change', function () {
                    cart.payment = paymentSelect.value;
                });

                root.querySelector('#checkoutSubmit').addEventListener('click', function () {
                    const totalsNow = cartTotals();
                    if (!totalsNow.lines.length) {
                        U.toast('Добавьте блюда в заказ', 'error');
                        return;
                    }
                    if (totalsNow.subtotal < totalsNow.minOrder) {
                        U.toast('Минимальная сумма заказа — ' + U.money(totalsNow.minOrder), 'error');
                        return;
                    }
                    if (!cart.address) {
                        U.toast('Укажите адрес доставки', 'error');
                        return;
                    }

                    try {
                        const order = DB.createCustomerOrder(client.id, {
                            items: totalsNow.lines.map(function (line) {
                                return { dishId: line.dish.id, qty: line.qty };
                            }),
                            address: cart.address,
                            payment: cart.payment,
                            comment: cart.comment
                        }, auth.currentUser());

                        cart.items = {};
                        cart.comment = '';
                        U.toast('Заказ ' + order.number + ' оформлен', 'success');
                        App.router.go('/cabinet/orders', true);
                        if (order.payment !== 'cash') {
                            setTimeout(function () {
                                openPaymentModal(order, function () { App.router.notify(); });
                            }, 120);
                        }
                    } catch (err) {
                        U.toast(err && err.message ? err.message : 'Не удалось оформить заказ', 'error');
                    }
                });
            }
        };
    }

    /* ------------------------- История ------------------------- */

    function renderHistory(client, rerender) {
        const history = DB.customerHistory(client.id);
        let html = pageHead(
            'Личный кабинет',
            'История заказов',
            'Все завершённые и отменённые заказы.',
            '<a class="btn btn--ghost" href="#/cabinet/orders">' + U.icon('orders') + ' Активные заказы</a>'
        );

        if (!history.length) {
            html += '<div class="card card--pad">' + U.emptyState({
                icon: 'clock',
                title: 'История пока пуста',
                text: 'Завершённые заказы будут сохранены здесь.',
                action: '<a class="btn btn--primary btn--sm" href="#/cabinet/new-order">' + U.icon('plus') + ' Оформить заказ</a>'
            }) + '</div>';
        } else {
            html += '<div class="card"><div class="table-wrap"><table class="table">' +
                '<thead><tr><th>Заказ</th><th>Дата</th><th>Состав</th><th>Статус</th><th>Оплата</th>' +
                    '<th class="cell-right">Сумма</th><th></th></tr></thead>' +
                '<tbody>' + history.map(function (order) {
                    const status = DB.getStatus(order.statusId);
                    return '<tr>' +
                        '<td><span class="cell-title">' + U.esc(order.number) + '</span>' +
                            '<span class="cell-sub">' + U.esc(order.address || '') + '</span></td>' +
                        '<td class="cell-nowrap cell-muted">' + U.esc(U.fmtDate(order.createdAt)) + '</td>' +
                        '<td class="cell-muted">' + DB.orderItemsCount(order) + ' ' +
                            plural(DB.orderItemsCount(order), 'позиция', 'позиции', 'позиций') + '</td>' +
                        '<td>' + U.statusBadge(status) + '</td>' +
                        '<td>' + paymentBadge(order) + '</td>' +
                        '<td class="cell-right cell-strong">' + U.money(DB.orderTotal(order)) + '</td>' +
                        '<td class="cell-right"><button type="button" class="icon-btn" data-open-order="' +
                            U.esc(order.id) + '" title="Детали">' + U.icon('eye') + '</button></td>' +
                    '</tr>';
                }).join('') + '</tbody>' +
            '</table></div></div>';
        }

        return {
            html: html,
            bind: function (root) {
                bindOrderActions(root, rerender);
            }
        };
    }

    /* ------------------------- Избранное ------------------------- */

    function renderFavorites(client, rerender) {
        const ids = DB.favoriteIds(client.id);
        const dishes = ids.map(function (id) { return DB.find('dishes', id); }).filter(Boolean);

        let html = pageHead(
            'Личный кабинет',
            'Избранное',
            'Любимые блюда всегда под рукой. Добавляйте их в заказ одним нажатием.',
            '<a class="btn btn--primary" href="#/cabinet/new-order">' + U.icon('menu') + ' Открыть меню</a>'
        );

        if (!dishes.length) {
            html += '<div class="card card--pad">' + U.emptyState({
                icon: 'heart',
                title: 'В избранном пока пусто',
                text: 'Нажмите на сердечко у любого блюда в меню, чтобы сохранить его здесь.',
                action: '<a class="btn btn--primary btn--sm" href="#/cabinet/new-order">' + U.icon('menu') + ' Перейти в меню</a>'
            }) + '</div>';
        } else {
            html += '<div class="menu-grid">' + dishes.map(function (dish) {
                return catalogCard(client, dish, true);
            }).join('') + '</div>';
        }

        return {
            html: html,
            bind: function (root) {
                bindFavorites(root, client, rerender);
                root.querySelectorAll('[data-cart-add]').forEach(function (button) {
                    button.addEventListener('click', function () {
                        addToCart(button.getAttribute('data-cart-add'), 1);
                        U.toast('Блюдо добавлено в заказ', 'success');
                        rerender();
                    });
                });
            }
        };
    }

    /* ------------------------- Адрес доставки ------------------------- */

    function openAddressModal(client, address, rerender) {
        const isEdit = !!address;
        U.formModal({
            title: isEdit ? 'Изменить адрес' : 'Новый адрес',
            subtitle: 'Укажите улицу, дом, квартиру или офис',
            fields: [
                {
                    name: 'address',
                    label: 'Адрес доставки',
                    type: 'textarea',
                    rows: 2,
                    required: true,
                    full: true,
                    value: address || '',
                    placeholder: 'г. Краснодар, ул. Красная, 176, офис 305'
                },
                {
                    name: 'makeDefault',
                    label: 'Сделать основным адресом',
                    type: 'checkbox',
                    value: !client.defaultAddress || client.defaultAddress === address
                }
            ],
            submitText: isEdit ? 'Сохранить' : 'Добавить адрес',
            onSubmit: function (values) {
                const next = String(values.address || '').trim();
                if (next.length < 5) throw new Error('Укажите полный адрес доставки');

                if (!Array.isArray(client.addresses)) client.addresses = [];

                if (isEdit) {
                    const index = client.addresses.indexOf(address);
                    const wasDefault = client.defaultAddress === address;
                    if (index === -1) client.addresses.push(next);
                    else client.addresses[index] = next;
                    if (wasDefault || values.makeDefault) client.defaultAddress = next;
                } else {
                    if (client.addresses.indexOf(next) === -1) client.addresses.push(next);
                    if (values.makeDefault || !client.defaultAddress) client.defaultAddress = next;
                }

                DB.save();
                U.toast(isEdit ? 'Адрес обновлён' : 'Адрес добавлен', 'success');
                rerender();
            }
        });
    }

    function renderAddress(client, rerender) {
        const addresses = Array.isArray(client.addresses) ? client.addresses : [];
        const defaultAddress = client.defaultAddress || addresses[0] || '';

        let html = pageHead(
            'Личный кабинет',
            'Адрес доставки',
            'Откуда удобнее получать заказы. Основной адрес подставляется при оформлении.',
            '<button type="button" class="btn btn--primary" id="addAddress">' + U.icon('plus') + ' Добавить адрес</button>'
        );

        html += '<div class="grid grid--sidebar">' +
            '<div class="card">' +
                '<div class="card__head"><div><h3>Сохранённые адреса</h3><p>' +
                    (addresses.length ? addresses.length + ' ' + plural(addresses.length, 'адрес', 'адреса', 'адресов') : 'Адресов пока нет') +
                '</p></div></div>' +
                '<div class="card__body">' +
                    (addresses.length
                        ? '<div class="address-list">' + addresses.map(function (address) {
                            const isDefault = address === defaultAddress;
                            return '<div class="address-row' + (isDefault ? ' is-default' : '') + '">' +
                                '<span class="address-row__icon">' + U.icon('pin') + '</span>' +
                                '<div class="address-row__body">' +
                                    '<div class="address-row__text">' + U.esc(address) + '</div>' +
                                    '<div class="address-row__meta">' + (isDefault
                                        ? U.badge('Основной', '#2E7D32')
                                        : '<button type="button" class="btn btn--link" data-default-address="' + U.esc(address) + '">Сделать основным</button>') +
                                    '</div>' +
                                '</div>' +
                                '<div class="address-row__actions">' +
                                    '<button type="button" class="icon-btn" data-edit-address="' + U.esc(address) + '" title="Изменить">' + U.icon('edit') + '</button>' +
                                    '<button type="button" class="icon-btn icon-btn--danger" data-delete-address="' + U.esc(address) + '" title="Удалить">' + U.icon('trash') + '</button>' +
                                '</div>' +
                            '</div>';
                        }).join('') + '</div>'
                        : U.emptyState({
                            icon: 'pin',
                            title: 'Адрес не указан',
                            text: 'Добавьте адрес, чтобы оформить первый заказ.',
                            action: '<button type="button" class="btn btn--primary btn--sm" id="emptyAddAddress">Добавить адрес</button>'
                        })) +
                '</div>' +
            '</div>' +
            '<aside class="stack">' +
                '<div class="card">' +
                    '<div class="card__head"><div><h3>Как это работает</h3></div></div>' +
                    '<div class="card__body">' +
                        '<p class="text-sm text-muted">Основной адрес автоматически подставляется в корзину. ' +
                        'Вы можете сохранить несколько адресов — дом, офис или адрес получателя — и переключаться между ними при оформлении.</p>' +
                        '<div class="alert alert--info mt-16">' + U.icon('alert') +
                            '<div>Изменение адреса не затрагивает уже оформленные заказы: у каждого заказа сохраняется свой адрес доставки.</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="card__foot">' +
                        '<a class="btn btn--ghost btn--sm" href="#/cabinet/new-order">' + U.icon('menu') + ' В меню</a>' +
                    '</div>' +
                '</div>' +
            '</aside>' +
        '</div>';

        return {
            html: html,
            bind: function (root) {
                const add = function () { openAddressModal(client, '', rerender); };
                root.querySelector('#addAddress').addEventListener('click', add);
                const emptyAdd = root.querySelector('#emptyAddAddress');
                if (emptyAdd) emptyAdd.addEventListener('click', add);

                root.querySelectorAll('[data-default-address]').forEach(function (button) {
                    button.addEventListener('click', function () {
                        DB.setDefaultAddress(client.id, button.getAttribute('data-default-address'));
                        cart.address = button.getAttribute('data-default-address');
                        U.toast('Основной адрес обновлён', 'success');
                        rerender();
                    });
                });

                root.querySelectorAll('[data-edit-address]').forEach(function (button) {
                    button.addEventListener('click', function () {
                        openAddressModal(client, button.getAttribute('data-edit-address'), rerender);
                    });
                });

                root.querySelectorAll('[data-delete-address]').forEach(function (button) {
                    button.addEventListener('click', async function () {
                        const address = button.getAttribute('data-delete-address');
                        const ok = await U.confirm({
                            title: 'Удалить адрес',
                            message: 'Удалить адрес «' + address + '» из сохранённых?',
                            confirmText: 'Удалить',
                            danger: true
                        });
                        if (!ok) return;
                        DB.removeClientAddress(client.id, address);
                        if (cart.address === address) cart.address = '';
                        U.toast('Адрес удалён', 'success');
                        rerender();
                    });
                });
            }
        };
    }

    /* ------------------------- Страница ------------------------- */

    App.pages.cabinet = {
        title: 'Личный кабинет',
        render: function (root, ctx) {
            const context = clientContext();
            if (!context) {
                App.router.go(auth.isAuthenticated() ? auth.homePath() : '/login', true);
                return;
            }

            const user = context.user;
            const client = context.client;
            ensureCart(client.id);

            const path = (ctx && ctx.path) || '/cabinet';
            let tab = path === '/cabinet' ? 'overview' : path.split('/')[2];
            if (INTERNAL_TABS.indexOf(tab) === -1) tab = 'overview';

            const rerender = function () {
                App.pages.cabinet.render(root, ctx);
            };

            let view;
            if (tab === 'orders') view = renderOrders(client, rerender);
            else if (tab === 'new-order') view = renderNewOrder(client, rerender);
            else if (tab === 'history') view = renderHistory(client, rerender);
            else if (tab === 'favorites') view = renderFavorites(client, rerender);
            else if (tab === 'address') view = renderAddress(client, rerender);
            else view = renderOverview(client, rerender);

            const tabActive = tab === 'new-order' ? 'orders' : tab;
            root.innerHTML = tabsHtml(tabActive) + view.html;
            if (view.bind) view.bind(root, rerender);

            void user;
        }
    };

    App.cabinet = {
        tabsHtml: tabsHtml,
        openOrderModal: openOrderModal,
        openPaymentModal: openPaymentModal
    };
})();
