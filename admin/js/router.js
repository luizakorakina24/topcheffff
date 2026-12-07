/* =========================================================
   Хеш-роутер (работает на GitHub Pages без сервера)
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};
    const R = {};
    R.routes = [];

    R.add = function (pattern, options) {
        const segments = pattern.split('/').filter(Boolean);
        R.routes.push({
            pattern: pattern,
            segments: segments,
            options: options || {}
        });
        return R;
    };

    R.parse = function () {
        let hash = window.location.hash || '';
        hash = hash.replace(/^#/, '');
        if (!hash) hash = '/dashboard';

        const questionIndex = hash.indexOf('?');
        let path = questionIndex === -1 ? hash : hash.slice(0, questionIndex);
        const queryString = questionIndex === -1 ? '' : hash.slice(questionIndex + 1);
        if (path.charAt(0) !== '/') path = '/' + path;
        if (path.length > 1 && path.charAt(path.length - 1) === '/') path = path.slice(0, -1);

        const query = {};
        new URLSearchParams(queryString).forEach(function (value, key) {
            query[key] = value;
        });

        return { path: path, query: query };
    };

    R.resolve = function (path) {
        const parts = path.split('/').filter(Boolean);

        for (let i = 0; i < R.routes.length; i++) {
            const route = R.routes[i];
            if (route.segments.length !== parts.length) continue;

            const params = {};
            let matched = true;

            for (let j = 0; j < route.segments.length; j++) {
                const segment = route.segments[j];
                if (segment.charAt(0) === ':') {
                    params[segment.slice(1)] = decodeURIComponent(parts[j]);
                } else if (segment !== parts[j]) {
                    matched = false;
                    break;
                }
            }

            if (matched) {
                return { route: route, params: params };
            }
        }

        return null;
    };

    R.go = function (path, replace) {
        const target = '#' + path;
        if (replace) {
            window.history.replaceState(null, '', target);
            R.notify();
        } else if (window.location.hash !== target) {
            window.location.hash = path;
        } else {
            R.notify();
        }
    };

    R.notify = function () {
        if (typeof R.onChange === 'function') R.onChange();
    };

    R.start = function (onChange) {
        R.onChange = onChange;
        window.addEventListener('hashchange', function () {
            if (typeof R.onChange === 'function') R.onChange();
        });
        if (typeof R.onChange === 'function') R.onChange();
    };

    R.build = function (path, query) {
        if (!query) return path;
        const params = new URLSearchParams();
        Object.keys(query).forEach(function (key) {
            const value = query[key];
            if (value !== undefined && value !== null && value !== '') params.set(key, value);
        });
        const qs = params.toString();
        return qs ? path + '?' + qs : path;
    };

    window.App.router = R;
})();
