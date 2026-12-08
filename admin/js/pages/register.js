/* =========================================================
   Регистрация (демо)
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};
    App.pages = App.pages || {};

    const U = App.utils;

    App.pages.register = {
        title: 'Регистрация',
        render: function (root, ctx) {
            const auth = App.auth;
            if (auth.isAuthenticated()) {
                App.router.go(auth.homePath(), true);
                return;
            }

            document.title = 'Регистрация — TopChef';

            root.innerHTML =
                '<div class="login">' +
                    '<div class="login__brand">' +
                        '<div class="login__logo">' +
                            '<img src="../picture/logo.png" alt="TopChef">' +
                            '<div><strong>TopChef</strong><span>Панель управления</span></div>' +
                        '</div>' +
                        '<div class="login__brand-body">' +
                            '<h1>Создайте<br><em>личный кабинет</em></h1>' +
                            '<p>Зарегистрируйтесь как клиент: оформляйте заказы, оплачивайте их, следите за статусом и сохраняйте любимые блюда.</p>' +
                            '<div class="login__features">' +
                                '<span>' + U.icon('user') + ' Личный профиль</span>' +
                                '<span>' + U.icon('orders') + ' Заказы и оплата</span>' +
                                '<span>' + U.icon('heart') + ' Избранное</span>' +
                            '</div>' +
                        '</div>' +
                        '<div class="login__brand-foot">© ' + new Date().getFullYear() + ' TopChef. Доставка обедов и корпоративного питания.</div>' +
                    '</div>' +
                    '<div class="login__panel">' +
                        '<div class="login__panel-inner">' +
                            '<a class="login__site" href="../index.html" target="_blank" rel="noopener">' + U.icon('store', 'icon--sm') + ' На сайт</a>' +
                            '<div class="login__eyebrow">' + U.icon('user', 'icon--sm') + ' Регистрация</div>' +
                            '<h1 class="login__title">Новый клиент</h1>' +
                            '<p class="login__sub">Заполните данные. Аккаунт создаётся с ролью клиента и получает доступ только к своему кабинету.</p>' +
                            '<form class="login__form" id="registerForm" novalidate>' +
                                '<div class="login__error" id="registerError">' + U.icon('alert') +
                                    '<span id="registerErrorText">Ошибка регистрации</span>' +
                                '</div>' +
                                '<div class="field">' +
                                    '<label for="regName">Имя и фамилия</label>' +
                                    '<input class="input" id="regName" name="name" type="text" autocomplete="name" placeholder="Например: Иван Иванов" required>' +
                                '</div>' +
                                '<div class="field">' +
                                    '<label for="regLogin">Логин</label>' +
                                    '<input class="input" id="regLogin" name="login" type="text" autocomplete="username" placeholder="Придумайте логин" required>' +
                                    '<span class="field__hint">Латиница или цифры, минимум 3 символа.</span>' +
                                '</div>' +
                                '<div class="field">' +
                                    '<label for="regEmail">Email</label>' +
                                    '<input class="input" id="regEmail" name="email" type="email" autocomplete="email" placeholder="name@example.com" required>' +
                                '</div>' +
                                '<div class="field">' +
                                    '<label for="regPhone">Телефон</label>' +
                                    '<input class="input" id="regPhone" name="phone" type="tel" autocomplete="tel" placeholder="+7 (___) ___-__-__" required>' +
                                    '<span class="field__hint">Нужен для связи по заказу и доставке.</span>' +
                                '</div>' +
                                '<div class="field">' +
                                    '<label for="regPassword">Пароль</label>' +
                                    '<div class="password-field">' +
                                        '<input class="input" id="regPassword" name="password" type="password" autocomplete="new-password" placeholder="Минимум 6 символов" required>' +
                                        '<button type="button" class="password-field__toggle" id="regPasswordToggle" aria-label="Показать пароль">' + U.icon('eye') + '</button>' +
                                    '</div>' +
                                '</div>' +
                                '<div class="field">' +
                                    '<label for="regPassword2">Повторите пароль</label>' +
                                    '<input class="input" id="regPassword2" name="password2" type="password" autocomplete="new-password" placeholder="Повторите пароль" required>' +
                                '</div>' +
                                '<label class="checkbox" style="margin: 4px 0 14px;">' +
                                    '<input type="checkbox" id="regAgree" required>' +
                                    '<span>Я принимаю условия демонстрационного использования</span>' +
                                '</label>' +
                                '<button type="submit" class="btn btn--primary btn--block" id="registerSubmit">' +
                                    '<span class="btn-label">Зарегистрироваться</span>' +
                                '</button>' +
                            '</form>' +
                            '<p class="login__switch">Уже есть аккаунт? <a href="#/login">Войти</a></p>' +
                            '<p class="login__note">Демонстрационная версия: данные хранятся в браузере (localStorage). Для реальной эксплуатации требуется серверная регистрация и защита данных.</p>' +
                        '</div>' +
                    '</div>' +
                '</div>';

            const form = root.querySelector('#registerForm');
            const nameInput = root.querySelector('#regName');
            const loginInput = root.querySelector('#regLogin');
            const emailInput = root.querySelector('#regEmail');
            const phoneInput = root.querySelector('#regPhone');
            const passwordInput = root.querySelector('#regPassword');
            const password2Input = root.querySelector('#regPassword2');
            const agreeInput = root.querySelector('#regAgree');
            const submit = root.querySelector('#registerSubmit');
            const errorBox = root.querySelector('#registerError');
            const errorText = root.querySelector('#registerErrorText');
            const toggle = root.querySelector('#regPasswordToggle');

            function showError(message) {
                errorText.textContent = message;
                errorBox.classList.add('is-visible');
            }
            function hideError() { errorBox.classList.remove('is-visible'); }

            toggle.addEventListener('click', function () {
                const isPassword = passwordInput.type === 'password';
                passwordInput.type = isPassword ? 'text' : 'password';
                password2Input.type = isPassword ? 'text' : 'password';
                toggle.setAttribute('aria-label', isPassword ? 'Скрыть пароль' : 'Показать пароль');
            });

            [nameInput, loginInput, emailInput, phoneInput, passwordInput, password2Input, agreeInput].forEach(function (el) {
                el.addEventListener('input', hideError);
                el.addEventListener('change', hideError);
            });

            form.addEventListener('submit', async function (event) {
                event.preventDefault();
                hideError();

                const name = nameInput.value.trim();
                const login = loginInput.value.trim();
                const email = emailInput.value.trim();
                const phone = phoneInput.value.trim();
                const password = passwordInput.value;
                const password2 = password2Input.value;

                if (name.length < 2) { showError('Укажите имя и фамилию (минимум 2 символа).'); nameInput.focus(); return; }
                if (!/^[A-Za-z0-9._-]{3,30}$/.test(login)) { showError('Логин: 3–30 символов, латиница, цифры, точка, дефис или подчёркивание.'); loginInput.focus(); return; }
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showError('Введите корректный email.'); emailInput.focus(); return; }
                if (phone.replace(/\D/g, '').length < 10) { showError('Введите корректный номер телефона.'); phoneInput.focus(); return; }
                if (password.length < 6) { showError('Пароль должен содержать минимум 6 символов.'); passwordInput.focus(); return; }
                if (password !== password2) { showError('Пароли не совпадают.'); password2Input.focus(); return; }
                if (!agreeInput.checked) { showError('Нужно принять условия демонстрационного использования.'); return; }

                const exists = App.db.all('users').some(function (u) {
                    return String(u.login || '').toLowerCase() === login.toLowerCase();
                });
                if (exists) { showError('Этот логин уже занят. Выберите другой.'); loginInput.focus(); return; }

                submit.disabled = true;
                submit.innerHTML = '<span class="spinner spinner--light"></span><span>Создаём аккаунт…</span>';

                try {
                    const client = {
                        id: U.uid('cli'),
                        name: name,
                        phone: phone,
                        email: email,
                        addresses: [],
                        defaultAddress: '',
                        favorites: [],
                        note: 'Клиент зарегистрирован через личный кабинет',
                        createdAt: new Date().toISOString()
                    };
                    App.db.insert('clients', client);

                    const user = {
                        id: U.uid('usr'),
                        name: name,
                        login: login,
                        email: email,
                        phone: phone,
                        role: 'customer',
                        clientId: client.id,
                        active: true,
                        passwordHash: App.security.hashPassword(password),
                        permissions: App.constants.fullPermissions('none'),
                        createdAt: new Date().toISOString(),
                        lastLoginAt: null
                    };
                    App.db.insert('users', user);
                    await App.auth.login(login, password, true);
                    if (window.App && App.utils && App.utils.toast) App.utils.toast('Личный кабинет создан. Добро пожаловать!', 'success');
                    App.router.go('/cabinet', true);
                } catch (err) {
                    showError(err && err.message ? err.message : 'Не удалось создать аккаунт.');
                    submit.disabled = false;
                    submit.innerHTML = '<span class="btn-label">Зарегистрироваться</span>';
                }
            });

            setTimeout(function () { nameInput.focus(); }, 120);
        }
    };
})();
