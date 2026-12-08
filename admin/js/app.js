/* =========================================================
   Точка входа: оболочка панели, маршруты и защита доступа
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};

    const U = App.utils;
    const DB = App.db;
    const auth = App.auth;
    const R = App.router;

    const NAV_GROUPS = [
      {
    title: 'Основное',
    items: [
        { key: 'dashboard', label: 'Обзор', icon: 'grid', path: '/dashboard' },
        { key: 'leads', label: 'Заявки', icon: 'inbox', path: '/leads', section: 'orders' }, 
        { key: 'orders', label: 'Заказы', icon: 'orders', path: '/orders', section: 'orders', badge: 'orders' },
        { key: 'deliveries', label: 'Доставки', icon: 'truck', path: '/deliveries', section: 'deliveries' }
    ]
},
        {
            title: 'Каталог',
            items: [
                { key: 'menu', label: 'Меню', icon: 'menu', path: '/menu', section: 'menu' },
                { key: 'statuses', label: 'Статусы заказов', icon: 'tag', path: '/statuses', section: 'statuses' }
            ]
        },
        {
            title: 'Клиенты',
            items: [
                { key: 'clients', label: 'Клиенты', icon: 'users', path: '/clients', section: 'clients' },
                { key: 'couriers', label: 'Курьеры', icon: 'bike', path: '/couriers', section: 'couriers' }
            ]
        },
        {
            title: 'Аналитика',
            items: [
                { key: 'reports', label: 'Отчёты', icon: 'chart', path: '/reports', section: 'reports' }
            ]
        },
        {
            title: 'Администрирование',
            items: [
                { key: 'users', label: 'Пользователи', icon: 'user-cog', path: '/users', adminOnly: true },
                { key: 'settings', label: 'Настройки', icon: 'sliders', path: '/settings', adminOnly: true }
            ]
        }
    ];

    const CUSTOMER_NAV_GROUPS = [
        {
            title: 'Личный кабинет',
            items: [
                { key: 'cabinet', label: 'Обзор', icon: 'grid', path: '/cabinet' },
                { key: 'profile', label: 'Профиль', icon: 'user', path: '/profile' },
                { key: 'cabinet-orders', label: 'Заказы', icon: 'orders', path: '/cabinet/orders', badge: 'orders' },
                { key: 'cabinet-history', label: 'История', icon: 'clock', path: '/cabinet/history' },
                { key: 'cabinet-favorites', label: 'Избранное', icon: 'heart', path: '/cabinet/favorites' },
                { key: 'cabinet-address', label: 'Адрес доставки', icon: 'pin', path: '/cabinet/address' }
            ]
        }
    ];

    let shellUserId = null;
    let meta = { label: 'Обзор', nav: 'dashboard' };

    function activeOrdersCount() {
        const user = auth.currentUser();
        if (user && user.role === 'customer') {
            const client = DB.getClientForUser(user);
            return client ? DB.customerActiveOrders(client.id).length : 0;
        }
        return DB.all('orders').filter(function (order) {
            const status = DB.getStatus(order.statusId);
            return status && !status.final;
        }).length;
    }

    function canSeeNavItem(item) {
        if (item.customerOnly) return auth.isCustomer();
        if (item.adminOnly) return auth.isAdmin();
        if (item.section) return auth.can(item.section, 'view');
        return true;
    }

    function navItemHtml(item) {
        return '<a class="sidebar__link" href="#' + item.path + '" data-nav="' + U.esc(item.key) + '">' +
            U.icon(item.icon) +
            '<span>' + U.esc(item.label) + '</span>' +
            (item.badge ? '<span class="sidebar__badge" data-nav-badge="' + U.esc(item.badge) + '">' +
                activeOrdersCount() + '</span>' : '') +
        '</a>';
    }

    function navHtml() {
        const groups = auth.isCustomer() ? CUSTOMER_NAV_GROUPS : NAV_GROUPS;
        return groups.map(function (group) {
            const items = group.items.filter(canSeeNavItem);
            if (!items.length) return '';
            return '<div class="sidebar__group">' +
                '<div class="sidebar__group-title">' + U.esc(group.title) + '</div>' +
                items.map(navItemHtml).join('') +
            '</div>';
        }).join('');
    }

    function teamRoleLabel(user) {
        if (!user) return '';
        if (user.role === 'admin') return 'Администратор';
        var login = String(user.login || '').toLowerCase();
        if (login === 'manager') return 'Менеджер';
        if (login === 'operator') return 'Оператор';
        if (user.role === 'employee') return 'Сотрудник';
        return user.role || '';
    }

    function teamHtml() {
        if (auth.isCustomer()) return '';
        var users = DB.all('users').filter(function (u) { return u && u.active !== false && u.role !== 'customer'; });
        if (!users.length) return '';
        // Показать трёх базовых пользователей первыми (admin, manager, operator), затем остальных
        var order = { admin: 0, manager: 1, operator: 2 };
        users.sort(function (a, b) {
            var oa = Object.prototype.hasOwnProperty.call(order, a.login) ? order[a.login] : 99;
            var ob = Object.prototype.hasOwnProperty.call(order, b.login) ? order[b.login] : 99;
            if (oa !== ob) return oa - ob;
            return String(a.name || '').localeCompare(String(b.name || ''), 'ru');
        });
        return '<div class="sidebar__team" data-team-block>' +
            '<div class="sidebar__group-title">Пользователи</div>' +
            '<div class="sidebar__team-list">' +
                users.map(function (u) {
                    return '<div class="sidebar__team-item" title="' + U.esc(u.name) + ' (' + U.esc(u.login) + ')">' +
                        '<span class="sidebar__team-dot" data-role="' + U.esc(u.role || '') + '" data-login="' + U.esc(u.login || '') + '"></span>' +
                        '<span class="sidebar__team-info">' +
                            '<span class="sidebar__team-name">' + U.esc(u.name) + '</span>' +
                            '<span class="sidebar__team-meta">' + U.esc(teamRoleLabel(u)) + ' · ' + U.esc(u.login) + '</span>' +
                        '</span>' +
                    '</div>';
                }).join('') +
            '</div>' +
        '</div>';
    }

    function shellHtml(user) {
        const settings = DB.getSettings();
        const isCustomer = user.role === 'customer';
        const homePath = auth.homePath(user);
        const dateLabel = new Date().toLocaleDateString('ru-RU', {
            weekday: 'short', day: 'numeric', month: 'long'
        });

        return '<div class="app">' +
            '<aside class="sidebar" aria-label="Боковое меню">' +
                '<a class="sidebar__brand" href="#' + homePath + '">' +
                    '<img src="../picture/logo.png" alt="TopChef" width="42" height="42">' +
                    '<div><strong>TopChef</strong><span>' + (isCustomer ? 'Личный кабинет' : 'Панель управления') + '</span></div>' +
                '</a>' +
                '<nav class="sidebar__nav">' + navHtml() + teamHtml() + '</nav>' +
                '<div class="sidebar__foot">' +
                    '<a class="sidebar__user" href="#/profile">' +
                        U.avatar(user.name, 'avatar--sm') +
                        '<span class="sidebar__user-info">' +
                            '<span class="sidebar__user-name" data-shell-user-name>' + U.esc(user.name) + '</span>' +
                            '<span class="sidebar__user-role" data-shell-user-role>' + U.esc(auth.roleLabel(user)) + '</span>' +
                        '</span>' +
                    '</a>' +
                    '<a class="sidebar__site" href="../index.html" target="_blank" rel="noopener">' +
                        U.icon('store') + ' На сайт</a>' +
                    '<button type="button" class="sidebar__logout" data-logout>' + U.icon('logout') + ' Выйти</button>' +
                '</div>' +
            '</aside>' +
            '<div class="sidebar-backdrop" id="sidebarBackdrop"></div>' +
            '<div class="main">' +
                '<header class="topbar">' +
                    '<button type="button" class="icon-btn topbar__burger" id="menuToggle" aria-label="Открыть меню">' +
                        U.icon('burger') + '</button>' +
                    '<div class="topbar__heading">' +
                        '<h1 id="topbarTitle">' + U.esc(meta.label) + '</h1>' +
                        '<p id="topbarSub">' + U.esc(settings.companyName + ' · ' + (isCustomer ? 'Личный кабинет' : settings.workHours)) + '</p>' +
                    '</div>' +
                    '<div class="topbar__right">' +
                        '<a class="btn btn--primary btn--sm topbar__site" href="../index.html" target="_blank" rel="noopener">' +
                            U.icon('store') + ' На сайт</a>' +
                        '<span class="topbar__date">' + U.icon('calendar') + ' ' + U.esc(dateLabel) + '</span>' +
                        '<a class="topbar__user" href="#/profile">' +
                            U.avatar(user.name, 'avatar--sm') +
                            '<span class="topbar__user-text">' +
                                '<span class="topbar__user-name" data-shell-user-name>' + U.esc(user.name) + '</span>' +
                                '<span class="topbar__user-role" data-shell-user-role>' + U.esc(auth.roleLabel(user)) + '</span>' +
                            '</span>' +
                        '</a>' +
                    '</div>' +
                '</header>' +
                '<main class="view" id="view"></main>' +
            '</div>' +
        '</div>';
    }

    function closeSidebar() {
        document.body.classList.remove('sidebar-open');
    }

    function bindShell() {
        const root = document.getElementById('app');
        const toggle = root.querySelector('#menuToggle');
        const backdrop = root.querySelector('#sidebarBackdrop');

        if (toggle) {
            toggle.addEventListener('click', function () {
                document.body.classList.toggle('sidebar-open');
            });
        }
        if (backdrop) {
            backdrop.addEventListener('click', closeSidebar);
        }
        root.querySelectorAll('.sidebar a[href^="#/"]').forEach(function (link) {
            link.addEventListener('click', closeSidebar);
        });
    }

    function ensureShell(user) {
        if (shellUserId === user.id && document.getElementById('view')) return;

        shellUserId = user.id;
        const root = document.getElementById('app');
        root.innerHTML = shellHtml(user);
        bindShell();
    }

    function updateChrome() {
        if (!shellUserId) return;
        const user = auth.currentUser();
        if (!user) return;

        document.querySelectorAll('[data-shell-user-name]').forEach(function (el) {
            el.textContent = user.name;
        });
        document.querySelectorAll('[data-shell-user-role]').forEach(function (el) {
            el.textContent = auth.roleLabel(user);
        });
        document.querySelectorAll('.sidebar__user .avatar, .topbar__user .avatar').forEach(function (el) {
            el.textContent = U.initials(user.name);
        });

        const title = document.getElementById('topbarTitle');
        if (title) title.textContent = meta.label;

        const sub = document.getElementById('topbarSub');
        if (sub) {
            const settings = DB.getSettings();
            const isCustomer = user.role === 'customer';
            sub.textContent = settings.companyName + ' · ' + (isCustomer ? 'Личный кабинет' : settings.workHours);
        }

        document.querySelectorAll('[data-nav]').forEach(function (link) {
            link.classList.toggle('is-active', link.getAttribute('data-nav') === meta.nav);
        });

        const badge = document.querySelector('[data-nav-badge="orders"]');
        if (badge) {
            const count = activeOrdersCount();
            badge.textContent = String(count);
            badge.style.display = count === 0 ? 'none' : '';
        }

        const teamBlock = document.querySelector('[data-team-block]');
        if (teamBlock) {
            const tmp = document.createElement('div');
            tmp.innerHTML = teamHtml();
            const fresh = tmp.firstElementChild;
            if (fresh) teamBlock.replaceWith(fresh);
        }
    }

    App.refreshChrome = updateChrome;

    function closeOpenModals() {
        document.body.classList.remove('modal-open');
        const overlays = document.querySelectorAll('.modal-overlay');
        overlays.forEach(function (overlay) { overlay.remove(); });
    }

    function redirectToLogin(parsed) {
        let next = '';
        if (parsed && parsed.path) {
            next = R.build(parsed.path, parsed.query);
            if (next === '/dashboard') next = '';
        }
        R.go(R.build('/login', next ? { next: next } : null), true);
    }

    function renderPublicPage(pageName, ctx) {
        shellUserId = null;
        meta = { label: pageName === 'register' ? 'Регистрация' : 'Вход', nav: '' };
        closeSidebar();
        document.body.classList.remove('modal-open');
        const root = document.getElementById('app');
        root.innerHTML = '';
        const page = App.pages[pageName];
        if (page && typeof page.render === 'function') {
            page.render(root, ctx);
        } else {
            App.pages.login.render(root, ctx);
        }
    }

    function renderLogin(ctx) {
        renderPublicPage('login', ctx);
    }

    function renderForbidden(label) {
        meta = { label: 'Доступ ограничен', nav: '' };
        updateChrome();
        document.title = 'Доступ ограничен — TopChef';

        const view = document.getElementById('view');
        if (!view) return;
        view.innerHTML =
            '<div class="forbidden">' +
                '<div class="forbidden__code">403</div>' +
                '<h2>Доступ ограничен</h2>' +
                '<p>У вашей учётной записи нет доступа к разделу «' + U.esc(label || 'этот раздел') + '». ' +
                    'Обратитесь к администратору, если доступ необходим.</p>' +
                '<a class="btn btn--primary" href="#' + auth.homePath() + '">' + U.icon('grid') + ' На главную</a>' +
            '</div>';
    }

    function renderNotFound() {
        meta = { label: 'Страница не найдена', nav: '' };
        updateChrome();
        document.title = 'Страница не найдена — TopChef';

        const view = document.getElementById('view');
        if (!view) return;
        view.innerHTML =
            '<div class="forbidden">' +
                '<div class="forbidden__code">404</div>' +
                '<h2>Страница не найдена</h2>' +
                '<p>Такой страницы в панели управления нет. Проверьте адрес или вернитесь на главную.</p>' +
                '<a class="btn btn--primary" href="#' + auth.homePath() + '">' + U.icon('grid') + ' На главную</a>' +
            '</div>';
    }

    function renderRoute() {
        closeOpenModals();

        const parsed = R.parse();
        const match = R.resolve(parsed.path);
        const ctx = {
            path: parsed.path,
            query: parsed.query || {},
            params: match ? match.params : {}
        };

        if (!match) {
            const user = auth.currentUser();
            if (!user) {
                redirectToLogin(parsed);
                return;
            }
            ensureShell(user);
            renderNotFound();
            return;
        }

        const route = match.route.options || {};

        if (route.public) {
            if ((route.page === 'login' || route.page === 'register') && auth.isAuthenticated()) {
                R.go(auth.homePath(), true);
                return;
            }
            renderPublicPage(route.page, ctx);
            return;
        }

        const user = auth.currentUser();
        if (!user) {
            redirectToLogin(parsed);
            return;
        }

        auth.refreshSession();

        if (route.staffOnly && !auth.isStaff()) {
            R.go('/cabinet', true);
            return;
        }
        if (route.clientOnly && !auth.isCustomer()) {
            R.go(auth.homePath(user), true);
            return;
        }

        ensureShell(user);

        if (route.adminOnly && !auth.isAdmin()) {
            renderForbidden(route.label || 'Администрирование');
            return;
        }
        if (route.section && !auth.can(route.section, 'view')) {
            renderForbidden(route.label || route.section);
            return;
        }

        const page = App.pages[route.page];
        if (!page) {
            renderNotFound();
            return;
        }

        meta = {
            label: route.label || page.title || 'Панель управления',
            nav: route.nav || route.page
        };
        document.title = meta.label + ' — TopChef';
        updateChrome();
        page.render(document.getElementById('view'), ctx);
    }

    function registerRoutes() {
        R.add('/login', { page: 'login', public: true, label: 'Вход' });
        R.add('/register', { page: 'register', public: true, label: 'Регистрация' });

        R.add('/dashboard', { page: 'dashboard', label: 'Обзор', nav: 'dashboard', staffOnly: true });

        R.add('/orders', { page: 'orders', label: 'Заказы', section: 'orders', nav: 'orders', staffOnly: true });
        R.add('/orders/:id', { page: 'orders', label: 'Заказ', section: 'orders', nav: 'orders', staffOnly: true });

        R.add('/deliveries', { page: 'deliveries', label: 'Доставки', section: 'deliveries', nav: 'deliveries', staffOnly: true });

        R.add('/menu', { page: 'menu', label: 'Меню', section: 'menu', nav: 'menu', staffOnly: true });

        R.add('/statuses', { page: 'statuses', label: 'Статусы заказов', section: 'statuses', nav: 'statuses', staffOnly: true });

        R.add('/clients', { page: 'clients', label: 'Клиенты', section: 'clients', nav: 'clients', staffOnly: true });
        R.add('/clients/:id', { page: 'clients', label: 'Клиент', section: 'clients', nav: 'clients', staffOnly: true });

        R.add('/couriers', { page: 'couriers', label: 'Курьеры', section: 'couriers', nav: 'couriers', staffOnly: true });
        R.add('/couriers/:id', { page: 'couriers', label: 'Курьер', section: 'couriers', nav: 'couriers', staffOnly: true });

        R.add('/reports', { page: 'reports', label: 'Отчёты', section: 'reports', nav: 'reports', staffOnly: true });

        R.add('/users', { page: 'users', label: 'Пользователи', adminOnly: true, nav: 'users', staffOnly: true });
        R.add('/settings', { page: 'settings', label: 'Настройки', adminOnly: true, nav: 'settings', staffOnly: true });

        R.add('/profile', { page: 'profile', label: 'Профиль', nav: 'profile' });

        R.add('/cabinet', { page: 'cabinet', label: 'Личный кабинет', nav: 'cabinet', clientOnly: true });
        R.add('/cabinet/orders', { page: 'cabinet', label: 'Мои заказы', nav: 'cabinet-orders', clientOnly: true });
        R.add('/cabinet/new-order', { page: 'cabinet', label: 'Новый заказ', nav: 'cabinet-orders', clientOnly: true });
        R.add('/cabinet/history', { page: 'cabinet', label: 'История заказов', nav: 'cabinet-history', clientOnly: true });
        R.add('/cabinet/favorites', { page: 'cabinet', label: 'Избранное', nav: 'cabinet-favorites', clientOnly: true });
        R.add('/cabinet/address', { page: 'cabinet', label: 'Адрес доставки', nav: 'cabinet-address', clientOnly: true });
        R.add('/leads', { page: 'leads', label: 'Заявки', section: 'orders', nav: 'leads', staffOnly: true });
    }

    function bindGlobal() {
        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape') closeSidebar();
        });

        const root = document.getElementById('app');
        root.addEventListener('click', function (event) {
            const trigger = event.target.closest ? event.target.closest('[data-logout]') : null;
            if (!trigger) return;
            event.preventDefault();
            auth.logout();
            R.go('/login', true);
        });

        window.addEventListener('db:changed', function () {
            if (shellUserId) updateChrome();
        });
    }

    function boot() {
        const root = document.getElementById('app');

        try {
            DB.load();
        } catch (err) {
            if (root) {
                root.innerHTML = '<div class="forbidden" style="min-height:100vh">' +
                    '<div class="forbidden__code">!</div>' +
                    '<h2>Не удалось загрузить данные</h2>' +
                    '<p>' + U.esc(err && err.message ? err.message : 'Проверьте настройки браузера и обновите страницу.') + '</p>' +
                    '<button type="button" class="btn btn--primary" onclick="location.reload()">Обновить</button>' +
                '</div>';
            }
            return;
        }

        registerRoutes();
        bindGlobal();
        R.start(renderRoute);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
