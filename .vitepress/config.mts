import { defineConfig, type DefaultTheme } from 'vitepress';

const SITE = 'https://nestjs-telegraf.gesh.app';
const REPO = 'https://github.com/nksmnf/nestjs-telegraf';

type Locale = 'en' | 'ru';

const PAGES: {
  group: Record<Locale, string>;
  items: [link: string, title: Record<Locale, string>][];
}[] = [
  {
    group: { en: 'Getting Started', ru: 'Начало работы' },
    items: [
      ['/', { en: 'Installation', ru: 'Установка' }],
      [
        '/getting-updates',
        { en: 'Getting updates', ru: 'Получение обновлений' },
      ],
      ['/telegraf-methods', { en: 'Telegraf methods', ru: 'Методы Telegraf' }],
      [
        '/async-configuration',
        { en: 'Async configuration', ru: 'Конфигурация модуля' },
      ],
    ],
  },
  {
    group: { en: 'Extras', ru: 'Дополнительно' },
    items: [
      ['/extras/bot-injection', { en: 'Bot injection', ru: 'Доступ к боту' }],
      ['/extras/middlewares', { en: 'Middlewares', ru: 'Middleware' }],
      ['/extras/scenes', { en: 'Scenes and wizards', ru: 'Сцены и wizard' }],
      [
        '/extras/nest-features',
        {
          en: 'Guards, pipes, filters',
          ru: 'Guards, pipes, filters',
        },
      ],
      [
        '/extras/custom-decorators',
        { en: 'Custom decorators', ru: 'Custom decorators' },
      ],
      ['/extras/multiple-bots', { en: 'Multiple bots', ru: 'Несколько ботов' }],
      [
        '/extras/standalone-applications',
        { en: 'Standalone applications', ru: 'Standalone-приложения' },
      ],
      [
        '/extras/update-lifecycle',
        { en: 'Update lifecycle', ru: 'Жизненный цикл обновления' },
      ],
      [
        '/extras/troubleshooting',
        { en: 'Troubleshooting', ru: 'Частые ошибки' },
      ],
    ],
  },
  {
    group: { en: 'Migrating', ru: 'Миграция' },
    items: [
      ['/migrating/from-v1-to-v2', { en: 'From v1 to v2', ru: 'С v1 на v2' }],
    ],
  },
];

const sidebar = (locale: Locale): DefaultTheme.SidebarItem[] =>
  PAGES.map(({ group, items }) => ({
    text: group[locale],
    items: items.map(([link, title]) => ({
      text: title[locale],
      link: locale === 'en' ? link : `/${locale}${link}`,
    })),
  }));

// https://vitepress.dev/reference/site-config
export default defineConfig({
  title: 'NestJS Telegraf',
  srcDir: './docs',
  head: [['link', { rel: 'icon', type: 'image/svg+xml', href: '/logo.svg' }]],
  sitemap: { hostname: SITE },
  markdown: {
    codeTransformers: [
      {
        name: 'class-members',
        // Highlight methods shown without their class as class members
        preprocess(code, options) {
          if (/^(@|constructor\()/.test(code) && !/\bclass \w/.test(code)) {
            options.grammarContextCode = 'class Example {\n';
          }
        },
      },
    ],
  },

  // https://vitepress.dev/reference/default-theme-config
  themeConfig: {
    logo: '/logo.svg',
    outline: [2, 3],
    socialLinks: [{ icon: 'github', link: REPO }],
    search: {
      provider: 'local',
      options: {
        miniSearch: {
          searchOptions: {
            // Error codes must match exactly: 409 is not 401
            fuzzy: (term) => (/\d/.test(term) ? false : 0.2),
          },
        },
        locales: {
          ru: {
            translations: {
              button: { buttonText: 'Поиск', buttonAriaLabel: 'Поиск' },
              modal: {
                displayDetails: 'Показать подробности',
                resetButtonTitle: 'Очистить',
                backButtonTitle: 'Закрыть',
                noResultsText: 'Ничего не нашлось по запросу',
                footer: {
                  selectText: 'открыть',
                  navigateText: 'перейти',
                  closeText: 'закрыть',
                },
              },
            },
          },
        },
      },
    },
  },

  locales: {
    root: {
      label: 'English',
      lang: 'en-US',
      description: 'NestJS module for building Telegram bots with Telegraf',
      themeConfig: {
        nav: [
          { text: 'Docs', link: '/', activeMatch: '^/(?!ru/)' },
          { text: 'API (typedoc)', link: `${SITE}/api/` },
        ],
        sidebar: sidebar('en'),
        editLink: {
          pattern: `${REPO}/edit/main/docs/:path`,
          text: 'Edit this page on GitHub',
        },
      },
    },
    ru: {
      label: 'Русский',
      lang: 'ru-RU',
      description: 'Модуль NestJS для Telegram-ботов на Telegraf',
      themeConfig: {
        nav: [
          { text: 'Документация', link: '/ru/', activeMatch: '^/ru/' },
          { text: 'API (typedoc)', link: `${SITE}/api/` },
        ],
        sidebar: sidebar('ru'),
        editLink: {
          pattern: `${REPO}/edit/main/docs/:path`,
          text: 'Предложить правку на GitHub',
        },
        outline: { level: [2, 3], label: 'На этой странице' },
        docFooter: { prev: 'Назад', next: 'Дальше' },
        darkModeSwitchLabel: 'Тема',
        lightModeSwitchTitle: 'Светлая тема',
        darkModeSwitchTitle: 'Тёмная тема',
        sidebarMenuLabel: 'Меню',
        returnToTopLabel: 'Наверх',
        langMenuLabel: 'Язык',
        skipToContentLabel: 'Перейти к содержимому',
      },
    },
  },
});
