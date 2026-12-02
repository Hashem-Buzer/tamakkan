// Content from Nordin_CV.pdf, in both languages. Edit here to update the site.
import type { Lang } from '../i18n/ui';

export const contact = {
  email: 'nourualsalik@gmail.com',
  phone: '+218 91 291 4039',
  phoneHref: 'tel:+218912914039',
  whatsappHref: 'https://wa.me/218912914039',
};

export const cv = {
  ar: {
    name: 'نورالدين السالك الأزرق',
    role: 'طالب تقنية معلومات',
    location: 'زليتن، ليبيا',
    profile:
      'طالب تقنية معلومات في الجامعة الأسمرية الإسلامية، لدي خبرة عملية في بناء صفحات الويب باستخدام HTML وأساس في برمجة Java وقواعد البيانات. أحب التعلّم والعمل ضمن فريق، وأسعى لاكتساب خبرة عملية في تطوير البرمجيات وتقنية المعلومات.',
    education: {
      degree: 'بكالوريوس تقنية المعلومات (قيد الدراسة)',
      school: 'كلية تقنية المعلومات، الجامعة الأسمرية الإسلامية، زليتن',
      years: '2022 – الآن',
      coursework: ['برمجة Java', 'قواعد البيانات', 'تطوير الويب'],
    },
    skills: ['HTML', 'Java (أساسيات)', 'قواعد البيانات', 'حل المشكلات', 'العمل الجماعي', 'سرعة التعلّم'],
    languages: [
      { name: 'العربية', level: 'اللغة الأم' },
      { name: 'الإنجليزية', level: '' },
    ],
  },
  en: {
    name: 'Nordin Alsalik Alazraq',
    role: 'Information Technology Student',
    location: 'Zliten, Libya',
    profile:
      'Motivated Information Technology student at Al-Asmariya Islamic University with hands-on experience building web pages with HTML and a foundation in Java programming and databases. Eager to learn, work in a team, and gain practical experience in software development and IT.',
    education: {
      degree: 'Bachelor of Information Technology (in progress)',
      school: 'Faculty of Information Technology, Al-Asmariya Islamic University, Zliten',
      years: '2022 – Present',
      coursework: ['Java Programming', 'Databases', 'Web Development'],
    },
    skills: ['HTML', 'Java (fundamentals)', 'Databases', 'Problem Solving', 'Teamwork', 'Fast Learner'],
    languages: [
      { name: 'Arabic', level: 'Native' },
      { name: 'English', level: '' },
    ],
  },
} satisfies Record<Lang, unknown>;
