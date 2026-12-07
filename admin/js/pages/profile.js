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
            const roleLabel = App.auth.roleLabel(user);

            let html = '';

            html +=
                '<div class="page-head">' +
                    '<div><p class="page-head__eyebrow">Аккаунт</p><h2>Профиль</h2>' +
                        '<p class="page-head__sub">Личные данные, пароль и права доступа</p></div>' +
                    '<div class="page-head__actions">' +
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
                                (isAdmin ? U.badge('Администратор', '#EDC000') : U.badge('Сотрудник', '#14AFBF')) +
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
                                        '<span class="field__hint">Роль и права назначаются администратором</span></div>' +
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
                        '<div class="card">' +
                            '<div class="card__head"><div><h3>Права доступа</h3><p>Разделы панели управления</p></div></div>' +
                            '<div class="card__body">' + permissionsHtml(user) + '</div>' +
                            '<div class="card__foot">' +
                                '<span class="text-sm text-muted">' + U.esc(App.auth.sectionsSummary(user)) + '</span>' +
                            '</div>' +
                        '</div>' +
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

                DB.update('users', user.id, { name: name });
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
