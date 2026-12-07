/* =========================================================
   Страница входа
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};
    App.pages = App.pages || {};

    const U = App.utils;

    App.pages.login = {
        title: 'Вход в панель управления',
        render: function (root, ctx) {
            const auth = App.auth;

            if (auth.isAuthenticated()) {
                App.router.go('/dashboard', true);
                return;
            }

            document.title = 'Вход — TopChef';

            root.innerHTML =
                '<div class="login">' +
                    '<div class="login__brand">' +
                        '<div class="login__logo">' +
                            '<img src="../picture/logo.png" alt="TopChef">' +
                            '<div><strong>TopChef</strong><span>Панель управления</span></div>' +
                        '</div>' +
                        '<div class="login__brand-body">' +
                            '<h1>Всё о доставке<br><em>в одном окне</em></h1>' +
                            '<p>Заказы, меню, курьеры и отчёты. Управляйте операциями ресторана без лишних движений.</p>' +
                            '<div class="login__features">' +
                                '<span>' + U.icon('orders') + ' Заказы и статусы</span>' +
                                '<span>' + U.icon('truck') + ' Доставки</span>' +
                                '<span>' + U.icon('chart') + ' Отчёты</span>' +
                            '</div>' +
                        '</div>' +
                        '<div class="login__brand-foot">© ' + new Date().getFullYear() + ' TopChef. Доставка обедов и корпоративного питания.</div>' +
                    '</div>' +
                    '<div class="login__panel">' +
                        '<div class="login__panel-inner">' +
                            '<div class="login__eyebrow">' + U.icon('lock', 'icon--sm') + ' Авторизация</div>' +
                            '<h1 class="login__title">С возвращением</h1>' +
                            '<p class="login__sub">Войдите, чтобы продолжить работу с заказами и доставками.</p>' +
                            '<form class="login__form" id="loginForm" novalidate>' +
                                '<div class="login__error" id="loginError">' + U.icon('alert') +
                                    '<span id="loginErrorText">Неверный логин или пароль</span>' +
                                '</div>' +
                                '<div class="field">' +
                                    '<label for="loginInput">Логин</label>' +
                                    '<input class="input" id="loginInput" name="login" type="text" autocomplete="username" placeholder="Введите логин" required>' +
                                '</div>' +
                                '<div class="field">' +
                                    '<label for="passwordInput">Пароль</label>' +
                                    '<div class="password-field">' +
                                        '<input class="input" id="passwordInput" name="password" type="password" autocomplete="current-password" placeholder="Введите пароль" required>' +
                                        '<button type="button" class="password-field__toggle" id="passwordToggle" aria-label="Показать пароль">' + U.icon('eye') + '</button>' +
                                    '</div>' +
                                '</div>' +
                                '<div class="login__row">' +
                                    '<label class="checkbox"><input type="checkbox" id="rememberInput"> <span>Запомнить меня</span></label>' +
                                '</div>' +
                                '<button type="submit" class="btn btn--primary btn--block" id="loginSubmit">' +
                                    '<span class="btn-label">Войти</span>' +
                                '</button>' +
                            '</form>' +
                            '<div class="login__demo">' +
                                '<div class="login__demo-title">Демо-доступы</div>' +
                                '<div class="demo-list">' +
                                    '<button type="button" class="demo-account" data-login="admin" data-password="admin123">' +
                                        '<span><strong>Александр Петров</strong><span>Администратор · полный доступ</span></span>' +
                                        '<code>admin / admin123</code>' +
                                    '</button>' +
                                    '<button type="button" class="demo-account" data-login="manager" data-password="manager123">' +
                                        '<span><strong>Мария Смирнова</strong><span>Сотрудник · заказы и доставки</span></span>' +
                                        '<code>manager / manager123</code>' +
                                    '</button>' +
                                    '<button type="button" class="demo-account" data-login="operator" data-password="operator123">' +
                                        '<span><strong>Иван Кузнецов</strong><span>Сотрудник · только заказы</span></span>' +
                                        '<code>operator / operator123</code>' +
                                    '</button>' +
                                '</div>' +
                            '</div>' +
                            '<p class="login__switch">Нет аккаунта? <a href="#/register">Зарегистрироваться</a></p>' +
                            '<p class="login__note">Демонстрационная версия: данные хранятся в браузере (localStorage). ' +
                                'Не используйте реальные пароли — для промышленной эксплуатации требуется серверная авторизация.</p>' +
                        '</div>' +
                    '</div>' +
                '</div>';

            const form = root.querySelector('#loginForm');
            const loginInput = root.querySelector('#loginInput');
            const passwordInput = root.querySelector('#passwordInput');
            const rememberInput = root.querySelector('#rememberInput');
            const submit = root.querySelector('#loginSubmit');
            const errorBox = root.querySelector('#loginError');
            const errorText = root.querySelector('#loginErrorText');
            const toggle = root.querySelector('#passwordToggle');

            function showError(message) {
                errorText.textContent = message;
                errorBox.classList.add('is-visible');
            }

            function hideError() {
                errorBox.classList.remove('is-visible');
            }

            root.querySelectorAll('.demo-account').forEach(function (button) {
                button.addEventListener('click', function () {
                    loginInput.value = button.getAttribute('data-login');
                    passwordInput.value = button.getAttribute('data-password');
                    rememberInput.checked = true;
                    hideError();
                    loginInput.focus();
                });
            });

            toggle.addEventListener('click', function () {
                const isPassword = passwordInput.type === 'password';
                passwordInput.type = isPassword ? 'text' : 'password';
                toggle.innerHTML = U.icon(isPassword ? 'eye' : 'eye');
                toggle.setAttribute('aria-label', isPassword ? 'Скрыть пароль' : 'Показать пароль');
            });

            [loginInput, passwordInput].forEach(function (input) {
                input.addEventListener('input', hideError);
            });

            form.addEventListener('submit', async function (event) {
                event.preventDefault();
                hideError();

                if (!loginInput.value.trim() || !passwordInput.value) {
                    showError('Введите логин и пароль');
                    return;
                }

                submit.disabled = true;
                submit.innerHTML = '<span class="spinner spinner--light"></span><span>Проверяем…</span>';

                try {
                    await App.auth.login(loginInput.value, passwordInput.value, rememberInput.checked);
                    const next = ctx && ctx.query && ctx.query.next ? ctx.query.next : '/dashboard';
                    App.router.go(next.indexOf('/') === 0 ? next : '/dashboard', true);
                } catch (err) {
                    showError(err.message || 'Не удалось войти');
                    submit.disabled = false;
                    submit.innerHTML = '<span class="btn-label">Войти</span>';
                    passwordInput.select();
                }
            });

            setTimeout(function () { loginInput.focus(); }, 120);
        }
    };
})();
