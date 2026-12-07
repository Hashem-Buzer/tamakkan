// Projects shown in the work section. One folder per category.
// `slug` becomes /work/<slug>. Folder colours come from the site palette.
// The folders are drawn with WebGL, which parses real colour values, so these stay hex.
// They are the only raw colours allowed outside global.css: keep them in step with the theme.

export const workCategories = [
  // biome-ignore lint/plugin: WebGL folder needs a real hex colour (primary red)
  { id: 'frontend', label: 'Frontend / Web', short: 'Web', color: '#9b2c2c' },
  // biome-ignore lint/plugin: WebGL folder needs a real hex colour (dark red, forest-800)
  { id: 'desktop', label: 'Desktop App', short: 'Desktop', color: '#7f1d1d' },
  // biome-ignore lint/plugin: WebGL folder needs a real hex colour (amber accent, plum-700)
  { id: 'marketing', label: 'Digital Marketing', short: 'Marketing', color: '#b45309' }
];

// biome-ignore lint/plugin: WebGL folder needs a real hex colour (paper)
export const folderPaperColor = '#ffffff';

// Keep in step with src/content/work/*.md (one entry per file, same slug).
export const projects = [
  {
    slug: 'national-safety-authority-service-affairs',
    title: 'Service Affairs: National Safety Authority',
    category: 'desktop',
    year: '2025–26',
    summary: 'A desktop application that moved the Service Affairs office of the National Safety Authority, Eastern Region Branch, from paper forms to an automated workflow.',
    tags: ['C#', 'WPF', 'Windows Forms', 'SQL Server']
  },
  {
    slug: 'fashion-designer-social-media',
    title: 'Social Media for a Fashion Designer',
    category: 'marketing',
    year: 'Ongoing',
    summary: "I'm the social media specialist for a fashion designer, writing posts and captions for Instagram and Facebook.",
    tags: ['Instagram', 'Facebook', 'Content Writing']
  }
];
