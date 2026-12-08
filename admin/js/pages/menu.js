/* =========================================================
   Меню: CRUD блюд, наличие, категории, фото
   ========================================================= */
(function () {
    'use strict';

    window.App = window.App || {};
    App.pages = App.pages || {};

    const U = App.utils;
    const DB = App.db;

    const state = {
        search: '',
        category: '',
        availability: ''
    };

    /* ---------- Сид: реальные позиции с сайта (menu.html) ---------- */
    function seedMenuOnce() {
        const SEED_KEY = 'topchef_menu_seeded_v2';
        if (localStorage.getItem(SEED_KEY)) return;
        try {
            // 1. Удаляем старые блюда
            DB.all('dishes').slice().forEach(function (dish) {
                DB.remove('dishes', dish.id);
            });

            const now = new Date().toISOString();
            let n = 0;
            const ROWS = [
                ['Комплексные обеды', 'Стандарт', 250, '../picture/standart.webp',
                    'Состав: Салат из овощей, суп дня, горячее на выбор (курица/рыба) с гарниром, хлеб. Классическая упаковка. Выход 680 гр. Доставка от 10 порций - бесплатно.'],
                ['Комплексные обеды', 'Бизнес', 350, '../picture/bisness.webp',
                    'Состав: Салат с рукколой, наваристый борщ, мясное горячее (свинина/говядина), гарнир, булочка. Элитная упаковка. Выход 750 гр. Доставка от 7 порций - бесплатно.'],
                ['Комплексные обеды', 'Премиум', 450, '../picture/premium.png',
                    'Состав: Салат с семгой, крем-суп, стейк из мяса/рыбы, сложный гарнир, выпечка, десерт. Элитная упаковка. Выход 900 гр. Доставка от 5 порций - бесплатно.'],

                ['Супы', 'Борщ', 60, '../picture/akikse.webp',
                    'С наваристым бульоном, свеклой и капустой. Подается со сметаной и зеленью. Выход: 300 мл.'],
                ['Супы', 'Крем-суп', 120, '../picture/soup-with-mushrooms-e1548054125974.webp',
                    'Нежный крем-суп из шампиньонов. С хрустящими сухариками и сливками. Выход: 300 мл.'],
                ['Супы', 'Щи', 80, '../picture/alp1gyqbmdinfyeiob1iywdue6vnbqnjba8dphxu.webp',
                    'Щи из свежей капусты с говядиной. Подаются с сметаной и зеленью. Выход: 300 мл.'],

                ['Закуски', 'Салат Цезарь', 150, '../picture/chatgpt-image-7-202.webp',
                    'Куриное филе, салат айсберг, черри, пармезан. Соус Цезарь и гренки. Выход: 200 гр.'],
                ['Закуски', 'Брускетта', 90, '../picture/1600x1600.webp',
                    'Хрустящий багет с томатами, базиликом и чесноком. Оливковое масло и бальзамический крем. Выход: 150 гр.'],
                ['Закуски', 'Сырная тарелка', 250, '../picture/178-970.webp',
                    'Ассорти из сыров, орехи, мёд, виноград. Отлично подходит для фуршета. Выход: 200 гр.'],

                ['Горячие блюда', 'Куриное филе', 180, '../picture/mlcaspb7g2yziscttdwlwnwafthyahkinmjkjveo.webp',
                    'Запеченное куриное филе с овощами. Подается с картофельным пюре. Выход: 250 гр.'],
                ['Горячие блюда', 'Стейк из говядины', 350, '../picture/44686-mramornyy-striployn-gril-pod-dyukselskim-sousom.webp',
                    'Сочный стейк из говядины (medium). С гарниром из овощей гриль. Выход: 200 гр.'],
                ['Горячие блюда', 'Паста Карбонара', 220, '../picture/delicious-pasta-plate.webp',
                    'Спагетти с беконом, сливочным соусом. Пармезан и черный перец. Выход: 300 гр.'],

                ['Соусы', 'Кетчуп', 15, '../picture/ketchup-3000h3000-2048x2048.webp',
                    'Классический томатный кетчуп. Порционный, 30 гр.'],
                ['Соусы', 'Сырный соус', 25, '../picture/18032daad613a4ece4e5232babe19775.webp',
                    'Нежный сырный соус. Порционный, 30 гр.'],
                ['Соусы', 'Сметана', 15, '../picture/e7e120240472b1b85697b8776d18e4ab08dc1416-744x600.webp',
                    'Свежая сметана 15%. Порционная, 30 гр.'],

                ['Напитки', 'Чай', 30, '../picture/orig.webp',
                    'Черный или зеленый. С сахаром или без. Объем: 200 мл.'],
                ['Напитки', 'Кофе', 50, '../picture/1704699864-1.webp',
                    'Свежесваренный американо. С сахаром или без. Объем: 200 мл.'],
                ['Напитки', 'Морс', 40, '../picture/8c304672-1662-4c9c-8073-685b93cc2b4b-1569436750-1024x512.webp',
                    'Клюквенный морс. Освежающий и полезный. Объем: 200 мл.'],

                ['Кондитерские изделия', 'Свежая выпечка', 45, '../picture/i-9.webp',
                    'Круассаны с сливочным маслом. Слойки с яблоком и корицей. Улитки с изюмом и пудрой.'],
                ['Кондитерские изделия', 'Пирожные и десерты', 120, '../picture/i-10.webp',
                    'Эклеры с заварным кремом. Корзиночки с фруктами. Тирамису порционный.'],
                ['Кондитерские изделия', 'Печенье и пряники', 35, '../picture/i-11.webp',
                    'Овсяное печенье с изюмом. Песочное печенье «Курабье». Пряники медовые.'],
                ['Кондитерские изделия', 'Круассаны', 55, '../picture/kruasan.jpg',
                    'Классические с маслом. С шоколадной начинкой. С миндальным кремом.'],
                ['Кондитерские изделия', 'Чизкейк', 150, '../picture/chizkeyk.jpg',
                    'Нежный сливочный вкус. Песочная основа. С ягодным соусом.'],
                ['Кондитерские изделия', 'Эклеры', 120, '../picture/ecler.jpg',
                    'С заварным кремом. Шоколадная глазурь. Нежное тесто.'],

                ['Капкейки и конфеты', 'Капкейк ванильный', 90, '../picture/kapkeyk.jpg',
                    'Нежный бисквит. Ванильный крем. Свежая ягода сверху.'],
                ['Капкейки и конфеты', 'Капкейк шоколадный', 100, '../picture/kap-chock.jpg',
                    'Шоколадный бисквит. Крем-ганаш. Шоколадная стружка.'],
                ['Капкейки и конфеты', 'Конфеты трюфельные', 150, '../picture/conf-tr.webp',
                    'Насыщенный шоколад. Нежная начинка. Какао-порошок.'],
                ['Капкейки и конфеты', 'Конфеты с орехами', 120, '../picture/conf-oreh.webp',
                    'Фундук и миндаль. Карамельная глазурь. Хрустящая вафля.']
            ];

            ROWS.forEach(function (row) {
                n += 1;
                DB.insert('dishes', {
                    id: 'dish_seed_' + n,
                    category: row[0],
                    name: row[1],
                    price: row[2],
                    image: row[3],
                    description: row[4],
                    available: true,
                    createdAt: now
                });
            });

            localStorage.setItem(SEED_KEY, now);
            console.info('[menu seed] Загружено позиций: ' + n);
        } catch (e) {
            console.error('[menu seed] Ошибка:', e);
        }
    }
    /* ------------------------------------------------------------- */

    const PHOTO_LIBRARY = [
        '../picture/standart.webp',
        '../picture/bisness.webp',
        '../picture/premium.png',
        '../picture/akikse.webp',
        '../picture/soup-with-mushrooms-e1548054125974.webp',
        '../picture/alp1gyqbmdinfyeiob1iywdue6vnbqnjba8dphxu.webp',
        '../picture/chatgpt-image-7-202.webp',
        '../picture/1600x1600.webp',
        '../picture/178-970.webp',
        '../picture/mlcaspb7g2yziscttdwlwnwafthyahkinmjkjveo.webp',
        '../picture/44686-mramornyy-striployn-gril-pod-dyukselskim-sousom.webp',
        '../picture/delicious-pasta-plate.webp',
        '../picture/ketchup-3000h3000-2048x2048.webp',
        '../picture/18032daad613a4ece4e5232babe19775.webp',
        '../picture/e7e120240472b1b85697b8776d18e4ab08dc1416-744x600.webp',
        '../picture/orig.webp',
        '../picture/1704699864-1.webp',
        '../picture/8c304672-1662-4c9c-8073-685b93cc2b4b-1569436750-1024x512.webp',
        '../picture/i-9.webp',
        '../picture/i-10.webp',
        '../picture/i-11.webp',
        '../picture/kruasan.jpg',
        '../picture/chizkeyk.jpg',
        '../picture/ecler.jpg',
        '../picture/kapkeyk.jpg',
        '../picture/kap-chock.jpg',
        '../picture/conf-tr.webp',
        '../picture/conf-oreh.webp'
    ];

    function filteredDishes() {
        const search = state.search.trim().toLowerCase();
        return DB.all('dishes').filter(function (dish) {
            if (state.category && dish.category !== state.category) return false;
            if (state.availability === 'yes' && !dish.available) return false;
            if (state.availability === 'no' && dish.available) return false;
            if (search) {
                const haystack = [dish.name, dish.description, dish.category].join(' ').toLowerCase();
                if (haystack.indexOf(search) === -1) return false;
            }
            return true;
        });
    }

    function photoPreviewHtml(value) {
        const src = value || '';
        return '<div class="photo-preview" id="dishPhotoPreview">' +
            (src ? '<img class="photo-preview__img" src="' + U.esc(src) + '" alt="" onerror="this.style.display=\'none\'">' :
                '<div class="photo-preview__img"></div>') +
            '<div class="text-sm text-muted">' + (src ? U.esc(src) : 'Фото не выбрано — будет показана заглушка') + '</div>' +
        '</div>' +
        '<div class="photo-picker" id="dishPhotoPicker">' + PHOTO_LIBRARY.map(function (src) {
            return '<button type="button" data-photo="' + U.esc(src) + '" title="Выбрать фото"><img src="' + U.esc(src) + '" alt=""></button>';
        }).join('') + '</div>';
    }

    function openDishModal(dish, onDone) {
        const categories = DB.categoriesList();
        const isEdit = !!dish;

        U.formModal({
            title: isEdit ? 'Редактировать блюдо' : 'Новое блюдо',
            subtitle: isEdit ? dish.name : 'Добавьте позицию в меню',
            size: 'modal--lg',
            fields: [
                { name: 'name', label: 'Название', type: 'text', required: true, value: isEdit ? dish.name : '', placeholder: 'Например, Салат «Цезарь»' },
                { name: 'price', label: 'Цена, ₽', type: 'number', required: true, min: 0, step: 1, value: isEdit ? dish.price : 0 },
                { name: 'category', label: 'Категория', type: 'text', required: true, value: isEdit ? dish.category : (categories[0] || ''), placeholder: 'Супы', hint: 'Можно ввести новую категорию' },
                { name: 'available', label: 'В наличии', type: 'checkbox', value: isEdit ? dish.available !== false : true },
                { name: 'description', label: 'Описание', type: 'textarea', rows: 3, full: true, value: isEdit ? dish.description : '', placeholder: 'Состав и особенности блюда' },
                { name: 'image', label: 'Фото (URL или путь)', type: 'text', full: true, value: isEdit ? dish.image : '', placeholder: '../picture/… или https://…', hint: 'Можно выбрать из галереи ниже' }
            ],
            after: photoPreviewHtml(isEdit ? dish.image : ''),
            submitText: isEdit ? 'Сохранить' : 'Добавить блюдо',
            onMount: function (modal, form) {
                const imageInput = form.elements.image;
                const preview = modal.root.querySelector('#dishPhotoPreview');
                const picker = modal.root.querySelector('#dishPhotoPicker');

                function updatePreview(value) {
                    preview.innerHTML =
                        (value ? '<img class="photo-preview__img" src="' + U.esc(value) + '" alt="" onerror="this.style.display=\'none\'">' :
                            '<div class="photo-preview__img"></div>') +
                        '<div class="text-sm text-muted">' + (value ? U.esc(value) : 'Фото не выбрано — будет показана заглушка') + '</div>';
                }

                imageInput.addEventListener('input', function () { updatePreview(imageInput.value); });

                picker.querySelectorAll('[data-photo]').forEach(function (button) {
                    button.addEventListener('click', function () {
                        imageInput.value = button.getAttribute('data-photo');
                        updatePreview(imageInput.value);
                        picker.querySelectorAll('[data-photo]').forEach(function (b) { b.classList.remove('is-active'); });
                        button.classList.add('is-active');
                    });
                });

                picker.querySelectorAll('[data-photo]').forEach(function (button) {
                    if (isEdit && dish.image && button.getAttribute('data-photo') === dish.image) {
                        button.classList.add('is-active');
                    }
                });
            },
            onSubmit: function (values) {
                if (!values.name || !values.category) throw new Error('Заполните название и категорию');
                if (values.price === null || values.price < 0) throw new Error('Укажите корректную цену');
                const payload = {
                    name: values.name,
                    description: values.description,
                    price: values.price,
                    category: values.category,
                    image: values.image,
                    available: !!values.available
                };
                if (isEdit) {
                    DB.update('dishes', dish.id, payload);
                    U.toast('Блюдо обновлено', 'success');
                } else {
                    payload.id = U.uid('dish');
                    payload.createdAt = new Date().toISOString();
                    DB.insert('dishes', payload);
                    U.toast('Блюдо добавлено в меню', 'success');
                }
                onDone();
            }
        });
    }

    App.pages.menu = {
        title: 'Меню',
        render: function (root, ctx) {
            /* Наполняем базу позициями с сайта при первом открытии */
            seedMenuOnce();

            const canEdit = App.auth.can('menu', 'edit');
            const categories = DB.categoriesList();
            const dishes = filteredDishes();
            const all = DB.all('dishes');
            const availableCount = all.filter(function (dish) { return dish.available; }).length;

            let html = '';

            html +=
                '<div class="page-head">' +
                    '<div><p class="page-head__eyebrow">Каталог</p><h2>Меню</h2>' +
                        '<p class="page-head__sub">Блюд: ' + all.length + ' · в наличии: ' + availableCount +
                        ' · категорий: ' + categories.length + '</p></div>' +
                    '<div class="page-head__actions">' +
                        (canEdit ? '<button type="button" class="btn btn--primary" id="addDish">' + U.icon('plus') + ' Добавить блюдо</button>' : '') +
                    '</div>' +
                '</div>';

            html +=
                '<div class="card">' +
                    '<div class="toolbar">' +
                        '<form class="toolbar__search" id="menuSearchForm">' + U.icon('search') +
                            '<input class="input" type="search" id="menuSearch" placeholder="Поиск по названию или описанию…" value="' + U.esc(state.search) + '">' +
                        '</form>' +
                        '<button type="submit" form="menuSearchForm" class="btn btn--dark btn--sm">Найти</button>' +
                        '<select class="select" id="menuCategory" style="width:auto;min-width:160px">' +
                            '<option value="">Все категории</option>' +
                            U.optionList(categories, state.category) +
                        '</select>' +
                        '<select class="select" id="menuAvailability" style="width:auto;min-width:160px">' +
                            '<option value="">Любое наличие</option>' +
                            '<option value="yes"' + (state.availability === 'yes' ? ' selected' : '') + '>В наличии</option>' +
                            '<option value="no"' + (state.availability === 'no' ? ' selected' : '') + '>Нет в наличии</option>' +
                        '</select>' +
                        '<span class="toolbar__spacer"></span>' +
                        '<span class="table-foot__info">Показано: <strong>' + dishes.length + '</strong></span>' +
                    '</div>' +
                    '<div class="card__body">' +
                        (dishes.length ? '<div class="menu-grid">' + dishes.map(function (dish) {
                            return '<article class="dish-card' + (dish.available ? '' : ' is-unavailable') + '">' +
                                '<div class="dish-card__img">' +
                                    '<div class="dish-card__placeholder">' + U.icon('menu') + '</div>' +
                                    (dish.image ? '<img src="' + U.esc(dish.image) + '" alt="' + U.esc(dish.name) + '" loading="lazy" onerror="this.remove()">' : '') +
                                    (dish.available ? '' : '<span class="dish-card__flag dish-card__flag--off">Нет в наличии</span>') +
                                '</div>' +
                                '<div class="dish-card__body">' +
                                    '<div class="dish-card__cat">' + U.esc(dish.category) + '</div>' +
                                    '<h3 class="dish-card__name">' + U.esc(dish.name) + '</h3>' +
                                    '<p class="dish-card__desc">' + U.esc(dish.description || 'Без описания') + '</p>' +
                                    '<div class="dish-card__row">' +
                                        '<span class="dish-card__price">' + U.money(dish.price) + '</span>' +
                                        '<div class="dish-card__actions">' +
                                            (canEdit ? '<label class="switch" title="Наличие">' +
                                                '<input type="checkbox" data-toggle-dish="' + U.esc(dish.id) + '"' + (dish.available ? ' checked' : '') + '>' +
                                                '<span class="switch__track"></span></label>' +
                                                '<button type="button" class="icon-btn" data-edit-dish="' + U.esc(dish.id) + '" title="Редактировать">' + U.icon('edit') + '</button>' +
                                                '<button type="button" class="icon-btn icon-btn--danger" data-delete-dish="' + U.esc(dish.id) + '" title="Удалить">' + U.icon('trash') + '</button>'
                                                : U.badge(dish.available ? 'В наличии' : 'Нет в наличии', dish.available ? '#2E7D32' : '#9CA3AF')) +
                                        '</div>' +
                                    '</div>' +
                                '</div>' +
                            '</article>';
                        }).join('') + '</div>' : U.emptyState({
                            icon: 'menu',
                            title: 'Блюда не найдены',
                            text: 'Измените фильтры или добавьте новое блюдо.',
                            action: canEdit ? '<button type="button" class="btn btn--primary btn--sm" id="emptyAddDish">Добавить блюдо</button>' : ''
                        })) +
                    '</div>' +
                '</div>';

            root.innerHTML = html;

            const searchForm = root.querySelector('#menuSearchForm');
            searchForm.addEventListener('submit', function (event) {
                event.preventDefault();
                state.search = root.querySelector('#menuSearch').value;
                App.pages.menu.render(root, ctx);
            });

            root.querySelector('#menuCategory').addEventListener('change', function (event) {
                state.category = event.target.value;
                App.pages.menu.render(root, ctx);
            });

            root.querySelector('#menuAvailability').addEventListener('change', function (event) {
                state.availability = event.target.value;
                App.pages.menu.render(root, ctx);
            });

            const addDish = function () {
                openDishModal(null, function () { App.pages.menu.render(root, ctx); });
            };

            const addBtn = root.querySelector('#addDish');
            if (addBtn) addBtn.addEventListener('click', addDish);
            const emptyAdd = root.querySelector('#emptyAddDish');
            if (emptyAdd) emptyAdd.addEventListener('click', addDish);

            root.querySelectorAll('[data-edit-dish]').forEach(function (button) {
                button.addEventListener('click', function () {
                    const dish = DB.find('dishes', button.getAttribute('data-edit-dish'));
                    if (dish) openDishModal(dish, function () { App.pages.menu.render(root, ctx); });
                });
            });

            root.querySelectorAll('[data-toggle-dish]').forEach(function (input) {
                input.addEventListener('change', function () {
                    const dish = DB.find('dishes', input.getAttribute('data-toggle-dish'));
                    if (!dish) return;
                    DB.update('dishes', dish.id, { available: input.checked });
                    U.toast('«' + dish.name + '» — ' + (input.checked ? 'в наличии' : 'нет в наличии'), 'success');
                    App.pages.menu.render(root, ctx);
                });
            });

            root.querySelectorAll('[data-delete-dish]').forEach(function (button) {
                button.addEventListener('click', async function () {
                    const dish = DB.find('dishes', button.getAttribute('data-delete-dish'));
                    if (!dish) return;
                    const used = DB.dishOrderCount(dish.id);
                    const ok = await U.confirm({
                        title: 'Удалить блюдо',
                        message: 'Удалить «' + dish.name + '» из меню?' +
                            (used ? ' Блюдо встречается в заказах ' + used + ' раз — история заказов сохранится.' : ''),
                        confirmText: 'Удалить',
                        danger: true
                    });
                    if (!ok) return;
                    DB.remove('dishes', dish.id);
                    U.toast('Блюдо удалено', 'success');
                    App.pages.menu.render(root, ctx);
                });
            });
        }
    };
})();