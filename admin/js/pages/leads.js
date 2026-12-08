/* =========================================================
   Заявки с сайта (из базы данных Laravel)
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};
    App.pages = App.pages || {};

    const U = App.utils;

    // Адрес API Laravel
    const API_URL = 'http://127.0.0.1:8000/api/leads';

    const state = {
        leads: [],
        loading: true,
        error: null
    };

    async function fetchLeads() {
        state.loading = true;
        state.error = null;
        try {
            const response = await fetch(API_URL);
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const result = await response.json();
            state.leads = result.data || [];
        } catch (err) {
            console.error('Ошибка загрузки заявок:', err);
            state.error = 'Не удалось загрузить заявки. Проверьте, запущен ли Laravel.';
        } finally {
            state.loading = false;
        }
    }

    function renderList(root, ctx) {
        // Если данные ещё не загружены, показываем "Загрузка..." и запускаем запрос
        if (state.loading && !state.leads.length) {
            root.innerHTML = '<div class="page-head"><div><h2>Заявки с сайта</h2></div></div>' +
                '<div class="card" style="padding: 40px; text-align: center;">Загрузка...</div>';
            
            fetchLeads().then(() => App.pages.leads.render(root, ctx));
            return;
        }

        // Если была ошибка
        if (state.error) {
            root.innerHTML = '<div class="page-head"><div><h2>Заявки с сайта</h2></div></div>' +
                '<div class="card" style="padding: 40px; text-align: center; color: red;">' + state.error + '</div>';
            return;
        }

        let html = '';

        // Шапка страницы
        html +=
            '<div class="page-head">' +
                '<div><p class="page-head__eyebrow">Операции</p><h2>Заявки с сайта</h2>' +
                    '<p class="page-head__sub">Всего заявок: ' + state.leads.length + '</p></div>' +
                '<div class="page-head__actions">' +
                    '<button type="button" class="btn btn--ghost" id="refreshLeads">Обновить</button>' +
                '</div>' +
            '</div>';

        // Таблица
        html +=
            '<div class="card">' +
                '<div class="table-wrap">' +
                    '<table class="table">' +
                        '<thead><tr>' +
                            '<th>ID</th><th>Имя</th><th>Телефон</th><th>Комментарий</th><th>Дата</th>' +
                        '</tr></thead>' +
                        '<tbody>';

                if (state.leads.length) {
            state.leads.forEach(function (lead) {
                const date = new Date(lead.created_at).toLocaleString('ru-RU');
                html +=
                    '<tr>' +
                        '<td>#' + (lead.id || '') + '</td>' +
                        '<td><span class="cell-title">' + (lead.name || '—') + '</span></td>' +
                        '<td>' + (lead.phone || '—') + '</td>' +
                        '<td>' + (lead.comment || '—') + '</td>' +
                        '<td>' + date + '</td>' +
                    '</tr>';
            });
        } else {
            html += '<tr><td colspan="5" style="text-align: center; padding: 20px;">Заявок пока нет.</td></tr>';
        }

        html +=
                        '</tbody>' +
                    '</table>' +
                '</div>' +
            '</div>';

        root.innerHTML = html;

        // Обработчик кнопки "Обновить"
        const refreshBtn = root.querySelector('#refreshLeads');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', function () {
                state.leads = []; // сбрасываем кэш
                App.pages.leads.render(root, ctx); // перерисовываем (запустится fetchLeads)
            });
        }
    }

    App.pages.leads = {
        title: 'Заявки',
        render: function (root, ctx) {
            document.title = 'Заявки — TopChef';
            renderList(root, ctx);
        }
    };
})();