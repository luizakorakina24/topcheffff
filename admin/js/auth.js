/* =========================================================
   Аутентификация, сессии и права доступа
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};
    const DB = App.db;
    const SESSION_KEY = 'topchef.admin.session';
    const SESSION_TTL_REMEMBER = 30 * 24 * 60 * 60 * 1000; // 30 дней
    const SESSION_TTL_SESSION = 8 * 60 * 60 * 1000;       // 8 часов
    const LEVELS = { none: 0, view: 1, edit: 2 };

    let failedAttempts = [];

    function readSession() {
        let raw = null;
        try { raw = window.sessionStorage.getItem(SESSION_KEY); } catch (e) { /* ignore */ }
        if (!raw) {
            try { raw = window.localStorage.getItem(SESSION_KEY); } catch (e) { /* ignore */ }
        }
        if (!raw) return null;
        try {
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.userId || !parsed.expiresAt) return null;
            if (Date.now() > parsed.expiresAt) {
                A.logout();
                return null;
            }
            return parsed;
        } catch (e) {
            return null;
        }
    }

    function writeSession(userId, remember) {
        A.logout();
        const ttl = remember ? SESSION_TTL_REMEMBER : SESSION_TTL_SESSION;
        const payload = JSON.stringify({
            userId: userId,
            createdAt: Date.now(),
            expiresAt: Date.now() + ttl
        });
        try {
            if (remember) window.localStorage.setItem(SESSION_KEY, payload);
            else window.sessionStorage.setItem(SESSION_KEY, payload);
        } catch (e) {
            /* localStorage может быть недоступен — сессия живёт до перезагрузки */
            window.__topchefSessionFallback = payload;
        }
    }

    const A = {};

    A.SESSION_KEY = SESSION_KEY;
    A.LEVELS = LEVELS;

    A.login = function (login, password, remember) {
        return new Promise(function (resolve, reject) {
            const now = Date.now();
            failedAttempts = failedAttempts.filter(function (t) { return now - t < 5 * 60000; });
            if (failedAttempts.length >= 5) {
                const wait = Math.ceil((5 * 60000 - (now - failedAttempts[0])) / 1000);
                reject(new Error('Слишком много попыток входа. Попробуйте через ' + wait + ' сек.'));
                return;
            }

            setTimeout(function () {
                const loginValue = String(login || '').trim().toLowerCase();
                const passwordValue = String(password || '');
                if (!loginValue || !passwordValue) {
                    reject(new Error('Введите логин и пароль'));
                    return;
                }

                const user = DB.all('users').find(function (u) {
                    return String(u.login || '').toLowerCase() === loginValue;
                });

                const hash = App.security.hashPassword(passwordValue);
                if (!user || user.passwordHash !== hash) {
                    failedAttempts.push(Date.now());
                    reject(new Error('Неверный логин или пароль'));
                    return;
                }

                if (user.active === false) {
                    reject(new Error('Учётная запись отключена. Обратитесь к администратору.'));
                    return;
                }

                user.lastLoginAt = new Date().toISOString();
                DB.save();
                writeSession(user.id, !!remember);
                failedAttempts = [];
                resolve(user);
            }, 320);
        });
    };

    A.logout = function () {
        try { window.sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
        try { window.localStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
        window.__topchefSessionFallback = null;
    };

    A.session = function () {
        const session = readSession();
        if (session) return session;
        if (window.__topchefSessionFallback) {
            try {
                const parsed = JSON.parse(window.__topchefSessionFallback);
                if (parsed && parsed.expiresAt > Date.now()) return parsed;
            } catch (e) { /* ignore */ }
        }
        return null;
    };

    A.currentUser = function () {
        const session = A.session();
        if (!session) return null;
        const user = DB.getUser(session.userId);
        if (!user || user.active === false) {
            A.logout();
            return null;
        }
        return user;
    };

    A.isAuthenticated = function () {
        return !!A.currentUser();
    };

    A.isAdmin = function () {
        const user = A.currentUser();
        return !!user && user.role === 'admin';
    };

    A.isCustomer = function () {
        const user = A.currentUser();
        return !!user && user.role === 'customer';
    };

    A.isStaff = function () {
        const user = A.currentUser();
        return !!user && user.role !== 'customer';
    };

    A.homePath = function (user) {
        const current = user || A.currentUser();
        return current && current.role === 'customer' ? '/cabinet' : '/dashboard';
    };

    A.permission = function (section) {
        const user = A.currentUser();
        if (!user) return 'none';
        if (user.role === 'admin') return 'edit';
        if (user.role === 'customer') return 'none';
        const perms = user.permissions || {};
        return LEVELS[perms[section]] !== undefined ? perms[section] : 'none';
    };

    A.can = function (section, level) {
        const required = level || 'view';
        const user = A.currentUser();
        if (!user) return false;
        if (user.role === 'admin') return true;
        if (user.role === 'customer') return false;
        if (section === 'users' || section === 'settings') return false;
        return (LEVELS[A.permission(section)] || 0) >= (LEVELS[required] || 1);
    };

    A.canEdit = function (section) {
        return A.can(section, 'edit');
    };

    A.roleLabel = function (user) {
        if (!user) return '';
        if (user.role === 'admin') return 'Администратор';
        if (user.role === 'customer') return 'Клиент';
        var login = String(user.login || '').toLowerCase();
        if (login === 'manager') return 'Менеджер';
        if (login === 'operator') return 'Оператор';
        if (user.role === 'employee') return 'Сотрудник';
        return user.role || '';
    };

    A.sectionsSummary = function (user) {
        if (!user) return '';
        if (user.role === 'customer') return 'Личный кабинет: заказы, история, избранное и адрес доставки';
        if (user.role === 'admin') return 'Полный доступ ко всем разделам';
        const labels = App.constants.SECTION_LABELS;
        const perms = user.permissions || {};
        const allowed = Object.keys(labels).filter(function (key) {
            return perms[key] === 'view' || perms[key] === 'edit';
        });
        if (!allowed.length) return 'Нет доступных разделов';
        return allowed.map(function (key) {
            return labels[key] + (perms[key] === 'edit' ? ' (изменение)' : ' (просмотр)');
        }).join(', ');
    };

    A.refreshSession = function () {
        // Продлевает сессию при активности (не более TTL от создания не трогаем).
        const session = readSession();
        if (!session) return;
        const user = DB.getUser(session.userId);
        if (!user || user.active === false) {
            A.logout();
            return;
        }
        const ttl = session.expiresAt - session.createdAt;
        if (Date.now() > session.expiresAt - ttl * 0.2) {
            session.expiresAt = Date.now() + ttl;
            const payload = JSON.stringify(session);
            try {
                if (window.localStorage.getItem(SESSION_KEY)) window.localStorage.setItem(SESSION_KEY, payload);
                else window.sessionStorage.setItem(SESSION_KEY, payload);
            } catch (e) { /* ignore */ }
        }
    };

    window.App.auth = A;
})();
