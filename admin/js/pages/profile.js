/* =========================================================
   Профиль пользователя: данные, пароль и права доступа
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};
    App.pages = App.pages || {};

    const U = App.utils;
    const DB = App.db;

    function levelBadge(level) {
        if (level === 'edit') return U.badge('Изменение', '#2E7D32');
        if (level === 'view') return U.badge('Просмотр', '#14AFBF');
        return U.badge('Нет доступа', '#9CA3AF');
    }

    function levelFor(user, section) {
        if (user.role === 'admin') return 'edit';
        return (user.permissions && user.permissions[section]) || 'none';
    }

    function permissionsHtml(user) {
        const labels = App.constants.SECTION_LABELS;
        return App.constants.ALL_SECTIONS.map(function (section) {
            return '<div class="stat-line">' +
                '<span>' + U.esc(labels[section] || section) + '</span>' +
                levelBadge(levelFor(user, section)) +
            '</div>';
        }).join('');
    }

    App.pages.profile = {
        title: 'Профиль',
        render: function (root, ctx) {
            const user = App.auth.currentUser();
            if (!user) return;

            const isAdmin = user.role === 'admin';
            const isCustomer = user.role === 'customer';
            const client = isCustomer ? DB.ensureCustomerClient(user) : null;
            const roleLabel = App.auth.roleLabel(user);

            let html = '';

            if (isCustomer && App.cabinet) {
                html += App.cabinet.tabsHtml('profile');
            }

            html +=
                '<div class="page-head">' +
                    '<div><p class="page-head__eyebrow">' + (isCustomer ? 'Личный кабинет' : 'Аккаунт') + '</p>' +
                        '<h2>Профиль</h2>' +
                        '<p class="page-head__sub">' + (isCustomer ? 'Личные данные, контакты и пароль' : 'Личные данные, пароль и права доступа') + '</p></div>' +
                    '<div class="page-head__actions">' +
                        (isCustomer ? '<a class="btn btn--primary" href="#/cabinet/new-order">' + U.icon('plus') + ' Новый заказ</a>' : '') +
                        (isAdmin ? '<a class="btn btn--ghost" href="#/settings">' + U.icon('sliders') + ' Настройки</a>' : '') +
                        '<button type="button" class="btn btn--danger-ghost" data-logout>' + U.icon('logout') + ' Выйти</button>' +
                    '</div>' +
                '</div>';

            html +=
                '<div class="card mb-20">' +
                    '<div class="profile-head">' +
                        U.avatar(user.name, 'avatar--xl' + (isAdmin ? '' : ' avatar--teal')) +
                        '<div class="profile-head__info">' +
                            '<h2>' + U.esc(user.name) + '</h2>' +
                            '<p>' + U.esc(roleLabel) + ' · <code>@' + U.esc(user.login) + '</code> · в системе с ' +
                                U.fmtDate(user.createdAt) + '</p>' +
                            '<div class="mt-8" style="display:flex;gap:8px;flex-wrap:wrap">' +
                                (function () {
                                    var r = App.auth.roleLabel(user);
                                    var color = user.role === 'admin' ? '#EDC000' : (String(user.login).toLowerCase() === 'manager' ? '#5A5FE0' : '#14AFBF');
                                    return U.badge(r, color);
                                })() +
                                (user.active !== false ? U.badge('Активен', '#2E7D32') : U.badge('Отключён', '#E53935')) +
                                (user.lastLoginAt ? U.badge('Вход: ' + U.fmtDateTime(user.lastLoginAt), '#6B7280') : '') +
                            '</div>' +
                        '</div>' +
                    '</div>' +
                '</div>';

            html +=
                '<div class="grid grid--sidebar">' +
                    '<div class="stack">' +
                        '<div class="card">' +
                            '<div class="card__head"><div><h3>Личные данные</h3>' +
                                '<p>Имя отображается в заказах и истории изменений</p></div></div>' +
                            '<div class="card__body">' +
                                '<form id="profileForm" class="form-grid" novalidate>' +
                                    '<div class="field"><label for="profileName">Имя и фамилия <span class="field__req">*</span></label>' +
                                        '<input class="input" id="profileName" name="name" value="' + U.esc(user.name) + '" required></div>' +
                                    '<div class="field"><label for="profileLogin">Логин</label>' +
                                        '<input class="input" id="profileLogin" value="' + U.esc(user.login) + '" disabled>' +
                                        '<span class="field__hint">Логин может изменить только администратор</span></div>' +
                                    '<div class="field"><label for="profileRole">Роль</label>' +
                                        '<input class="input" id="profileRole" value="' + U.esc(roleLabel) + '" disabled>' +
                                        '<span class="field__hint">' + (isCustomer ? 'Роль клиента: доступ только к своим данным' : 'Роль и права назначаются администратором') + '</span></div>' +
                                    (isCustomer ? '<div class="field"><label for="profileEmail">Email</label>' +
                                        '<input class="input" id="profileEmail" name="email" type="email" value="' + U.esc(user.email || '') + '" placeholder="name@example.com"></div>' +
                                    '<div class="field"><label for="profilePhone">Телефон</label>' +
                                        '<input class="input" id="profilePhone" name="phone" type="tel" value="' + U.esc(user.phone || '') + '" placeholder="+7 (___) ___-__-__"></div>' : '') +
                                    '<div class="field"><label for="profileCreated">Дата регистрации</label>' +
                                        '<input class="input" id="profileCreated" value="' + U.esc(U.fmtDate(user.createdAt)) + '" disabled></div>' +
                                '</form>' +
                            '</div>' +
                            '<div class="card__foot">' +
                                '<span class="text-sm text-muted">Изменения сохраняются в браузере</span>' +
                                '<button type="submit" form="profileForm" class="btn btn--primary">' + U.icon('check') + ' Сохранить</button>' +
                            '</div>' +
                        '</div>' +
                        '<div class="card">' +
                            '<div class="card__head"><div><h3>Смена пароля</h3>' +
                                '<p>Используйте не менее 6 символов</p></div></div>' +
                            '<div class="card__body">' +
                                '<form id="passwordForm" class="form-grid" novalidate>' +
                                    '<div class="field field--full"><label for="currentPassword">Текущий пароль <span class="field__req">*</span></label>' +
                                        '<input class="input" id="currentPassword" name="current" type="password" autocomplete="current-password" required></div>' +
                                    '<div class="field"><label for="newPassword">Новый пароль <span class="field__req">*</span></label>' +
                                        '<input class="input" id="newPassword" name="next" type="password" autocomplete="new-password" minlength="6" required></div>' +
                                    '<div class="field"><label for="repeatPassword">Повторите пароль <span class="field__req">*</span></label>' +
                                        '<input class="input" id="repeatPassword" name="repeat" type="password" autocomplete="new-password" minlength="6" required></div>' +
                                '</form>' +
                            '</div>' +
                            '<div class="card__foot">' +
                                '<span class="text-sm text-muted">После смены пароля текущая сессия останется активной</span>' +
                                '<button type="submit" form="passwordForm" class="btn btn--primary">' + U.icon('lock') + ' Изменить пароль</button>' +
                            '</div>' +
                        '</div>' +
                    '</div>' +
                    '<aside class="stack">' +
                        (isCustomer ? (function () {
                            const stats = DB.clientStats(client.id);
                            const active = DB.customerActiveOrders(client.id);
                            const favorites = DB.favoriteIds(client.id);
                            return '<div class="card">' +
                                '<div class="card__head"><div><h3>Мой кабинет</h3><p>Только ваши данные</p></div></div>' +
                                '<div class="card__body">' +
                                    '<div class="stat-line"><span>Всего заказов</span><b>' + stats.orders + '</b></div>' +
                                    '<div class="stat-line"><span>Активных заказов</span><b>' + active.length + '</b></div>' +
                                    '<div class="stat-line"><span>В избранном</span><b>' + favorites.length + '</b></div>' +
                                    '<div class="stat-line"><span>Адрес доставки</span><b>' +
                                        U.esc(client.defaultAddress || (client.addresses || [])[0] || 'не указан') + '</b></div>' +
                                '</div>' +
                                '<div class="card__foot">' +
                                    '<a class="btn btn--ghost btn--sm" href="#/cabinet/orders">' + U.icon('orders') + ' Мои заказы</a>' +
                                    '<a class="btn btn--ghost btn--sm" href="#/cabinet/address">' + U.icon('pin') + ' Адрес</a>' +
                                '</div>' +
                            '</div>';
                        })() : '<div class="card">' +
                            '<div class="card__head"><div><h3>Права доступа</h3><p>Разделы панели управления</p></div></div>' +
                            '<div class="card__body">' + permissionsHtml(user) + '</div>' +
                            '<div class="card__foot">' +
                                '<span class="text-sm text-muted">' + U.esc(App.auth.sectionsSummary(user)) + '</span>' +
                            '</div>' +
                        '</div>') +
                        '<div class="card">' +
                            '<div class="card__head"><div><h3>Безопасность</h3><p>Демонстрационный режим</p></div></div>' +
                            '<div class="card__body">' +
                                '<div class="alert alert--warning">' + U.icon('alert') +
                                    '<div>Пароли хранятся в localStorage браузера в виде демонстрационного хеша. ' +
                                    'Этот профиль не предназначен для реальных данных и промышленной эксплуатации.</div></div>' +
                            '</div>' +
                        '</div>' +
                    '</aside>' +
                '</div>';

            root.innerHTML = html;

            const render = function () { App.pages.profile.render(root, ctx); };

            const profileForm = root.querySelector('#profileForm');
            profileForm.addEventListener('submit', function (event) {
                event.preventDefault();
                if (!profileForm.reportValidity()) return;

                const name = profileForm.elements.name.value.trim();
                if (!name) {
                    U.toast('Введите имя', 'error');
                    return;
                }

                const patch = { name: name };

                if (isCustomer) {
                    const email = profileForm.elements.email.value.trim();
                    const phone = profileForm.elements.phone.value.trim();
                    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                        U.toast('Введите корректный email', 'error');
                        return;
                    }
                    if (phone && phone.replace(/\D/g, '').length < 10) {
                        U.toast('Введите корректный телефон', 'error');
                        return;
                    }
                    patch.email = email;
                    patch.phone = phone;
                    DB.update('clients', client.id, { name: name, email: email, phone: phone });
                }

                DB.update('users', user.id, patch);
                if (typeof App.refreshChrome === 'function') App.refreshChrome();
                U.toast('Личные данные сохранены', 'success');
                render();
            });

            const passwordForm = root.querySelector('#passwordForm');
            passwordForm.addEventListener('submit', function (event) {
                event.preventDefault();
                if (!passwordForm.reportValidity()) return;

                const current = passwordForm.elements.current.value;
                const next = passwordForm.elements.next.value;
                const repeat = passwordForm.elements.repeat.value;

                if (App.security.hashPassword(current) !== user.passwordHash) {
                    U.toast('Текущий пароль указан неверно', 'error');
                    passwordForm.elements.current.select();
                    return;
                }
                if (next.length < 6) {
                    U.toast('Новый пароль должен содержать минимум 6 символов', 'error');
                    return;
                }
                if (next === current) {
                    U.toast('Новый пароль должен отличаться от текущего', 'error');
                    return;
                }
                if (next !== repeat) {
                    U.toast('Пароли не совпадают', 'error');
                    return;
                }

                DB.update('users', user.id, { passwordHash: App.security.hashPassword(next) });
                passwordForm.reset();
                U.toast('Пароль изменён', 'success');
            });
        }
    };
})();
