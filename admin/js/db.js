/* =========================================================
   Слой данных: демо-база в localStorage + бизнес-логика
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};
    const U = App.utils;
    const DB_KEY = 'topchef.admin.db.v1';
    const DB_VERSION = 5;

    /* ---------- Демо-хеш пароля (НЕ для продакшена) ---------- */

    function cyrb53(str, seed) {
        let h1 = 0xdeadbeef ^ (seed || 0);
        let h2 = 0x41c6ce57 ^ (seed || 0);
        for (let i = 0; i < str.length; i++) {
            const ch = str.charCodeAt(i);
            h1 = Math.imul(h1 ^ ch, 2654435761);
            h2 = Math.imul(h2 ^ ch, 1597334677);
        }
        h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
        h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
        return 4294967296 * (2097151 & h2) + (h1 >>> 0);
    }

    App.security = {
        hashPassword: function (password) {
            const value = String(password || '');
            return cyrb53('topchef::' + value, 7).toString(36) + '-' + cyrb53(value + '::admin', 31).toString(36);
        }
    };

    /* ---------- Генератор демо-данных ---------- */

    function mulberry32(seed) {
        let a = seed >>> 0;
        return function () {
            a |= 0;
            a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    const ALL_SECTIONS = ['orders', 'deliveries', 'clients', 'couriers', 'menu', 'statuses', 'reports'];

    function fullPermissions(level) {
        const result = {};
        ALL_SECTIONS.forEach(function (section) { result[section] = level || 'edit'; });
        return result;
    }

    function buildSeed() {
        const now = new Date();
        const rnd = mulberry32(20251207);

        function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
        function randInt(min, max) { return min + Math.floor(rnd() * (max - min + 1)); }
        function weighted(pairs) {
            const total = pairs.reduce(function (s, p) { return s + p[1]; }, 0);
            let r = rnd() * total;
            for (let i = 0; i < pairs.length; i++) {
                r -= pairs[i][1];
                if (r <= 0) return pairs[i][0];
            }
            return pairs[0][0];
        }
        function iso(date) { return date.toISOString(); }
        function daysAgo(n) {
            const d = new Date(now);
            d.setDate(d.getDate() - n);
            return d;
        }

        const statuses = [
            { id: 'st_new', name: 'Новый', code: 'new', color: '#14AFBF', order: 1, final: false, system: true },
            { id: 'st_work', name: 'В работе', code: 'in_progress', color: '#EDC000', order: 2, final: false, system: true },
            { id: 'st_cook', name: 'Готовится', code: 'cooking', color: '#F59E0B', order: 3, final: false, system: true },
            { id: 'st_deliv', name: 'В доставке', code: 'delivering', color: '#5A5FE0', order: 4, final: false, system: true },
            { id: 'st_done', name: 'Доставлен', code: 'delivered', color: '#2E7D32', order: 5, final: true, system: true },
            { id: 'st_cancel', name: 'Отменён', code: 'cancelled', color: '#E53935', order: 6, final: true, system: true }
        ];

        const deliveryStatuses = [
            { code: 'waiting', name: 'Ожидает курьера', color: '#9CA3AF' },
            { code: 'assigned', name: 'Курьер назначен', color: '#14AFBF' },
            { code: 'on_way', name: 'В пути', color: '#5A5FE0' },
            { code: 'delivered', name: 'Доставлена', color: '#2E7D32' },
            { code: 'cancelled', name: 'Отменена', color: '#E53935' }
        ];

        const categories = ['Салаты', 'Супы', 'Горячее', 'Десерты', 'Напитки'];

        const dishes = [
            { id: 'dish_1', name: 'Салат «Цезарь»', description: 'Куриная грудка, романо, пармезан, гренки, соус цезарь', price: 390, category: 'Салаты', image: '../picture/salati.png', available: true },
            { id: 'dish_2', name: 'Греческий салат', description: 'Огурец, томаты, перец, фета, оливки, оливковое масло', price: 340, category: 'Салаты', image: '../picture/salati.png', available: true },
            { id: 'dish_3', name: 'Суп грибной', description: 'Шампиньоны, сливки, картофель, зелень', price: 340, category: 'Супы', image: '../picture/soup-with-mushrooms-e1548054125974.webp', available: true },
            { id: 'dish_4', name: 'Борщ с говядиной', description: 'Насыщенный бульон, свекла, капуста, сметана', price: 360, category: 'Супы', image: '../picture/soup-with-mushrooms-e1548054125974.webp', available: true },
            { id: 'dish_5', name: 'Стейк из мраморной говядины', description: 'Стейк прожарки medium, перечный соус, овощи гриль', price: 890, category: 'Горячее', image: '../picture/44686-mramornyy-striployn-gril-pod-dyukselskim-sousom.webp', available: true },
            { id: 'dish_6', name: 'Паста с курицей', description: 'Спагетти, куриное филе, сливочный соус, пармезан', price: 490, category: 'Горячее', image: '../picture/delicious-pasta-plate.webp', available: true },
            { id: 'dish_7', name: 'Плов с бараниной', description: 'Рис девзира, баранина, морковь, специи', price: 450, category: 'Горячее', image: '../picture/scooping-the-food-41969-53-1.webp', available: true },
            { id: 'dish_8', name: 'Куриное филе гриль', description: 'Филе на гриле, овощной гарнир, соус демиглас', price: 430, category: 'Горячее', image: '../picture/44686-mramornyy-striployn-gril-pod-dyukselskim-sousom.webp', available: true },
            { id: 'dish_9', name: 'Чизкейк', description: 'Классический чизкейк на песочной основе', price: 290, category: 'Десерты', image: '../picture/chizkeyk.jpg', available: true },
            { id: 'dish_10', name: 'Эклер с заварным кремом', description: 'Нежное заварное тесто и крем ваниль', price: 190, category: 'Десерты', image: '../picture/ecler.jpg', available: true },
            { id: 'dish_11', name: 'Круассан с маслом', description: 'Слоёный круассан, сливочное масло, джем', price: 160, category: 'Десерты', image: '../picture/kruasan.jpg', available: true },
            { id: 'dish_12', name: 'Морс клюквенный', description: 'Домашний морс из клюквы, 0,4 л', price: 150, category: 'Напитки', image: '../picture/komp-obed.svg', available: true },
            { id: 'dish_13', name: 'Компот из яблок', description: 'Компот из свежих яблок, 0,4 л', price: 140, category: 'Напитки', image: '', available: false },
            { id: 'dish_14', name: 'Сырники со сметаной', description: 'Творожные сырники, сметана, ягодный соус', price: 260, category: 'Десерты', image: '../picture/chizkeyk.jpg', available: true }
        ];

        const clientNames = [
            ['Елена Соколова', '+7 918 100-10-10', 'sokolova@mail.ru'],
            ['Дмитрий Орлов', '+7 918 101-20-20', 'orlov.d@yandex.ru'],
            ['ООО «Вектор»', '+7 861 200-30-30', 'office@vektor.ru'],
            ['Анна Морозова', '+7 918 102-40-40', 'morozova.a@gmail.com'],
            ['Сергей Волков', '+7 918 103-50-50', 'volkov@mail.ru'],
            ['ООО «СтройМонтаж»', '+7 861 201-60-60', 'info@stroymontazh.ru'],
            ['Ольга Кузнецова', '+7 918 104-70-70', 'olga.k@mail.ru'],
            ['Павел Лебедев', '+7 918 105-80-80', 'lebedev.p@yandex.ru'],
            ['Виктория Новикова', '+7 918 106-90-90', 'vika.nov@mail.ru'],
            ['ООО «АйТи-Сервис»', '+7 861 202-11-11', 'hello@itservice.ru'],
            ['Михаил Фёдоров', '+7 918 107-22-22', 'fedorov.m@gmail.com'],
            ['Наталья Егорова', '+7 918 108-33-33', 'egorova.n@mail.ru']
        ];

        const addresses = [
            'г. Краснодар, ул. Красная, 176, офис 305',
            'г. Краснодар, ул. Гимназическая, 65, кв. 12',
            'г. Краснодар, ул. Северная, 279, офис 4',
            'г. Краснодар, ул. Ставропольская, 210, кв. 48',
            'г. Краснодар, ул. Коммунаров, 268, офис 12',
            'г. Краснодар, ул. Постовая, 34, кв. 7',
            'г. Краснодар, ул. Седина, 145, офис 201',
            'г. Краснодар, ул. Чапаева, 94, кв. 33',
            'г. Краснодар, ул. Мира, 42, офис 9',
            'г. Краснодар, ул. Будённого, 129, кв. 15',
            'г. Краснодар, ул. Длинная, 167, офис 108',
            'г. Краснодар, ул. Рашпилевская, 60, кв. 21'
        ];

        const clients = clientNames.map(function (item, index) {
            const created = daysAgo(randInt(30, 320));
            return {
                id: 'cli_' + (index + 1),
                name: item[0],
                phone: item[1],
                email: item[2],
                addresses: [addresses[index], addresses[(index + 4) % addresses.length]].filter(function (v, i, arr) {
                    return arr.indexOf(v) === i;
                }),
                defaultAddress: addresses[index],
                favorites: [],
                note: index % 4 === 0 ? 'Постоянный клиент, корпоративные обеды по будням' : '',
                createdAt: iso(created)
            };
        });

        const couriers = [
            { id: 'cour_1', name: 'Артём Белов', phone: '+7 918 111-22-33', transport: 'Автомобиль', onShift: true, rating: 4.9, createdAt: iso(daysAgo(210)) },
            { id: 'cour_2', name: 'Кирилл Захаров', phone: '+7 918 222-33-44', transport: 'Мотоцикл', onShift: true, rating: 4.8, createdAt: iso(daysAgo(180)) },
            { id: 'cour_3', name: 'Роман Павлов', phone: '+7 918 333-44-55', transport: 'Автомобиль', onShift: true, rating: 4.7, createdAt: iso(daysAgo(140)) },
            { id: 'cour_4', name: 'Денис Макаров', phone: '+7 918 444-55-66', transport: 'Велосипед', onShift: true, rating: 4.9, createdAt: iso(daysAgo(90)) },
            { id: 'cour_5', name: 'Тимур Алиев', phone: '+7 918 555-66-77', transport: 'Автомобиль', onShift: false, rating: 4.6, createdAt: iso(daysAgo(60)) }
        ];

        const users = [
            {
                id: 'usr_admin',
                name: 'Луиза Корякина',
                login: 'admin',
                role: 'admin',
                passwordHash: App.security.hashPassword('admin123'),
                active: true,
                permissions: fullPermissions('edit'),
                createdAt: iso(daysAgo(300))
            },
            {
                id: 'usr_manager',
                name: 'Денис Стряжкин',
                login: 'manager',
                role: 'employee',
                passwordHash: App.security.hashPassword('manager123'),
                active: true,
                permissions: {
                    orders: 'edit',
                    deliveries: 'edit',
                    clients: 'view',
                    couriers: 'view',
                    menu: 'view',
                    statuses: 'none',
                    reports: 'view'
                },
                createdAt: iso(daysAgo(120))
            },
            {
                id: 'usr_operator',
                name: 'Алина Мухина',
                login: 'operator',
                role: 'employee',
                passwordHash: App.security.hashPassword('operator123'),
                active: true,
                permissions: {
                    orders: 'edit',
                    deliveries: 'view',
                    clients: 'view',
                    couriers: 'view',
                    menu: 'none',
                    statuses: 'none',
                    reports: 'none'
                },
                createdAt: iso(daysAgo(45))
            },
            {
                id: 'usr_client',
                name: 'Елена Соколова',
                login: 'client',
                email: 'sokolova@mail.ru',
                phone: '+7 918 100-10-10',
                role: 'customer',
                clientId: 'cli_1',
                passwordHash: App.security.hashPassword('client123'),
                active: true,
                permissions: fullPermissions('none'),
                createdAt: iso(daysAgo(90))
            }
        ];

        const settings = {
            companyName: 'TopChef',
            phone: '+7 (938) 865-46-65',
            email: 'info@topchef.ru',
            address: 'г. Краснодар, ул. Красная, 176',
            currency: '₽',
            deliveryFee: 150,
            minOrder: 500,
            timezone: 'Europe/Moscow',
            workHours: '09:00–21:00',
            description: 'Доставка обедов и корпоративного питания'
        };

        const comments = ['', '', '', 'Позвонить за 10 минут до доставки', 'Без лука, пожалуйста', 'Добавить приборы и салфетки', 'Привезти к 13:00', 'Код домофона 1234', 'Офис на 3 этаже, ресепшн'];
        const payments = ['card', 'cash', 'online'];

        const statusByCode = function (code) {
            return statuses.find(function (s) { return s.code === code; });
        };

        const flow = ['new', 'in_progress', 'cooking', 'delivering', 'delivered'];
        const orders = [];
        const deliveries = [];
        let orderSeq = 1001;
        let deliverySeq = 5001;

        for (let i = 0; i < 72; i++) {
            const isToday = i < 12;
            const days = isToday ? 0 : randInt(1, 45);
            let created;
            if (isToday) {
                created = new Date(now.getTime() - randInt(15, 330) * 60000);
            } else {
                created = daysAgo(days);
                created.setHours(randInt(9, 19), randInt(0, 59), 0, 0);
            }

            let statusCode;
            if (isToday) {
                statusCode = weighted([
                    ['new', 26], ['in_progress', 21], ['cooking', 19], ['delivering', 19], ['delivered', 15]
                ]);
            } else if (days <= 1) {
                statusCode = weighted([['delivering', 15], ['delivered', 73], ['cancelled', 12]]);
            } else {
                statusCode = weighted([['delivered', 84], ['cancelled', 16]]);
            }

            const client = pick(clients);
            const address = pick(client.addresses);

            const itemCount = randInt(1, 3);
            const used = {};
            const items = [];
            let guard = 0;
            while (items.length < itemCount && guard < 30) {
                guard++;
                const dish = pick(dishes);
                if (used[dish.id]) continue;
                used[dish.id] = true;
                items.push({
                    dishId: dish.id,
                    name: dish.name,
                    price: dish.price,
                    qty: randInt(1, 2)
                });
            }

            const subtotal = items.reduce(function (sum, item) { return sum + item.price * item.qty; }, 0);
            const deliveryFee = subtotal >= 1200 ? 0 : settings.deliveryFee;

            const needsCourier = statusCode === 'delivering' || statusCode === 'delivered' ||
                ((statusCode === 'cooking' || statusCode === 'in_progress') && rnd() < 0.35);

            let courier = null;
            if (needsCourier) {
                courier = pick(couriers.filter(function (c) { return c.onShift; }));
            }

            const history = [];
            let cursor = created.getTime();
            const historyUsers = ['usr_admin', 'usr_manager', 'usr_operator'];

            if (statusCode === 'cancelled') {
                const stages = flow.slice(0, randInt(1, 3));
                stages.forEach(function (code, index) {
                    if (index > 0) cursor += randInt(4, 18) * 60000;
                    history.push({
                        statusId: statusByCode(code).id,
                        at: iso(new Date(Math.min(cursor, now.getTime()))),
                        userId: pick(historyUsers),
                        note: ''
                    });
                });
                cursor += randInt(12, 60) * 60000;
                history.push({
                    statusId: statusByCode('cancelled').id,
                    at: iso(new Date(Math.min(cursor, now.getTime()))),
                    userId: 'usr_manager',
                    note: pick(['Клиент отменил заказ', 'Не дозвонились до клиента', 'Клиент изменил планы'])
                });
            } else {
                const target = flow.indexOf(statusCode);
                for (let k = 0; k <= target; k++) {
                    if (k > 0) cursor += randInt(4, 18) * 60000;
                    history.push({
                        statusId: statusByCode(flow[k]).id,
                        at: iso(new Date(Math.min(cursor, now.getTime()))),
                        userId: k === 0 ? pick(historyUsers) : 'usr_manager',
                        note: ''
                    });
                }
            }

            const scheduledAt = new Date(created.getTime() + randInt(40, 75) * 60000);
            const deliveredAt = statusCode === 'delivered'
                ? new Date(Math.min(now.getTime(), scheduledAt.getTime() + randInt(0, 20) * 60000))
                : null;

            let delivery = null;
            if (needsCourier) {
                let deliveryStatus = 'assigned';
                if (statusCode === 'delivered') deliveryStatus = 'delivered';
                else if (statusCode === 'delivering') deliveryStatus = weighted([['on_way', 72], ['assigned', 28]]);

                delivery = {
                    id: 'dlv_' + deliverySeq,
                    orderId: 'ord_' + orderSeq,
                    courierId: courier ? courier.id : '',
                    address: address,
                    scheduledAt: iso(scheduledAt),
                    status: deliveryStatus,
                    deliveredAt: deliveryStatus === 'delivered' && deliveredAt ? iso(deliveredAt) : null,
                    note: '',
                    createdAt: iso(created)
                };
                deliveries.push(delivery);
                deliverySeq++;
            }

            const isPaid = statusCode === 'cancelled' || rnd() < 0.82;

            orders.push({
                id: 'ord_' + orderSeq,
                number: 'TC-' + orderSeq,
                clientId: client.id,
                courierId: courier ? courier.id : '',
                deliveryId: delivery ? delivery.id : '',
                statusId: statusByCode(statusCode).id,
                items: items,
                deliveryFee: deliveryFee,
                address: address,
                comment: pick(comments),
                payment: pick(payments),
                paymentStatus: isPaid ? 'paid' : 'pending',
                paidAt: isPaid ? iso(created) : null,
                source: weighted([['site', 55], ['phone', 30], ['repeat', 15]]),
                createdAt: iso(created),
                deliveryAt: iso(scheduledAt),
                deliveredAt: deliveredAt ? iso(deliveredAt) : null,
                history: history
            });
            orderSeq++;
        }

        orders.sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });

        return {
            version: DB_VERSION,
            settings: settings,
            users: users,
            statuses: statuses,
            deliveryStatuses: deliveryStatuses,
            categories: categories,
            dishes: dishes,
            clients: clients,
            couriers: couriers,
            orders: orders,
            deliveries: deliveries,
            meta: { seededAt: iso(now) }
        };
    }

    /* ---------- Хранилище ---------- */

    let memoryFallback = null;

    function readRaw() {
        try {
            return window.localStorage.getItem(DB_KEY);
        } catch (e) {
            return memoryFallback;
        }
    }

    function writeRaw(value) {
        try {
            window.localStorage.setItem(DB_KEY, value);
        } catch (e) {
            memoryFallback = value;
        }
    }

    function clearRaw() {
        try {
            window.localStorage.removeItem(DB_KEY);
        } catch (e) {
            memoryFallback = null;
        }
    }

    function migrateData(parsed) {
        const data = parsed && typeof parsed === 'object' ? parsed : {};
        if (!Array.isArray(data.clients)) data.clients = [];
        if (!Array.isArray(data.orders)) data.orders = [];
        if (!Array.isArray(data.users)) data.users = [];

        data.clients.forEach(function (client) {
            if (!Array.isArray(client.addresses)) client.addresses = [];
            if (!Array.isArray(client.favorites)) client.favorites = [];
            if (!client.defaultAddress) client.defaultAddress = client.addresses[0] || '';
        });

        data.orders.forEach(function (order) {
            if (!order.paymentStatus) {
                order.paymentStatus = 'paid';
                order.paidAt = order.paidAt || order.deliveredAt || order.createdAt || null;
            }
            if (!order.payment) order.payment = 'cash';
        });

        data.users.forEach(function (user) {
            if (!user.permissions) user.permissions = fullPermissions('none');
        });

        const hasCustomer = data.users.some(function (user) { return user.role === 'customer'; });
        if (!hasCustomer) {
            const firstClient = data.clients[0] || null;
            data.users.push({
                id: 'usr_client',
                name: firstClient ? firstClient.name : 'Клиент TopChef',
                login: 'client',
                email: firstClient ? firstClient.email : '',
                phone: firstClient ? firstClient.phone : '',
                role: 'customer',
                clientId: firstClient ? firstClient.id : '',
                passwordHash: App.security.hashPassword('client123'),
                active: true,
                permissions: fullPermissions('none'),
                createdAt: new Date().toISOString()
            });
        }

        data.version = DB_VERSION;
        return data;
    }

    const DB = {
        KEY: DB_KEY,
        VERSION: DB_VERSION,
        data: null
    };

    DB.load = function () {
        let parsed = null;
        const raw = readRaw();
        if (raw) {
            try {
                parsed = JSON.parse(raw);
            } catch (e) {
                parsed = null;
            }
        }
        if (!parsed || !Array.isArray(parsed.orders) || !Array.isArray(parsed.users)) {
            DB.data = buildSeed();
            DB.save();
        } else if (parsed.version !== DB_VERSION) {
            DB.data = migrateData(parsed);
            DB.save();
        } else {
            DB.data = parsed;
        }
        return DB.data;
    };

    DB.save = function () {
        writeRaw(JSON.stringify(DB.data));
        window.dispatchEvent(new CustomEvent('db:changed'));
    };

    DB.seed = function () {
        DB.data = buildSeed();
        DB.save();
        return DB.data;
    };

    DB.resetDemo = function () {
        clearRaw();
        return DB.seed();
    };

    DB.exportBackup = function () {
        return JSON.stringify(DB.data, null, 2);
    };

    DB.importBackup = function (json) {
        const parsed = JSON.parse(json);
        if (!parsed || !Array.isArray(parsed.orders) || !Array.isArray(parsed.users)) {
            throw new Error('Некорректный формат файла резервной копии');
        }
        parsed.version = DB_VERSION;
        DB.data = parsed;
        DB.save();
    };

    DB.all = function (collection) {
        return (DB.data && DB.data[collection]) || [];
    };

    DB.find = function (collection, id) {
        return DB.all(collection).find(function (item) { return String(item.id) === String(id); }) || null;
    };

    DB.insert = function (collection, item) {
        DB.data[collection].unshift(item);
        DB.save();
        return item;
    };

    DB.update = function (collection, id, patch) {
        const item = DB.find(collection, id);
        if (!item) return null;
        Object.assign(item, patch);
        DB.save();
        return item;
    };

    DB.remove = function (collection, id) {
        const index = DB.all(collection).findIndex(function (item) { return String(item.id) === String(id); });
        if (index === -1) return false;
        DB.data[collection].splice(index, 1);
        DB.save();
        return true;
    };

    /* ---------- Настройки ---------- */

    DB.getSettings = function () {
        return DB.data.settings;
    };

    DB.saveSettings = function (patch) {
        Object.assign(DB.data.settings, patch);
        DB.save();
        return DB.data.settings;
    };

    /* ---------- Статусы ---------- */

    DB.statuses = function () {
        return DB.all('statuses').slice().sort(function (a, b) { return a.order - b.order; });
    };

    DB.getStatus = function (id) {
        return DB.find('statuses', id);
    };

    DB.statusByCode = function (code) {
        return DB.all('statuses').find(function (s) { return s.code === code; }) || null;
    };

    DB.getDeliveryStatusMeta = function (code) {
        return DB.all('deliveryStatuses').find(function (s) { return s.code === code; }) ||
            { code: code, name: code, color: '#6B7280' };
    };

    /* ---------- Заказы ---------- */

    DB.getOrder = function (id) {
        return DB.find('orders', id);
    };

    DB.orderSubtotal = function (order) {
        if (!order) return 0;
        return (order.items || []).reduce(function (sum, item) {
            return sum + (Number(item.price) || 0) * (Number(item.qty) || 0);
        }, 0);
    };

    DB.orderTotal = function (order) {
        return DB.orderSubtotal(order) + (Number(order && order.deliveryFee) || 0);
    };

    DB.orderItemsCount = function (order) {
        return (order && order.items ? order.items : []).reduce(function (sum, item) {
            return sum + (Number(item.qty) || 0);
        }, 0);
    };

    DB.getClient = function (id) {
        return DB.find('clients', id);
    };

    DB.getCourier = function (id) {
        return DB.find('couriers', id);
    };

    DB.getDelivery = function (id) {
        return DB.find('deliveries', id);
    };

    DB.getDeliveryByOrder = function (orderId) {
        return DB.all('deliveries').find(function (delivery) { return delivery.orderId === orderId; }) || null;
    };

    DB.getUser = function (id) {
        return DB.find('users', id);
    };

    DB.allowedStatuses = function (order) {
        if (!order) return [];
        const available = DB.statuses();
        const current = DB.getStatus(order.statusId);
        if (!current) return available;
        if (current.final) return [current];

        const index = available.findIndex(function (s) { return s.id === current.id; });
        const next = available[index + 1];
        const cancelled = DB.statusByCode('cancelled');
        const result = [current];

        if (next && next.code !== 'cancelled') result.push(next);
        if (cancelled && cancelled.id !== current.id) result.push(cancelled);
        return result;
    };

    DB.setOrderStatus = function (orderId, statusId, options) {
        const opts = options || {};
        const order = DB.getOrder(orderId);
        const status = DB.getStatus(statusId);
        if (!order || !status) throw new Error('Заказ или статус не найден');

        order.statusId = statusId;
        order.history = order.history || [];
        order.history.push({
            statusId: statusId,
            at: new Date().toISOString(),
            userId: opts.userId || '',
            note: opts.note || ''
        });

        if (status.code === 'delivering') {
            let delivery = DB.getDeliveryByOrder(order.id);
            if (delivery) {
                if (delivery.status === 'waiting' || delivery.status === 'cancelled') {
                    delivery.status = delivery.courierId ? 'assigned' : 'waiting';
                }
            }
            if (delivery && delivery.courierId) {
                order.courierId = delivery.courierId;
                delivery.status = 'on_way';
            }
        }

        if (status.code === 'delivered') {
            order.deliveredAt = new Date().toISOString();
            const delivery = DB.getDeliveryByOrder(order.id);
            if (delivery) {
                delivery.status = 'delivered';
                delivery.deliveredAt = order.deliveredAt;
                if (delivery.courierId) order.courierId = delivery.courierId;
            }
        }

        if (status.code === 'cancelled') {
            const delivery = DB.getDeliveryByOrder(order.id);
            if (delivery && delivery.status !== 'delivered') {
                delivery.status = 'cancelled';
            }
        }

        DB.save();
        return order;
    };

    DB.assignCourier = function (orderId, courierId, options) {
        const opts = options || {};
        const order = DB.getOrder(orderId);
        const courier = courierId ? DB.getCourier(courierId) : null;
        if (!order) throw new Error('Заказ не найден');
        if (courierId && !courier) throw new Error('Курьер не найден');

        order.courierId = courier ? courier.id : '';

        let delivery = DB.getDeliveryByOrder(order.id);
        if (delivery) {
            delivery.courierId = courier ? courier.id : '';
            if (courier) {
                if (delivery.status === 'waiting' || delivery.status === 'cancelled') {
                    delivery.status = DB.getStatus(order.statusId) &&
                        DB.getStatus(order.statusId).code === 'delivering' ? 'on_way' : 'assigned';
                }
            } else if (delivery.status !== 'delivered') {
                delivery.status = 'waiting';
            }
            if (opts.address) delivery.address = opts.address;
            if (opts.scheduledAt) delivery.scheduledAt = opts.scheduledAt;
        } else if (courier) {
            const status = DB.getStatus(order.statusId);
            delivery = {
                id: U.uid('dlv'),
                orderId: order.id,
                courierId: courier.id,
                address: opts.address || order.address,
                scheduledAt: opts.scheduledAt || order.deliveryAt || new Date().toISOString(),
                status: status && status.code === 'delivering' ? 'on_way' : 'assigned',
                deliveredAt: null,
                note: '',
                createdAt: new Date().toISOString()
            };
            DB.data.deliveries.unshift(delivery);
            order.deliveryId = delivery.id;
            if (opts.address) order.address = opts.address;
        }

        DB.save();
        return delivery;
    };

    DB.createDelivery = function (payload) {
        const order = DB.getOrder(payload.orderId);
        if (!order) throw new Error('Заказ не найден');
        if (DB.getDeliveryByOrder(payload.orderId)) throw new Error('Для этого заказа уже создана доставка');

        const delivery = {
            id: U.uid('dlv'),
            orderId: order.id,
            courierId: payload.courierId || '',
            address: payload.address || order.address,
            scheduledAt: payload.scheduledAt || order.deliveryAt || new Date().toISOString(),
            status: payload.status || 'waiting',
            deliveredAt: null,
            note: payload.note || '',
            createdAt: new Date().toISOString()
        };
        DB.data.deliveries.unshift(delivery);
        order.deliveryId = delivery.id;
        if (delivery.courierId) order.courierId = delivery.courierId;
        if (payload.address) order.address = payload.address;
        if (payload.scheduledAt) order.deliveryAt = payload.scheduledAt;
        DB.save();
        DB.updateDelivery(delivery.id, { status: delivery.status, courierId: delivery.courierId });
        return DB.getDelivery(delivery.id);
    };

    DB.updateDelivery = function (deliveryId, patch) {
        const delivery = DB.getDelivery(deliveryId);
        if (!delivery) throw new Error('Доставка не найдена');
        const order = DB.getOrder(delivery.orderId);

        ['courierId', 'address', 'scheduledAt', 'status', 'note'].forEach(function (key) {
            if (patch[key] !== undefined) delivery[key] = patch[key];
        });

        if (order) {
            if (patch.courierId !== undefined) {
                order.courierId = patch.courierId || '';
            }
            if (patch.address) order.address = patch.address;
            if (patch.scheduledAt) order.deliveryAt = patch.scheduledAt;

            const deliveredStatus = DB.statusByCode('delivered');
            const cancelledStatus = DB.statusByCode('cancelled');
            const deliveringStatus = DB.statusByCode('delivering');

            if (delivery.status === 'delivered' && deliveredStatus && order.statusId !== deliveredStatus.id) {
                order.statusId = deliveredStatus.id;
                order.deliveredAt = new Date().toISOString();
                delivery.deliveredAt = order.deliveredAt;
                order.history = order.history || [];
                order.history.push({
                    statusId: deliveredStatus.id,
                    at: order.deliveredAt,
                    userId: patch.userId || '',
                    note: 'Доставка выполнена'
                });
            }

            if (delivery.status === 'on_way' && deliveringStatus && order.statusId !== deliveringStatus.id) {
                const current = DB.getStatus(order.statusId);
                if (!current || !current.final) {
                    order.statusId = deliveringStatus.id;
                    order.history = order.history || [];
                    order.history.push({
                        statusId: deliveringStatus.id,
                        at: new Date().toISOString(),
                        userId: patch.userId || '',
                        note: 'Курьер выехал к клиенту'
                    });
                }
            }

            if (delivery.status === 'cancelled' && cancelledStatus && order.statusId !== cancelledStatus.id) {
                const current = DB.getStatus(order.statusId);
                if (!current || !current.final) {
                    order.statusId = cancelledStatus.id;
                    order.history = order.history || [];
                    order.history.push({
                        statusId: cancelledStatus.id,
                        at: new Date().toISOString(),
                        userId: patch.userId || '',
                        note: 'Доставка отменена'
                    });
                }
            }
        }

        DB.save();
        return delivery;
    };

    /* ---------- Курьеры ---------- */

    DB.activeDeliveries = function (courierId) {
        return DB.all('deliveries').filter(function (delivery) {
            return delivery.courierId === courierId &&
                ['waiting', 'assigned', 'on_way'].indexOf(delivery.status) !== -1;
        });
    };

    DB.courierState = function (courier) {
        if (!courier) return 'offline';
        if (!courier.onShift) return 'offline';
        return DB.activeDeliveries(courier.id).length ? 'busy' : 'free';
    };

    DB.courierStats = function (courierId) {
        const items = DB.all('deliveries').filter(function (delivery) { return delivery.courierId === courierId; });
        const delivered = items.filter(function (delivery) { return delivery.status === 'delivered'; });
        const active = items.filter(function (delivery) {
            return ['waiting', 'assigned', 'on_way'].indexOf(delivery.status) !== -1;
        });
        let totalMinutes = 0;
        let measured = 0;
        delivered.forEach(function (delivery) {
            const order = DB.getOrder(delivery.orderId);
            if (order && delivery.deliveredAt && order.createdAt) {
                totalMinutes += U.minutesBetween(order.createdAt, delivery.deliveredAt);
                measured++;
            }
        });
        return {
            total: items.length,
            delivered: delivered.length,
            active: active.length,
            avgMinutes: measured ? Math.round(totalMinutes / measured) : 0
        };
    };

    /* ---------- Клиенты ---------- */

    DB.clientOrders = function (clientId) {
        return DB.all('orders')
            .filter(function (order) { return order.clientId === clientId; })
            .sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });
    };

    DB.clientStats = function (clientId) {
        const orders = DB.clientOrders(clientId);
        const delivered = orders.filter(function (order) {
            const status = DB.getStatus(order.statusId);
            return status && status.code === 'delivered';
        });
        const cancelled = orders.filter(function (order) {
            const status = DB.getStatus(order.statusId);
            return status && status.code === 'cancelled';
        });
        return {
            orders: orders.length,
            delivered: delivered.length,
            cancelled: cancelled.length,
            total: delivered.reduce(function (sum, order) { return sum + DB.orderTotal(order); }, 0),
            lastOrderAt: orders.length ? orders[0].createdAt : null
        };
    };

    /* ---------- Личный кабинет клиента ---------- */

    DB.getClientForUser = function (user) {
        if (!user) return null;
        if (user.clientId) {
            const linked = DB.getClient(user.clientId);
            if (linked) return linked;
        }
        if (user.role !== 'customer') return null;
        return DB.all('clients').find(function (client) {
            return (user.email && client.email && String(client.email).toLowerCase() === String(user.email).toLowerCase()) ||
                (user.phone && client.phone && String(client.phone).replace(/\D/g, '') === String(user.phone).replace(/\D/g, ''));
        }) || null;
    };

    DB.ensureCustomerClient = function (user) {
        if (!user) return null;
        let client = DB.getClientForUser(user);
        let changed = false;

        if (!client) {
            client = {
                id: U.uid('cli'),
                name: user.name || 'Клиент TopChef',
                phone: user.phone || '',
                email: user.email || '',
                addresses: [],
                defaultAddress: '',
                favorites: [],
                note: 'Клиент зарегистрирован через личный кабинет',
                createdAt: new Date().toISOString()
            };
            DB.data.clients.unshift(client);
            changed = true;
        }

        if (user.clientId !== client.id) {
            user.clientId = client.id;
            changed = true;
        }
        if (user.role !== 'customer') {
            user.role = 'customer';
            user.permissions = fullPermissions('none');
            changed = true;
        }
        if (changed) DB.save();
        return client;
    };

    DB.customerOrders = function (clientId) {
        return DB.all('orders')
            .filter(function (order) { return order.clientId === clientId; })
            .sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });
    };

    DB.isFinalOrder = function (order) {
        const status = order ? DB.getStatus(order.statusId) : null;
        return !!status && !!status.final;
    };

    DB.customerActiveOrders = function (clientId) {
        return DB.customerOrders(clientId).filter(function (order) {
            return !DB.isFinalOrder(order);
        });
    };

    DB.customerHistory = function (clientId) {
        return DB.customerOrders(clientId).filter(function (order) {
            return DB.isFinalOrder(order);
        });
    };

    DB.favoriteIds = function (clientId) {
        const client = DB.getClient(clientId);
        return client && Array.isArray(client.favorites) ? client.favorites.slice() : [];
    };

    DB.isFavorite = function (clientId, dishId) {
        return DB.favoriteIds(clientId).indexOf(dishId) !== -1;
    };

    DB.toggleFavorite = function (clientId, dishId) {
        const client = DB.getClient(clientId);
        const dish = DB.find('dishes', dishId);
        if (!client || !dish) return false;
        if (!Array.isArray(client.favorites)) client.favorites = [];
        const index = client.favorites.indexOf(dishId);
        if (index === -1) client.favorites.push(dishId);
        else client.favorites.splice(index, 1);
        DB.save();
        return index === -1;
    };

    DB.addClientAddress = function (clientId, address) {
        const client = DB.getClient(clientId);
        const value = String(address || '').trim();
        if (!client || !value) return false;
        if (!Array.isArray(client.addresses)) client.addresses = [];
        if (client.addresses.indexOf(value) === -1) client.addresses.push(value);
        if (!client.defaultAddress) client.defaultAddress = value;
        DB.save();
        return true;
    };

    DB.removeClientAddress = function (clientId, address) {
        const client = DB.getClient(clientId);
        if (!client || !Array.isArray(client.addresses)) return false;
        client.addresses = client.addresses.filter(function (item) { return item !== address; });
        if (client.defaultAddress === address) client.defaultAddress = client.addresses[0] || '';
        DB.save();
        return true;
    };

    DB.setDefaultAddress = function (clientId, address) {
        const client = DB.getClient(clientId);
        if (!client) return false;
        if (!Array.isArray(client.addresses)) client.addresses = [];
        if (address && client.addresses.indexOf(address) === -1) client.addresses.push(address);
        client.defaultAddress = address || '';
        DB.save();
        return true;
    };

    DB.createCustomerOrder = function (clientId, payload, user) {
        const client = DB.getClient(clientId);
        const data = payload || {};
        if (!client) throw new Error('Клиент не найден');

        const settings = DB.getSettings();
        const items = [];
        (data.items || []).forEach(function (item) {
            const dish = DB.find('dishes', item.dishId);
            const qty = Math.max(0, Math.floor(Number(item.qty) || 0));
            if (!dish || !qty) return;
            items.push({
                dishId: dish.id,
                name: dish.name,
                price: Number(dish.price) || 0,
                qty: qty
            });
        });
        if (!items.length) throw new Error('Добавьте хотя бы одно блюдо в заказ');

        const subtotal = items.reduce(function (sum, item) { return sum + item.price * item.qty; }, 0);
        const minOrder = Number(settings.minOrder) || 0;
        if (subtotal < minOrder) {
            throw new Error('Минимальная сумма заказа — ' + U.money(minOrder));
        }

        const address = String(data.address || client.defaultAddress || (client.addresses || [])[0] || '').trim();
        if (!address) throw new Error('Укажите адрес доставки');

        const newStatus = DB.statusByCode('new') || DB.statuses()[0];
        if (!newStatus) throw new Error('Не настроены статусы заказов');

        const maxSeq = DB.all('orders').reduce(function (max, order) {
            const match = String(order.number || '').match(/(\d+)\s*$/);
            return match ? Math.max(max, Number(match[1])) : max;
        }, 1000);

        const now = new Date();
        const order = {
            id: U.uid('ord'),
            number: 'TC-' + (maxSeq + 1),
            clientId: client.id,
            courierId: '',
            deliveryId: '',
            statusId: newStatus.id,
            items: items,
            deliveryFee: subtotal >= 1200 ? 0 : (Number(settings.deliveryFee) || 0),
            address: address,
            comment: String(data.comment || '').trim(),
            payment: data.payment || 'card',
            paymentStatus: 'pending',
            paidAt: null,
            source: 'cabinet',
            createdAt: now.toISOString(),
            deliveryAt: new Date(now.getTime() + 60 * 60000).toISOString(),
            deliveredAt: null,
            history: [{
                statusId: newStatus.id,
                at: now.toISOString(),
                userId: user ? user.id : '',
                note: 'Заказ оформлен через личный кабинет'
            }]
        };

        DB.data.orders.unshift(order);
        DB.save();
        return order;
    };

    DB.payOrder = function (orderId, method) {
        const order = DB.getOrder(orderId);
        if (!order) throw new Error('Заказ не найден');
        const status = DB.getStatus(order.statusId);
        if (status && status.code === 'cancelled') throw new Error('Отменённый заказ нельзя оплатить');
        order.payment = method || order.payment || 'card';
        order.paymentStatus = 'paid';
        order.paidAt = new Date().toISOString();
        DB.save();
        return order;
    };

    /* ---------- Блюда ---------- */

    DB.dishOrderCount = function (dishId) {
        return DB.all('orders').reduce(function (sum, order) {
            const status = DB.getStatus(order.statusId);
            if (!status || status.code === 'cancelled') return sum;
            const items = order.items || [];
            const found = items.find(function (item) { return item.dishId === dishId; });
            return sum + (found ? found.qty : 0);
        }, 0);
    };

    DB.categoriesList = function () {
        const set = {};
        DB.all('categories').forEach(function (category) { set[category] = true; });
        DB.all('dishes').forEach(function (dish) { if (dish.category) set[dish.category] = true; });
        return Object.keys(set);
    };

    window.App.db = DB;
    window.App.constants = {
        ALL_SECTIONS: ALL_SECTIONS,
        fullPermissions: fullPermissions,
        SECTION_LABELS: {
            orders: 'Заказы',
            deliveries: 'Доставки',
            clients: 'Клиенты',
            couriers: 'Курьеры',
            menu: 'Меню',
            statuses: 'Статусы заказов',
            reports: 'Отчёты'
        }
    };
})();