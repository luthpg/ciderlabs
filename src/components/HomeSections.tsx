import { site } from '../config/site';
import { type Locale, siteMeta } from '../i18n/ui';
import {
  docHref,
  getDocsIndexHref,
  getLibraryRegistryLink,
  hasEnglishLibrary,
  hasEnglishProject,
  type Library,
  localizeLibrary,
  localizeProject,
  type Project,
  projectDetailHref,
  type SiteContent,
} from '../lib/content';

export function Hero({
  counts,
  locale = 'ja',
}: {
  counts: Pick<SiteContent, 'projects' | 'articles' | 'libraries'>;
  locale?: Locale;
}) {
  const isEn = locale === 'en';
  const docsHref = getDocsIndexHref(locale);

  return (
    <section className="hero">
      <div className="shell hero-grid">
        <div>
          <p className="eyebrow">BUILD. WRITE. SHARE.</p>

          {isEn ? (
            <h1>
              Turning small friction into
              <br />
              <span className="sunset-mark">the joy of building</span>.
            </h1>
          ) : (
            <h1>
              小さな不便を、
              <br />
              <span className="sunset-mark">つくる楽しさ</span>に。
            </h1>
          )}

          {isEn ? (
            <p className="lead">
              Easing everyday rough edges with thoughtful code.
              <br />
              Building web apps and developer-focused OSS centered on GAS and
              TypeScript.
            </p>
          ) : (
            <p className="lead">
              日々の「ちょっと困った」を、コードで心地よく。
              <br />
              GASとTypeScriptを中心に、Webアプリや開発者向けOSSをつくっています。
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <a className="button primary" href="#projects">
              {isEn ? 'Explore Projects' : 'つくったものを見る'}{' '}
              <span aria-hidden="true">↓</span>
            </a>
            {!isEn && (
              <a className="button outline" href="#writing">
                技術記事を読む <span aria-hidden="true">↓</span>
              </a>
            )}
            <a className="button outline" href={docsHref}>
              {isEn ? 'Libraries & Docs' : 'ライブラリ・導入ガイド'}{' '}
              <span aria-hidden="true">→</span>
            </a>
          </div>

          <p className="hero-note">GAS · TypeScript · React · Open Source</p>
        </div>

        <div className="hero-art" aria-hidden="true">
          <div className="sun-disc" />

          <div className="code-window">
            <div className="window-bar">
              <span>● ● ●</span>
              <span>idea.ts</span>
            </div>
            <pre>
              <code>
                {'const idea = {\n' +
                  '  curiosity: true,\n' +
                  '  smallSteps: "every day",\n' +
                  '};\n\n' +
                  'build(idea)\n' +
                  '  .then(share)\n' +
                  '  .then(nextIdea);'}
              </code>
            </pre>
          </div>

          <div className="floating-card oss-card">
            <span>↗</span>
            <div>
              <strong>Open source</strong>
              <small>
                {isEn
                  ? 'Sharing tools built for real work.'
                  : 'つくった道具を、みんなへ。'}
              </small>
            </div>
          </div>

          <div className="floating-card note-card">
            <span>✳</span>
            <div>
              <strong>Learn in public.</strong>
              <small>
                {isEn
                  ? 'Notes, experiments, and takeaways.'
                  : '学びも、試行錯誤も。'}
              </small>
            </div>
          </div>
        </div>
      </div>

      <div className="shell stats">
        {(isEn
          ? [
              ['Projects', counts.projects.length, '#projects'],
              ['Libraries', counts.libraries.length, '#libraries'],
              ['Articles (JA)', counts.articles.length, '/articles/'],
            ]
          : [
              ['つくったもの', counts.projects.length, '#projects'],
              ['技術記事', counts.articles.length, '#writing'],
              ['ライブラリ', counts.libraries.length, '#libraries'],
            ]
        ).map(([label, count, href]) => (
          <a key={label} href={String(href)} className="stat-item">
            <strong>{String(count).padStart(2, '0')}</strong>
            <span>{label}</span>
          </a>
        ))}
        {isEn ? (
          <p>
            Build small.
            <br />
            Refine step by step.
          </p>
        ) : (
          <p>
            小さくつくる。
            <br />
            少しずつ、よくする。
          </p>
        )}
      </div>
    </section>
  );
}

export function getProjectMeta(project: Project) {
  const parts = project.name.split(/\s+[-—–]\s+/);
  const shortName = parts[0]?.trim() || project.name;
  const subtitle = parts[1]?.trim() || project.category;
  const slugName =
    project.slug ??
    project.librarySlug ??
    shortName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  const identName =
    shortName
      .replace(/[^a-zA-Z0-9]+(.)/g, (_, chr: string) => chr.toUpperCase())
      .replace(/^[^a-zA-Z]+/, '')
      .replace(/^[A-Z]/, (chr) => chr.toLowerCase()) || 'app';

  let host = `${slugName || 'app'}.ciderlabs.link`;
  if (project.url) {
    try {
      host = new URL(project.url).host;
    } catch {
      // ignore invalid url
    }
  }

  const tags =
    project.tags.length > 0
      ? project.tags
      : project.librarySlug
        ? ['GAS', 'TypeScript', 'CLI']
        : ['Web', 'TypeScript'];

  return {
    shortName,
    subtitle,
    slugName: slugName || 'app',
    identName,
    host,
    tags,
  };
}

export function ProjectVisual({
  project,
  large = false,
  locale = 'ja',
}: {
  project: Project;
  large?: boolean;
  locale?: Locale;
}) {
  const isEn = locale === 'en';
  const { visual } = project;
  const { shortName, subtitle, slugName, identName, host, tags } =
    getProjectMeta(project);
  const sizeClass = large ? 'featured-visual' : 'mini-visual';

  if (visual === 'poohma') {
    return (
      <div className="project-visual poohma-visual" aria-hidden="true">
        <div className="mock-app">
          <div className="mock-nav">
            <strong>
              {shortName}
              <span>●</span>
            </strong>
            <small>{subtitle}</small>
          </div>

          <p>
            {isEn
              ? 'Everything your family uses, in one place.'
              : '家族でつかう、をひとつに。'}
          </p>

          <div className="mock-account">
            <i>W</i>
            <div>
              <b>{isEn ? 'Home Wi-Fi' : 'おうちの Wi-Fi'}</b>
              <small>
                {isEn
                  ? 'Shared with family · Network'
                  : '家族に共有 · ネットワーク'}
              </small>
            </div>
            <span>↗</span>
          </div>

          <div className="mock-account">
            <i>M</i>
            <div>
              <b>{isEn ? 'Streaming Services' : '動画配信サービス'}</b>
              <small>
                {isEn
                  ? 'Shared with family · Entertainment'
                  : '家族に共有 · エンタメ'}
              </small>
            </div>
            <span>↗</span>
          </div>

          <div className="mock-safe">
            {isEn ? '⌁ Hints encrypted at rest' : '⌁ ヒントを暗号化して保存'}
          </div>
        </div>

        <span className="visual-badge">
          {isEn ? 'Clues, only for family.' : '家族だけの、手がかり。'}
        </span>
      </div>
    );
  }

  if (visual === 'webapp' || visual === 'browser') {
    return (
      <div
        className={`project-visual ${sizeClass} surface-visual`}
        aria-hidden="true"
      >
        <div className="visual-frame">
          <div className="visual-frame-bar">
            <span className="visual-dots">● ● ●</span>
            <span className="visual-address">{host}</span>
            <span className="visual-pill">{project.category}</span>
          </div>
          <div className="visual-frame-body">
            <div className="visual-app-head">
              <strong>{shortName}</strong>
              <span className="visual-status">● Ready</span>
            </div>
            <div className="visual-chip-row">
              {tags.slice(0, 3).map((tag) => (
                <span key={tag} className="visual-chip">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (visual === 'mobile' || visual === 'chat') {
    return (
      <div
        className={`project-visual ${sizeClass} surface-visual`}
        aria-hidden="true"
      >
        <div className="visual-frame">
          <div className="visual-frame-bar">
            <span className="visual-status">● {project.category}</span>
            <span className="visual-address">{shortName}</span>
          </div>
          <div className="visual-chat-list">
            <div className="visual-chat-bubble">
              <small>{tags[0] ?? project.category}</small>
              <b>{shortName}</b>
            </div>
            <div className="visual-chip-row">
              {tags.slice(0, 3).map((tag) => (
                <span key={tag} className="visual-chip">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (visual === 'api') {
    return (
      <div
        className={`project-visual ${sizeClass} terminal-visual`}
        aria-hidden="true"
      >
        <div className="visual-api-bar">
          <span className="visual-method">POST</span>
          <code>/api/{slugName}</code>
          <span className="visual-ok">200 OK</span>
        </div>
        <code>
          <span>{`{ "service": "${shortName}",`}</span>
          <br />
          <span>{`  "stack": [${tags
            .slice(0, 2)
            .map((t) => `"${t}"`)
            .join(', ')}] }`}</span>
        </code>
      </div>
    );
  }

  if (visual === 'dashboard') {
    return (
      <div
        className={`project-visual ${sizeClass} surface-visual`}
        aria-hidden="true"
      >
        <div className="visual-frame">
          <div className="visual-frame-bar">
            <strong>{shortName}</strong>
            <span className="visual-pill">{project.category}</span>
          </div>
          <div className="visual-metrics">
            {tags.slice(0, 3).map((tag, index) => (
              <div key={tag} className="visual-metric">
                <small>{tag}</small>
                <span
                  className="visual-bar"
                  style={{ width: `${90 - index * 18}%` }}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (visual === 'automation') {
    const steps = [
      project.tags[0] ?? 'CLI',
      shortName,
      project.tags[1] ?? 'Ready',
    ];
    return (
      <div
        className={`project-visual ${sizeClass} type-visual`}
        aria-hidden="true"
      >
        <small>{project.category.toUpperCase()} WORKFLOW</small>
        <div className="visual-flow">
          {steps.map((step, index) => (
            <div key={step} className="visual-flow-step">
              <span className="visual-flow-node">{step}</span>
              {index < steps.length - 1 && (
                <span className="visual-flow-arrow">→</span>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (visual === 'extension') {
    return (
      <div
        className={`project-visual ${sizeClass} surface-visual`}
        aria-hidden="true"
      >
        <div className="visual-frame">
          <div className="visual-frame-bar">
            <span className="visual-pill">🧩 Extension</span>
            <span className="visual-status">● Active</span>
          </div>
          <div className="visual-frame-body">
            <div className="visual-app-head">
              <strong>{shortName}</strong>
              <small>{project.category}</small>
            </div>
            <div className="visual-chip-row">
              {tags.slice(0, 3).map((tag) => (
                <span key={tag} className="visual-chip">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (visual === 'security') {
    return (
      <div
        className={`project-visual ${sizeClass} surface-visual`}
        aria-hidden="true"
      >
        <div className="visual-frame">
          <div className="visual-frame-bar">
            <span className="visual-status">⌁ Protected</span>
            <span className="visual-pill">{project.category}</span>
          </div>
          <div className="visual-frame-body">
            <div className="visual-app-head">
              <strong>{shortName}</strong>
              <code>•••• ••••</code>
            </div>
            <div className="visual-chip-row">
              {tags.slice(0, 3).map((tag) => (
                <span key={tag} className="visual-chip">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (visual === 'terminal') {
    const cmd = project.librarySlug
      ? `npx @ciderjs/${project.librarySlug}`
      : `run ${slugName} --${(tags[0] ?? 'app').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    return (
      <div
        className={`project-visual ${sizeClass} terminal-visual`}
        aria-hidden="true"
      >
        <code>
          <span>$ {cmd}</span>
          <br />✓ {tags[0] ?? project.category} ready
          <br />✓ {tags[1] ?? 'connected'} configured
          <br />
          <b>{shortName} is ready.</b>
        </code>
      </div>
    );
  }

  return (
    <div
      className={`project-visual ${sizeClass} type-visual`}
      aria-hidden="true"
    >
      <code>
        <small>
          {project.category.toUpperCase()} ·{' '}
          {tags.slice(0, 2).join(' / ').toUpperCase()}
        </small>
        <br />
        <b>{`const app = await ${identName}.create()`}</b>
        <br />
        <span>{subtitle}</span>
      </code>
    </div>
  );
}

function ProjectCard({
  project,
  large = false,
  locale = 'ja',
  translatedLibrarySlugs,
}: {
  project: Project;
  large?: boolean;
  locale?: Locale;
  translatedLibrarySlugs?: Set<string>;
}) {
  const isEn = locale === 'en';
  const displayProject = localizeProject(project, locale);
  const detailLocale: Locale = isEn && hasEnglishProject(project) ? 'en' : 'ja';
  const detailUrl = projectDetailHref(project, detailLocale);
  const linkedDocLocale: Locale =
    isEn &&
    project.librarySlug &&
    translatedLibrarySlugs?.has(project.librarySlug)
      ? 'en'
      : 'ja';

  return (
    <article className={`project-card ${large ? 'featured' : ''}`}>
      <ProjectVisual project={displayProject} large={large} locale={locale} />

      <div className="card-body">
        <p className="eyebrow">{displayProject.category}</p>

        <h3>
          <a href={detailUrl}>{displayProject.name}</a>
        </h3>

        <p className="whitespace-pre-line">{displayProject.description}</p>

        <div className="tags">
          {displayProject.tags.map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </div>

        <div className="card-links">
          <a href={detailUrl} className="card-action-primary">
            {isEn
              ? detailLocale === 'en'
                ? 'View details →'
                : 'View details (JA) →'
              : '詳細を見る →'}
          </a>
          {project.librarySlug && (
            <a
              href={docHref(project.librarySlug, linkedDocLocale)}
              className="card-action-secondary"
            >
              {isEn
                ? linkedDocLocale === 'en'
                  ? 'Docs →'
                  : 'Docs (JA) →'
                : '導入ガイド →'}
            </a>
          )}
          {project.url && (
            <a
              href={project.url}
              target="_blank"
              rel="noopener noreferrer"
              className="card-action-secondary"
            >
              {isEn ? 'Visit site ↗' : 'サイトを見る ↗'}
            </a>
          )}
          {project.repoUrl && (
            <a
              href={project.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="card-action-secondary"
            >
              GitHub ↗
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export function Projects({
  projects,
  libraries = [],
  locale = 'ja',
}: {
  projects: Project[];
  libraries?: Library[];
  locale?: Locale;
}) {
  const isEn = locale === 'en';
  const main = projects.find((project) => project.featured) ?? projects[0];
  const translatedLibrarySlugs = new Set(
    libraries.filter(hasEnglishLibrary).map((lib) => lib.slug),
  );

  return (
    <section id="projects" className="section shell">
      <div className="section-heading">
        <div>
          <p className="eyebrow">01 / PROJECTS</p>
          {isEn ? (
            <h2>Built from everyday needs.</h2>
          ) : (
            <h2>
              「あったらいいな」を、
              <wbr />
              つくりました。
            </h2>
          )}
        </div>
        <p>
          {isEn
            ? 'Apps and developer tools born from real-world friction.'
            : '日々の困りごとから生まれた、アプリと開発ツール。'}
        </p>
      </div>

      {main && (
        <div className="projects-grid">
          <ProjectCard
            project={main}
            large
            locale={locale}
            translatedLibrarySlugs={translatedLibrarySlugs}
          />

          <div className="side-projects">
            {projects
              .filter((project) => project.id !== main.id)
              .map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  locale={locale}
                  translatedLibrarySlugs={translatedLibrarySlugs}
                />
              ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function Libraries({
  libraries,
  locale = 'ja',
}: {
  libraries: Library[];
  locale?: Locale;
}) {
  const isEn = locale === 'en';
  const docsHref = getDocsIndexHref(locale);
  const featuredLibraries = libraries.slice(0, 4);
  const bannerLibraries = libraries.slice(0, 2);
  const resolveDocHref = (library: Library) =>
    isEn && hasEnglishLibrary(library)
      ? docHref(library.slug, 'en')
      : docHref(library.slug, 'ja');

  return (
    <section id="libraries" className="section shell">
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            {isEn ? '02 / OPEN SOURCE' : '03 / OPEN SOURCE'}
          </p>
          {isEn ? (
            <h2>Tools that make development smoother.</h2>
          ) : (
            <h2>
              開発が、
              <wbr />
              少し快適になる道具。
            </h2>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <p>
            {isEn
              ? 'Built for my own workflows, packaged cleanly for others.'
              : '自分のためにつくったものを、誰かにも使えるかたちで。'}
          </p>
          <a className="text-link" href={docsHref}>
            {isEn
              ? `All libraries (${libraries.length}) →`
              : `ライブラリ一覧（全${libraries.length}件） →`}
          </a>
        </div>
      </div>

      <div className="library-grid">
        {featuredLibraries.map((rawLibrary) => {
          const library = localizeLibrary(rawLibrary, locale);
          const registryLink = getLibraryRegistryLink(library.npmUrl, locale);
          const href = resolveDocHref(rawLibrary);
          const isFallbackJa = isEn && !hasEnglishLibrary(rawLibrary);
          return (
            <article className="library-card" key={library.id}>
              <div className="flex items-center justify-between gap-4">
                <span className="package-icon" aria-hidden="true">
                  ⌘
                </span>
                <span className="tag">{library.category}</span>
              </div>

              <h3>
                <a href={href}>{library.name}</a>
              </h3>
              <p>{library.description}</p>

              <div className="install">
                <code>{library.command}</code>
                <button
                  type="button"
                  className="copy-btn"
                  data-copy={library.command}
                  aria-label={
                    isEn
                      ? `Copy install command for ${library.name}`
                      : `${library.name}のインストールコマンドをコピー`
                  }
                >
                  <svg
                    className="copy-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                  </svg>
                  <svg
                    className="check-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                  <span className="copy-label">{isEn ? 'Copy' : 'コピー'}</span>
                </button>
              </div>

              <div className="card-links">
                <a href={href}>
                  {isEn
                    ? isFallbackJa
                      ? 'Docs (JA) →'
                      : 'Docs →'
                    : '導入ガイド →'}
                </a>
                <a
                  href={library.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GitHub ↗
                </a>
                {registryLink && (
                  <a
                    href={registryLink.href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {registryLink.shortLabel} ↗
                  </a>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {libraries.length > featuredLibraries.length && (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <a className="button outline" href={docsHref}>
            {isEn
              ? `View all libraries (${libraries.length})`
              : `すべてのライブラリを見る（全${libraries.length}件）`}{' '}
            <span aria-hidden="true">→</span>
          </a>
        </div>
      )}

      {libraries.length > 0 && (
        <div className="docs-banner">
          <div>
            <p className="eyebrow">GET STARTED</p>
            {isEn ? (
              <h3>Start building right away.</h3>
            ) : (
              <h3>
                「使ってみよう」を、
                <wbr />
                ここから。
              </h3>
            )}
            <p>
              {isEn
                ? 'Guides covering installation through first-step workflows and API references.'
                : 'インストールから最初の一歩まで、日本語の導入ガイドで解説しています。'}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a className="button primary" href={docsHref}>
              {isEn
                ? `Browse all docs (${libraries.length})`
                : `すべての導入ガイドを見る（全${libraries.length}件）`}{' '}
              <span aria-hidden="true">→</span>
            </a>
            {bannerLibraries.map((library) => (
              <a
                key={library.id}
                className="button outline"
                href={resolveDocHref(library)}
              >
                {isEn ? `${library.name} Docs` : `${library.name} の導入ガイド`}{' '}
                <span aria-hidden="true">→</span>
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function About({
  projects = [],
  libraries = [],
  locale = 'ja',
}: {
  projects?: Project[];
  libraries?: Library[];
  locale?: Locale;
}) {
  const isEn = locale === 'en';
  const docsHref = getDocsIndexHref(locale);
  const resolveDocHref = (library: Library) =>
    isEn && hasEnglishLibrary(library)
      ? docHref(library.slug, 'en')
      : docHref(library.slug, 'ja');
  const resolveProjHref = (project: Project) =>
    isEn && hasEnglishProject(project)
      ? projectDetailHref(project, 'en')
      : projectDetailHref(project, 'ja');

  return (
    <section id="about" className="about-section">
      <div className="shell about-grid">
        <div>
          <p className="eyebrow">BEHIND THE CODE</p>
          {isEn ? (
            <h2>
              Always building,
              <br />
              always learning.
            </h2>
          ) : (
            <h2>
              つくる人も、
              <br />
              学びの途中です。
            </h2>
          )}
        </div>

        <div>
          <p>{siteMeta[locale].about}</p>
          <p className="mt-4">
            {isEn
              ? 'I believe in dogfooding what I build and sharing the resulting insights openly as OSS packages and technical writing.'
              : '実際に自分で使いながら試行錯誤し、得られた知見をOSSや技術記事として公開する循環を大切にしています。'}
          </p>

          <dl className="about-highlights">
            {libraries.length > 0 && (
              <div>
                <dt>
                  {isEn
                    ? 'Open-source developer libraries'
                    : '開発者向けOSS・ライブラリの提供'}
                </dt>
                {isEn ? (
                  <dd>
                    Designing packages to improve daily developer experience,
                    including{' '}
                    {libraries.slice(0, 3).map((lib, index) => (
                      <span key={lib.id}>
                        {index > 0 && ', '}
                        <a href={resolveDocHref(lib)}>{lib.name}</a>
                      </span>
                    ))}
                    {libraries.length > 3 ? (
                      <>
                        {' '}
                        and{' '}
                        <a href={docsHref}>
                          {libraries.length} open-source libraries in total
                        </a>
                        .
                      </>
                    ) : (
                      '.'
                    )}
                  </dd>
                ) : (
                  <dd>
                    日々の開発体験を改善するツールやライブラリを設計し、
                    {libraries.slice(0, 3).map((lib, index) => (
                      <span key={lib.id}>
                        {index > 0 && '・'}
                        <a href={docHref(lib.slug)}>{lib.name}</a>
                      </span>
                    ))}
                    {libraries.length > 3 ? (
                      <>
                        {' '}
                        ほか
                        <a href={docsHref}>
                          全{libraries.length}件のOSSライブラリ
                        </a>
                      </>
                    ) : (
                      ' として公開しています。'
                    )}
                    {libraries.length > 3 && 'を公開しています。'}
                  </dd>
                )}
              </div>
            )}
            {projects.length > 0 && (
              <div>
                <dt>
                  {isEn
                    ? 'Apps solving everyday friction'
                    : '日常の不便を解消するアプリケーション開発'}
                </dt>
                {isEn ? (
                  <dd>
                    Building personal projects that balance security and
                    usability, such as{' '}
                    {projects
                      .filter((proj) => !proj.librarySlug)
                      .map((proj, index) => {
                        const shortName =
                          proj.name.split(/\s+[-—–]\s+/)[0]?.trim() ||
                          proj.name;
                        return (
                          <span key={proj.id}>
                            {index > 0 && ', '}
                            <a href={resolveProjHref(proj)}>{shortName}</a>
                          </span>
                        );
                      })}
                    .
                  </dd>
                ) : (
                  <dd>
                    安全性と使いやすさの両立を意識しながら、
                    {projects
                      .filter((proj) => !proj.librarySlug)
                      .map((proj, index) => {
                        const shortName =
                          proj.name.split(/\s+[-—–]\s+/)[0]?.trim() ||
                          proj.name;
                        return (
                          <span key={proj.id}>
                            {index > 0 && '・'}
                            <a href={projectDetailHref(proj)}>{shortName}</a>
                          </span>
                        );
                      })}{' '}
                    などの個人開発に取り組んでいます。
                  </dd>
                )}
              </div>
            )}
            <div>
              <dt>{isEn ? 'Activity & Contact' : '活動サマリー・連絡先'}</dt>
              {isEn ? (
                <dd>
                  Find aggregated GitHub, Zenn, and Qiita activity on{' '}
                  <a
                    href={site.lapras}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    LAPRAS ↗
                  </a>
                  , or reach out on X at{' '}
                  <a href={site.x} target="_blank" rel="noopener noreferrer">
                    {site.xHandle} ↗
                  </a>
                  .
                </dd>
              ) : (
                <dd>
                  GitHub・Zenn・Qiita
                  のアウトプットを集約した自動ポートフォリオは{' '}
                  <a
                    href={site.lapras}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    LAPRAS ↗
                  </a>
                  、ご連絡や日々の発信は X（旧Twitter）の{' '}
                  <a href={site.x} target="_blank" rel="noopener noreferrer">
                    {site.xHandle} ↗
                  </a>{' '}
                  からご覧いただけます。
                </dd>
              )}
            </div>
          </dl>

          <div className="about-sign">
            <strong>
              {site.author}
              <span> / developer</span>
            </strong>
            <a href={site.github} target="_blank" rel="noopener noreferrer">
              GitHub ↗
            </a>
            <a href={site.zenn} target="_blank" rel="noopener noreferrer">
              Zenn ↗
            </a>
            <a href={site.qiita} target="_blank" rel="noopener noreferrer">
              Qiita ↗
            </a>
            <a href={site.lapras} target="_blank" rel="noopener noreferrer">
              LAPRAS ↗
            </a>
            <a href={site.x} target="_blank" rel="noopener noreferrer">
              X ({site.xHandle}) ↗
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
