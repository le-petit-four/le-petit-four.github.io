// Read by the app for the tab's title and by scripts/spa-routes.mjs for the
// HTML of each page, so keep it free of imports that Node cannot load.
import type { Locale } from './locale';

export const SITE_URL = 'https://le-petit-four.github.io';

/** Every page, by its path without the language. Keep in step with src/App.tsx. */
export const PAGES = ['/', '/croissant', '/macaron'] as const;
export type Page = typeof PAGES[number];

export const PAGE_META: Record<Locale, Record<Page, { title: string; description: string }>> = {
  en: {
    '/': { title: 'Petit Four', description: 'Petit Four: a tray of small apps by PeterHunt, with Croissant, a math scratchpad and 2D grapher, and Macaron, a to-do list.' },
    '/croissant': { title: 'Croissant · Petit Four', description: 'Croissant: a math scratchpad and 2D grapher. Type an equation as you would write it and see its curve.' },
    '/macaron': { title: 'Macaron · Petit Four', description: 'Macaron: a to-do list, one macaron at a time. Plan a small box for the day and keep what you finish.' },
  },
  'zh-cn': {
    '/': { title: 'Petit Four · 小应用', description: 'Petit Four：PeterHunt 出品的一碟小应用。用 Croissant 打数学草稿、画函数图像，用 Macaron 安排每天的待办。' },
    '/croissant': { title: 'Croissant 数学绘图 · Petit Four', description: 'Croissant（可颂）：数学草稿纸和函数绘图工具。方程怎么写就怎么输入，曲线马上就出来。' },
    '/macaron': { title: 'Macaron 待办清单 · Petit Four', description: 'Macaron（马卡龙）：待办清单，做完一件，得一枚马卡龙。每天装一盒要做的事，做完的都会留下来。' },
  },
  fr: {
    '/': { title: 'Petit Four', description: 'Petit Four : un plateau de petites applis signées PeterHunt, avec Croissant, un brouillon de maths et traceur de courbes, et Macaron, une liste de tâches.' },
    '/croissant': { title: 'Croissant · Petit Four', description: 'Croissant : un brouillon de maths et traceur de courbes 2D. Tapez une équation comme vous l’écririez et voyez sa courbe.' },
    '/macaron': { title: 'Macaron · Petit Four', description: 'Macaron : une liste de tâches, un macaron à la fois. Composez chaque jour un petit coffret et gardez la trace de ce que vous avez fait.' },
  },
};
