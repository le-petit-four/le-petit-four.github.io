import type { Locale } from '../shared/i18n/locale';

interface SiteMessages {
  tagline: string;
  /** The line around the author's name. */
  byline: [before: string, after: string];
  apps: string;
  croissant: { gloss?: string; description: string; badge: string };
  macaron: { gloss?: string; description: string; badge: string };
  next: string;
  loading: (app: string) => string;
}

export const siteMessages: Record<Locale, SiteMessages> = {
  en: {
    tagline: 'Small apps, freshly made.',
    byline: ['A tray of small apps by ', '.'],
    apps: 'Apps',
    croissant: { description: 'A math scratchpad and 2D grapher.', badge: 'Fresh from the oven' },
    macaron: { description: 'A to-do list, one macaron at a time.', badge: 'Open Macaron' },
    next: 'Next bake',
    loading: app => `Loading ${app}…`,
  },
  'zh-cn': {
    tagline: '小应用，新鲜现做。',
    byline: ['一碟小应用，', ' 出品。'],
    apps: '应用',
    croissant: { gloss: '可颂', description: '数学草稿纸，随手画出函数图像。', badge: '新鲜出炉' },
    macaron: { gloss: '马卡龙', description: '待办清单，做完一件，得一枚马卡龙。', badge: '打开 Macaron' },
    next: '下一炉',
    loading: app => `正在加载 ${app}…`,
  },
  fr: {
    tagline: 'De petites applis, toutes fraîches.',
    byline: ['Un plateau de petites applis signées ', '.'],
    apps: 'Applications',
    croissant: { description: 'Un brouillon de maths qui trace aussi vos courbes.', badge: 'Tout juste sorti du four' },
    macaron: { description: 'Une liste de tâches, un macaron à la fois.', badge: 'Ouvrir Macaron' },
    next: 'Prochaine fournée',
    loading: app => `Chargement de ${app}…`,
  },
};
