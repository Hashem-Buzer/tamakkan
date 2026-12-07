// Every project on the site lives here. To add one, add an object to `projects`.
// The types below make `astro check` (and so the build) fail if a field is missing,
// a tag is misspelled, or a language is left out.
import type { Lang } from '../i18n/ui';

/** Tags a project can have. Add a new tag here first, with its label in both languages. */
export const tags = {
  html: { ar: 'HTML', en: 'HTML' },
  css: { ar: 'CSS', en: 'CSS' },
  astro: { ar: 'Astro', en: 'Astro' },
  react: { ar: 'React', en: 'React' },
  tailwind: { ar: 'Tailwind', en: 'Tailwind' },
  bilingual: { ar: 'ثنائي اللغة', en: 'Bilingual' },
} as const satisfies Record<string, Record<Lang, string>>;

export type TagId = keyof typeof tags;

/** Text that must exist in both Arabic and English. */
type Localized = Record<Lang, string>;

export interface Project {
  /** Used in the URL later (/en/projects/<slug>/). Lowercase, words joined by dashes. */
  slug: string;
  title: Localized;
  summary: Localized;
  /** What I did, one short line each. */
  points: Record<Lang, readonly string[]>;
  tags: readonly TagId[];
  /** Live site or code, if public. */
  url?: string;
}

export const projects = [
  {
    slug: 'bayt-al-qahwa',
    title: { ar: 'بيت القهوة', en: 'Bayt Al Qahwa' },
    summary: {
      ar: 'موقع لمقهى صغير في الحي: القائمة والأسعار ومواعيد العمل والعنوان، مع وضع ليلي.',
      en: 'A site for a small neighborhood coffee house: menu, prices, opening hours and address, with a dark mode.',
    },
    points: {
      ar: [
        'صممت الصفحة بألوان وخطوط خاصة بالمقهى.',
        'جعلتها تعمل على الهاتف وتحترم إعدادات الوضع الليلي وتقليل الحركة.',
      ],
      en: [
        'Designed the page with the café’s own colours and fonts.',
        'Made it work on phones and respect dark mode and reduced-motion settings.',
      ],
    },
    tags: ['html', 'css', 'react', 'tailwind'],
  },
  {
    slug: 'portfolio',
    title: { ar: 'معرض أعمالي', en: 'This portfolio' },
    summary: {
      ar: 'هذا الموقع: بالعربية والإنجليزية، مع نموذج تواصل وزر واتساب.',
      en: 'This site: in Arabic and English, with a contact form and a WhatsApp button.',
    },
    points: {
      ar: [
        'بنيت الصفحات بلغتين، من اليمين لليسار ومن اليسار لليمين.',
        'أضفت نموذج تواصل يتحقق من الحقول قبل الإرسال.',
      ],
      en: [
        'Built every page in two languages, right to left and left to right.',
        'Added a contact form that checks each field before sending.',
      ],
    },
    tags: ['astro', 'tailwind', 'bilingual'],
  },
  {
    slug: 'html-web-project',
    title: { ar: 'مشروع ويب بلغة HTML', en: 'HTML Web Project' },
    summary: {
      ar: 'موقع متعدد الصفحات بلغة HTML، منظم وسهل التصفح.',
      en: 'A multi-page website in HTML, structured and easy to navigate.',
    },
    points: {
      ar: [
        'بنيت موقعاً باستخدام HTML بصفحات منظّمة وسهلة التصفح.',
        'نظّمت محتوى الصفحات بالعناوين والروابط والقوائم والصور والجداول.',
      ],
      en: [
        'Built a website using HTML, creating structured and easy-to-navigate web pages.',
        'Organized page content with headings, links, lists, images and tables.',
      ],
    },
    tags: ['html'],
  },
] as const satisfies readonly Project[];

/** Tags that at least one project uses, in the order they are declared above. */
export const usedTags = (Object.keys(tags) as TagId[]).filter((tag) =>
  projects.some((p) => (p.tags as readonly TagId[]).includes(tag)),
);
