import { navigation, site } from '../config/site';

export type Locale = 'ja' | 'en';

export const DEFAULT_LOCALE: Locale = 'ja';
export const SUPPORTED_LOCALES: readonly Locale[] = ['ja', 'en'];

export interface LocalizedSiteMeta {
  title: string;
  description: string;
  tagline: string;
  about: string;
  ogLocale: string;
  homeHref: string;
}

export const siteMeta: Record<Locale, LocalizedSiteMeta> = {
  ja: {
    title: site.title,
    description: site.description,
    tagline: '小さな不便を、つくる楽しさに。',
    about: site.about,
    ogLocale: 'ja_JP',
    homeHref: '/',
  },
  en: {
    title: 'ciderlabs — Turning small friction into the joy of building.',
    description:
      'Portfolio of luth. Open-source libraries for Google Apps Script & TypeScript, personal web apps, and developer documentation.',
    tagline: 'Turning small friction into the joy of building.',
    about:
      'Building developer tools, personal web apps, and open-source libraries centered on Google Apps Script (GAS) and TypeScript to remove everyday manual friction.',
    ogLocale: 'en_US',
    homeHref: '/en/',
  },
};

export function getNavigation(
  locale: Locale,
): readonly { href: string; label: string }[] {
  if (locale === 'ja') return navigation;
  return [
    { href: '/en/#projects', label: 'Projects' },
    { href: '/en/#writing', label: 'Articles' },
    { href: '/en/#libraries', label: 'Libraries' },
    { href: '/en/#about', label: 'About' },
  ];
}

export const uiText = {
  ja: {
    skipToContent: '本文へ移動',
    brandAriaLabel: 'ciderlabs ホーム',
    mainNavLabel: 'メインナビゲーション',
    mobileNavLabel: 'モバイルナビゲーション',
    openMenuLabel: 'メニューを開く',
    darkModeLabel: 'ダークモードに切り替え',
    siteLinksLabel: 'サイトリンク',
    docsListLabel: 'ライブラリ一覧',
    articlesListLabel: '技術記事一覧',
    langSwitchText: 'EN',
    langSwitchAriaLabel: 'Switch to English',
    langSwitchMobileLabel: 'English (EN)',
    copyLabel: 'コピー',
    copiedLabel: 'コピー済み',
    copyMarkdownLabel: 'Markdownでコピー',
    copyMarkdownAriaLabel: 'ページ本文をMarkdown形式でコピー',
    shareLabel: '共有',
    shareCopiedLabel: 'URLをコピーしました',
    tocLabel: '目次',
    tocTitle: 'このページの内容',
    tocAriaLabel: 'ページ内の目次',
  },
  en: {
    skipToContent: 'Skip to content',
    brandAriaLabel: 'ciderlabs home',
    mainNavLabel: 'Main navigation',
    mobileNavLabel: 'Mobile navigation',
    openMenuLabel: 'Open menu',
    darkModeLabel: 'Switch to dark mode',
    siteLinksLabel: 'Site links',
    docsListLabel: 'Libraries',
    articlesListLabel: 'Articles',
    langSwitchText: 'JA',
    langSwitchAriaLabel: '日本語に切り替え',
    langSwitchMobileLabel: '日本語 (JA)',
    copyLabel: 'Copy',
    copiedLabel: 'Copied',
    copyMarkdownLabel: 'Copy as Markdown',
    copyMarkdownAriaLabel: 'Copy page content as Markdown',
    shareLabel: 'Share',
    shareCopiedLabel: 'URL copied',
    tocLabel: 'TOC',
    tocTitle: 'On this page',
    tocAriaLabel: 'Table of contents',
  },
} as const;
