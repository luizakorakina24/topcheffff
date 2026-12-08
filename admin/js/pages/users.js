/* =========================================================
   Пользователи и права доступа (только администратор)
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};
    App.pages = App.pages || {};

    const U = App.utils;
    const DB = App.db;

    const SECTIONS = [
        ['orders', 'Заказы'],
        ['deliveries', 'Доставки'],
        ['clients', 'Клиенты'],
        ['couriers', 'Курьеры'],
        ['menu', 'Меню'],
        ['statuses', 'Статусы заказов'],
        ['reports', 'Отчёты']
    ];

    function activeAdmins(excludeId) {
        return DB.all('users').filter(function (user) {
            return user.role === 'admin' && user.active !== false && user.id !== excludeId;
        }).length;
    }

    function permissionsSummary(user) {
        if (user.role === 'admin') return U.badge('Все разделы', '#2E7D32');
        const perms = user.permissions || {};
        const editable = SECTIONS.filter(function (item) { return perms[item[0]] === 'edit'; });
        const viewable = SECTIONS.filter(function (item) { return perms[item[0]] === 'view'; });
        if (!editable.length && !viewable.length) return U.badge('Нет доступа', '#9CA3AF');
        return '<span class="text-sm">' + editable.length + ' изм.</span> ' + U.badge(viewable.length + ' просмотр', '#14AFBF');
    }

    function openUserModal(user, onDone) {
        const isEdit = !!user;
        const isSelf = isEdit && user.id === App.auth.currentUser().id;

        const fieldsHtml = (isEdit ? [
            ['name', 'Имя', 'text', user.name, true],
            ['login', 'Логин', 'text', user.login, true],
            ['role', 'Роль', 'select', user.role, true],
            ['password', 'Новый пароль', 'password', '', false],
            ['active', 'Учётная запись активна', 'checkbox', user.active !== false, false]
        ] : [
            ['name', 'Имя', 'text', '', true],
            ['login', 'Логин', 'text', '', true],
            ['role', 'Роль', 'select', 'employee', true],
            ['password', 'Пароль', 'password', '', true],
            ['active', 'Учётная запись активна', 'checkbox', true, false]
        ]).map(function (field) {
            const name = field[0];
            const label = field[1];
            const type = field[2];
            const value = field[3];
            const required = field[4];

            if (type === 'select') {
                return '<div class="field"><label for="user_' + name + '">' + label + '</label>' +
                    '<select class="select" id="user_' + name + '" name="' + name + '">' +
                        '<option value="employee"' + (value === 'employee' ? ' selected' : '') + '>Сотрудник</option>' +
                        '<option value="admin"' + (value === 'admin' ? ' selected' : '') + '>Администратор</option>' +
                    '</select></div>';
            }
            if (type === 'checkbox') {
                return '<label class="checkbox field--full" for="user_' + name + '">' +
                    '<input type="checkbox" id="user_' + name + '" name="' + name + '"' + (value ? ' checked' : '') +
                    (isSelf ? ' disabled' : '') + '>' +
                    '<span>' + label + (isSelf ? ' <span class="text-muted">(нельзя отключить себя)</span>' : '') + '</span></label>';
            }
            return '<div class="field"><label for="user_' + name + '">' + label +
                (required ? ' <span class="field__req">*</span>' : '') + '</label>' +
                '<input class="input" id="user_' + name + '" name="' + name + '" type="' + type + '" value="' + U.esc(value) + '"' +
                (required ? ' required' : '') + (name === 'login' ? ' autocomplete="off"' : '') +
                (name === 'password' ? ' autocomplete="new-password" placeholder="' + (isEdit ? 'Оставьте пустым, чтобы не менять' : 'Минимум 6 символов') + '"' : '') + '>' +
                (name === 'login' ? '<span class="field__hint">Латиница, цифры, точка, дефис, подчёркивание</span>' : '') +
                (name === 'password' ? '<span class="field__hint">' + (isEdit ? 'Заполните, только если нужно сменить пароль' : 'Минимум 6 символов') + '</span>' : '') +
            '</div>';
        }).join('');

        const matrixRows = SECTIONS.map(function (item) {
            const key = item[0];
            const value = (user && user.permissions && user.permissions[key]) || 'none';
            return '<div class="perm-row"><span>' + U.esc(item[1]) + '</span>' +
                '<label><input type="radio" name="perm_' + key + '" value="none"' + (value === 'none' ? ' checked' : '') + '></label>' +
                '<label><input type="radio" name="perm_' + key + '" value="view"' + (value === 'view' ? ' checked' : '') + '></label>' +
                '<label><input type="radio" name="perm_' + key + '" value="edit"' + (value === 'edit' ? ' checked' : '') + '></label>' +
            '</div>';
        }).join('');

        const body =
            '<form id="userForm" class="form-grid" novalidate>' +
                fieldsHtml +
                '<div class="field field--full" id="permissionsBlock">' +
                    '<label>Права доступа</label>' +
                    '<div class="perm-matrix">' +
                        '<div class="perm-row perm-row--head"><span>Раздел</span><span>Нет</span><span>Просмотр</span><span>Изменение</span></div>' +
                        matrixRows +
                    '</div>' +
                    '<span class="field__hint">«Просмотр» — только чтение, «Изменение» — создание, редактирование и удаление.</span>' +
                '</div>' +
            '</form>';

        const modal = U.modal({
            title: isEdit ? 'Редактировать пользователя' : 'Новый пользователь',
            subtitle: isEdit ? user.name : 'Создайте учётную запись сотрудника',
            size: 'modal--lg',
            body: body,
            footer:
                '<button type="button" class="btn btn--ghost" data-close>Отмена</button>' +
                '<button type="button" class="btn btn--primary" data-save>Сохранить</button>'
        });

        const form = modal.root.querySelector('#userForm');
        const roleSelect = form.elements.role;
        const permissionsBlock = modal.root.querySelector('#permissionsBlock');
        const save = modal.root.querySelector('[data-save]');

        function syncRole() {
            permissionsBlock.classList.toggle('section-hidden', roleSelect.value === 'admin');
        }
        roleSelect.addEventListener('change', syncRole);
        syncRole();

        save.addEventListener('click', function () {
            if (!form.reportValidity()) return;

            try {
                const name = form.elements.name.value.trim();
                const login = form.elements.login.value.trim().toLowerCase();
                const role = roleSelect.value;
                const password = form.elements.password.value;
                const active = form.elements.active.checked;

                if (!name) throw new Error('Введите имя');
                if (!/^[a-z0-9._-]{3,}$/.test(login)) throw new Error('Логин: минимум 3 символа, латиница, цифры, точка, дефис, подчёркивание');
                const duplicate = DB.all('users').find(function (item) {
                    return String(item.login).toLowerCase() === login && (!isEdit || item.id !== user.id);
                });
                if (duplicate) throw new Error('Пользователь с таким логином уже существует');
                if (!isEdit && password.length < 6) throw new Error('Пароль должен содержать минимум 6 символов');
                if (isEdit && password && password.length < 6) throw new Error('Новый пароль должен содержать минимум 6 символов');

                if (isEdit && user.role === 'admin' && (role !== 'admin' || !active)) {
                    if (user.id === App.auth.currentUser().id) {
                        throw new Error('Нельзя изменить роль или отключить собственную учётную запись');
                    }
                    if (!activeAdmins(user.id)) {
                        throw new Error('Нельзя оставить систему без активного администратора');
                    }
                }

                let permissions = {};
                if (role === 'admin') {
                    permissions = App.constants.fullPermissions('edit');
                } else {
                    SECTIONS.forEach(function (item) {
                        const checked = form.querySelector('input[name="perm_' + item[0] + '"]:checked');
                        permissions[item[0]] = checked ? checked.value : 'none';
                    });
                }

                const payload = {
                    name: name,
                    login: login,
                    role: role,
                    active: active,
                    permissions: permissions
                };

                if (password) payload.passwordHash = App.security.hashPassword(password);

                if (isEdit) {
                    DB.update('users', user.id, payload);
                    U.toast('Пользователь обновлён', 'success');
                } else {
                    payload.id = U.uid('usr');
                    payload.createdAt = new Date().toISOString();
                    DB.insert('users', payload);
                    U.toast('Пользователь создан', 'success');
                }
                modal.close();
                onDone();
            } catch (err) {
                U.toast(err.message || 'Не удалось сохранить пользователя', 'error');
            }
        });
    }

    App.pages.users = {
        title: 'Пользователи',
        render: function (root, ctx) {
            const users = DB.all('users').filter(function (user) {
                return user.role !== 'customer';
            }).sort(function (a, b) {
                if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
                return String(a.name).localeCompare(String(b.name), 'ru');
            });
            const current = App.auth.currentUser();
            const admins = users.filter(function (user) { return user.role === 'admin'; }).length;

            let html = '';

            html +=
                '<div class="page-head">' +
                    '<div><p class="page-head__eyebrow">Администрирование</p><h2>Пользователи</h2>' +
                        '<p class="page-head__sub">Всего: ' + users.length + ' · администраторов: ' + admins + '</p></div>' +
                    '<div class="page-head__actions">' +
                        '<button type="button" class="btn btn--primary" id="addUser">' + U.icon('plus') + ' Добавить пользователя</button>' +
                    '</div>' +
                '</div>';

            html +=
                '<div class="alert alert--info mb-16">' + U.icon('alert') +
                    '<div><strong>Роли.</strong> Администратор имеет полный доступ ко всем разделам и настройкам. ' +
                    'Сотруднику выдаются только нужные разделы: просмотр или изменение. Разделы «Пользователи» и «Настройки» доступны только администраторам. ' +
                    'Клиентские аккаунты здесь не отображаются: клиенты видят только свой личный кабинет и свои заказы.</div>' +
                '</div>';

            html +=
                '<div class="card">' +
                    '<div class="card__head"><div><h3>Учётные записи</h3><p>Управление доступом сотрудников</p></div></div>' +
                    '<div class="table-wrap">' +
                        '<table class="table">' +
                            '<thead><tr><th>Пользователь</th><th>Логин</th><th>Роль</th><th>Права</th>' +
                                '<th>Статус</th><th>Последний вход</th><th></th></tr></thead>' +
                            '<tbody>' + users.map(function (user) {
                                const isSelf = current && current.id === user.id;
                                return '<tr>' +
                                    '<td><div style="display:flex;align-items:center;gap:10px">' +
                                        U.avatar(user.name, 'avatar--sm' + (user.role === 'admin' ? '' : ' avatar--gray')) +
                                        '<div><span class="cell-title">' + U.esc(user.name) + '</span>' +
                                        '<span class="cell-sub">' + (isSelf ? 'Это вы' : 'В системе с ' + U.fmtDate(user.createdAt)) + '</span></div></div></td>' +
                                    '<td><code class="text-sm">' + U.esc(user.login) + '</code></td>' +
                                    '<td>' + (function () {
                                        var r = App.auth.roleLabel(user);
                                        var color = user.role === 'admin' ? '#EDC000' : (String(user.login).toLowerCase() === 'manager' ? '#5A5FE0' : '#14AFBF');
                                        return U.badge(r, color);
                                    })() + '</td>' +
                                    '<td>' + permissionsSummary(user) + '</td>' +
                                    '<td>' + (user.active !== false ? U.badge('Активен', '#2E7D32') : U.badge('Отключён', '#E53935')) + '</td>' +
                                    '<td class="cell-nowrap cell-muted">' + (user.lastLoginAt ? U.fmtDateTime(user.lastLoginAt) : '—') + '</td>' +
                                    '<td><div class="row-actions">' +
                                        '<button type="button" class="icon-btn" data-edit-user="' + U.esc(user.id) + '" title="Редактировать">' + U.icon('edit') + '</button>' +
                                        (!isSelf ? '<button type="button" class="icon-btn icon-btn--danger" data-delete-user="' + U.esc(user.id) +
                                            '" title="Удалить">' + U.icon('trash') + '</button>' : '') +
                                    '</div></td>' +
                                '</tr>';
                            }).join('') + '</tbody>' +
                        '</table>' +
                    '</div>' +
                '</div>';

            root.innerHTML = html;

            const rerender = function () { App.pages.users.render(root, ctx); };

            root.querySelector('#addUser').addEventListener('click', function () {
                openUserModal(null, rerender);
            });

            root.querySelectorAll('[data-edit-user]').forEach(function (button) {
                button.addEventListener('click', function () {
                    const user = DB.getUser(button.getAttribute('data-edit-user'));
                    if (user) openUserModal(user, rerender);
                });
            });

            root.querySelectorAll('[data-delete-user]').forEach(function (button) {
                button.addEventListener('click', async function () {
                    const user = DB.getUser(button.getAttribute('data-delete-user'));
                    if (!user) return;
                    if (current && current.id === user.id) {
                        U.toast('Нельзя удалить собственную учётную запись', 'error');
                        return;
                    }
                    if (user.role === 'admin' && !activeAdmins(user.id)) {
                        U.toast('Нельзя удалить последнего активного администратора', 'error');
                        return;
                    }
                    const ok = await U.confirm({
                        title: 'Удалить пользователя',
                        message: 'Удалить учётную запись «' + user.name + '» (' + user.login + ')?',
                        confirmText: 'Удалить',
                        danger: true
                    });
                    if (!ok) return;
                    DB.remove('users', user.id);
                    U.toast('Пользователь удалён', 'success');
                    rerender();
                });
            });

            void SECTIONS;
        }
    };
})();
