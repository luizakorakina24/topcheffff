/* =========================================================
   Настройки и обслуживание демо-данных (только администратор)
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};
    App.pages = App.pages || {};

    const U = App.utils;
    const DB = App.db;

    function storageSize() {
        try {
            const raw = window.localStorage.getItem(DB.KEY) || '';
            return (new Blob([raw]).size / 1024).toFixed(1) + ' КБ';
        } catch (e) {
            return '—';
        }
    }

    App.pages.settings = {
        title: 'Настройки',
        render: function (root, ctx) {
            const settings = DB.getSettings();
            const user = App.auth.currentUser();
            if (!user) {
                App.router.go('/login', true);
                return;
            }

            let html = '';

            html +=
                '<div class="page-head">' +
                    '<div><p class="page-head__eyebrow">Администрирование</p><h2>Настройки</h2>' +
                        '<p class="page-head__sub">Параметры ресторана и доставки</p></div>' +
                    '<div class="page-head__actions">' +
                        '<button type="submit" form="settingsForm" class="btn btn--primary">' + U.icon('check') + ' Сохранить</button>' +
                    '</div>' +
                '</div>';

            html +=
                '<div class="grid grid--sidebar">' +
                    '<div class="card">' +
                        '<div class="card__head"><div><h3>Основные параметры</h3><p>Используются в панели и документах</p></div></div>' +
                        '<div class="card__body">' +
                            '<form id="settingsForm" class="form-grid" novalidate>' +
                                '<div class="field"><label for="setCompany">Название компании</label>' +
                                    '<input class="input" id="setCompany" name="companyName" value="' + U.esc(settings.companyName) + '" required></div>' +
                                '<div class="field"><label for="setPhone">Телефон</label>' +
                                    '<input class="input" id="setPhone" name="phone" value="' + U.esc(settings.phone) + '"></div>' +
                                '<div class="field"><label for="setEmail">Email</label>' +
                                    '<input class="input" id="setEmail" name="email" type="email" value="' + U.esc(settings.email) + '"></div>' +
                                '<div class="field"><label for="setAddress">Адрес</label>' +
                                    '<input class="input" id="setAddress" name="address" value="' + U.esc(settings.address) + '"></div>' +
                                '<div class="field"><label for="setCurrency">Валюта</label>' +
                                    '<input class="input" id="setCurrency" name="currency" value="' + U.esc(settings.currency) + '" maxlength="5"></div>' +
                                '<div class="field"><label for="setTimezone">Часовой пояс</label>' +
                                    '<input class="input" id="setTimezone" name="timezone" value="' + U.esc(settings.timezone) + '" placeholder="Europe/Moscow"></div>' +
                                '<div class="field"><label for="setDeliveryFee">Стоимость доставки</label>' +
                                    '<input class="input" id="setDeliveryFee" name="deliveryFee" type="number" min="0" step="10" value="' + U.esc(settings.deliveryFee) + '"></div>' +
                                '<div class="field"><label for="setMinOrder">Минимальный заказ</label>' +
                                    '<input class="input" id="setMinOrder" name="minOrder" type="number" min="0" step="10" value="' + U.esc(settings.minOrder) + '"></div>' +
                                '<div class="field"><label for="setWorkHours">Часы работы</label>' +
                                    '<input class="input" id="setWorkHours" name="workHours" value="' + U.esc(settings.workHours) + '" placeholder="09:00–21:00"></div>' +
                                '<div class="field field--full"><label for="setDescription">Описание</label>' +
                                    '<textarea class="textarea" id="setDescription" name="description" rows="3">' + U.esc(settings.description) + '</textarea></div>' +
                            '</form>' +
                        '</div>' +
                        '<div class="card__foot">' +
                            '<span class="text-sm text-muted">Изменения применяются сразу после сохранения</span>' +
                            '<button type="submit" form="settingsForm" class="btn btn--primary">' + U.icon('check') + ' Сохранить</button>' +
                        '</div>' +
                    '</div>' +
                    '<aside class="stack">' +
                        '<div class="card">' +
                            '<div class="card__head"><div><h3>Демо-данные</h3><p>Хранятся в браузере</p></div></div>' +
                            '<div class="card__body">' +
                                '<div class="stat-line"><span>Заказов</span><b>' + DB.all('orders').length + '</b></div>' +
                                '<div class="stat-line"><span>Доставок</span><b>' + DB.all('deliveries').length + '</b></div>' +
                                '<div class="stat-line"><span>Клиентов</span><b>' + DB.all('clients').length + '</b></div>' +
                                '<div class="stat-line"><span>Курьеров</span><b>' + DB.all('couriers').length + '</b></div>' +
                                '<div class="stat-line"><span>Блюд</span><b>' + DB.all('dishes').length + '</b></div>' +
                                '<div class="stat-line"><span>Занято в браузере</span><b>' + storageSize() + '</b></div>' +
                                '<div class="alert alert--warning mt-12">' + U.icon('alert') +
                                    '<div>Это демонстрационная панель: данные и пароли хранятся в localStorage браузера. ' +
                                    'Для реальной работы требуется серверная авторизация и база данных.</div></div>' +
                            '</div>' +
                        '</div>' +
                        '<div class="card">' +
                            '<div class="card__head"><div><h3>Резервная копия</h3><p>Экспорт и импорт JSON</p></div></div>' +
                            '<div class="card__body stack" style="gap:10px">' +
                                '<button type="button" class="btn btn--ghost btn--block" id="exportBackup">' + U.icon('download') + ' Скачать резервную копию</button>' +
                                '<button type="button" class="btn btn--ghost btn--block" id="importBackupBtn">' + U.icon('refresh') + ' Загрузить из файла</button>' +
                                '<input type="file" id="importBackupFile" accept="application/json,.json" style="display:none">' +
                                '<p class="text-sm text-muted">Импорт заменит текущие данные содержимым файла.</p>' +
                            '</div>' +
                        '</div>' +
                        '<div class="card">' +
                            '<div class="card__head"><div><h3>Сброс данных</h3><p>Необратимое действие</p></div></div>' +
                            '<div class="card__body">' +
                                '<p class="text-sm text-muted mb-12">Вернуть демонстрационные заказы, клиентов, курьеров и настройки к исходному состоянию.</p>' +
                                '<button type="button" class="btn btn--danger-ghost btn--block" id="resetDemo">' + U.icon('trash') + ' Сбросить демо-данные</button>' +
                            '</div>' +
                        '</div>' +
                        '<div class="card card--pad">' +
                            '<p class="text-sm text-muted">Вы вошли как <strong>' + U.esc(user.name) + '</strong> (' + U.esc(user.login) + '), роль: ' +
                                U.esc(App.auth.roleLabel(user)) + '.</p>' +
                        '</div>' +
                    '</aside>' +
                '</div>';

            root.innerHTML = html;

            const form = root.querySelector('#settingsForm');

            const save = function () {
                if (!form.reportValidity()) return;
                if (!form.elements.companyName.value.trim()) {
                    U.toast('Укажите название компании', 'error');
                    return;
                }
                DB.saveSettings({
                    companyName: form.elements.companyName.value.trim(),
                    phone: form.elements.phone.value.trim(),
                    email: form.elements.email.value.trim(),
                    address: form.elements.address.value.trim(),
                    currency: form.elements.currency.value.trim() || '₽',
                    timezone: form.elements.timezone.value.trim(),
                    deliveryFee: Number(form.elements.deliveryFee.value) || 0,
                    minOrder: Number(form.elements.minOrder.value) || 0,
                    workHours: form.elements.workHours.value.trim(),
                    description: form.elements.description.value.trim()
                });
                U.toast('Настройки сохранены', 'success');
                App.pages.settings.render(root, ctx);
            };

            form.addEventListener('submit', function (event) {
                event.preventDefault();
                save();
            });
            root.querySelectorAll('button[type="submit"][form="settingsForm"]').forEach(function (button) {
                button.addEventListener('click', function (event) {
                    event.preventDefault();
                    save();
                });
            });

            root.querySelector('#exportBackup').addEventListener('click', function () {
                U.download('topchef_backup_' + U.exportTimestamp() + '.json', DB.exportBackup(), 'application/json;charset=utf-8');
                U.toast('Резервная копия скачана', 'success');
            });

            const fileInput = root.querySelector('#importBackupFile');
            root.querySelector('#importBackupBtn').addEventListener('click', function () { fileInput.click(); });
            fileInput.addEventListener('change', function () {
                const file = fileInput.files && fileInput.files[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = function () {
                    try {
                        DB.importBackup(String(reader.result));
                        const current = App.auth.currentUser();
                        if (!current) {
                            U.toast('Данные импортированы. Войдите в учётную запись из резервной копии.', 'info');
                            App.router.go('/login', true);
                            return;
                        }
                        U.toast('Данные импортированы', 'success');
                        App.pages.settings.render(root, ctx);
                    } catch (err) {
                        U.toast(err.message || 'Не удалось импортировать данные', 'error');
                    }
                };
                reader.onerror = function () { U.toast('Не удалось прочитать файл', 'error'); };
                reader.readAsText(file);
                fileInput.value = '';
            });

            root.querySelector('#resetDemo').addEventListener('click', async function () {
                const ok = await U.confirm({
                    title: 'Сбросить демо-данные',
                    message: 'Все изменения (заказы, меню, клиенты, курьеры, пользователи, настройки) будут заменены исходными демонстрационными данными. Продолжить?',
                    confirmText: 'Сбросить',
                    danger: true
                });
                if (!ok) return;
                DB.resetDemo();
                U.toast('Демо-данные восстановлены', 'success');
                App.router.go('/dashboard', true);
            });
        }
    };
})();
