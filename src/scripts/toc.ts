const tocNavs = Array.from(
  document.querySelectorAll<HTMLElement>('[data-toc-nav]'),
);

if (tocNavs.length > 0) {
  const siteHeader = document.querySelector<HTMLElement>('.site-header');
  const stickyBar = document.querySelector<HTMLElement>(
    '[data-sticky-toc-bar]',
  );
  const stickySentinel = document.querySelector<HTMLElement>(
    '[data-sticky-toc-sentinel]',
  );
  const stickyDetails =
    document.querySelector<HTMLDetailsElement>('[data-sticky-toc]');
  const currentLabel =
    document.querySelector<HTMLElement>('[data-toc-current]');
  const defaultLabel = currentLabel?.dataset.defaultLabel ?? 'このページの内容';

  const linkMap = new Map<string, HTMLAnchorElement[]>();
  const headingIds: string[] = [];

  for (const nav of tocNavs) {
    const links = nav.querySelectorAll<HTMLAnchorElement>('a[data-toc-id]');
    for (const link of links) {
      const id = link.dataset.tocId;
      if (!id) continue;
      let list = linkMap.get(id);
      if (!list) {
        list = [];
        linkMap.set(id, list);
        headingIds.push(id);
      }
      list.push(link);
    }
  }

  const headings = headingIds
    .map((id) => {
      const el = document.getElementById(id);
      if (!el) return null;
      const firstLink = linkMap.get(id)?.[0];
      const text =
        firstLink?.textContent?.trim() || el.textContent?.trim() || '';
      return { id, el, text };
    })
    .filter(
      (item): item is { id: string; el: HTMLElement; text: string } =>
        item != null,
    );

  let activeId: string | null = null;
  let isStuck = false;
  let rafId = 0;

  const getOffset = (): number => {
    const headerHeight = siteHeader?.getBoundingClientRect().height ?? 72;
    const barRect = stickyBar?.getBoundingClientRect();
    const barHeight =
      barRect && barRect.height > 0 && stickyBar
        ? Number.parseFloat(getComputedStyle(stickyBar).height) || 0
        : 0;
    return headerHeight + barHeight + 24;
  };

  const applyActiveHeading = (
    next: { id: string; text: string } | null,
  ): void => {
    const nextId = next?.id ?? null;
    if (nextId === activeId) return;

    if (activeId) {
      for (const link of linkMap.get(activeId) ?? []) {
        link.removeAttribute('aria-current');
      }
    }

    if (nextId) {
      for (const link of linkMap.get(nextId) ?? []) {
        link.setAttribute('aria-current', 'location');
      }
    }

    activeId = nextId;

    if (currentLabel) {
      currentLabel.textContent = next?.text || defaultLabel;
      currentLabel.dataset.hasActive = next ? 'true' : 'false';
    }
  };

  const updateState = (): void => {
    rafId = 0;

    if (stickyBar && stickySentinel) {
      const headerHeight = siteHeader?.getBoundingClientRect().height ?? 72;
      const nextStuck =
        stickySentinel.getBoundingClientRect().bottom <= headerHeight + 1;
      if (nextStuck !== isStuck) {
        isStuck = nextStuck;
        stickyBar.dataset.stuck = isStuck ? 'true' : 'false';
      }
    }

    if (headings.length === 0) return;

    const atBottom =
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 24;

    if (atBottom) {
      const last = headings[headings.length - 1];
      if (last) {
        applyActiveHeading({ id: last.id, text: last.text });
      }
      return;
    }

    const offset = getOffset();
    let current: { id: string; text: string } | null = null;

    for (const heading of headings) {
      if (heading.el.getBoundingClientRect().top <= offset) {
        current = { id: heading.id, text: heading.text };
      } else {
        break;
      }
    }

    applyActiveHeading(current);
  };

  const scheduleUpdate = (): void => {
    if (rafId !== 0) return;
    rafId = window.requestAnimationFrame(updateState);
  };

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate, { passive: true });
  window.addEventListener('hashchange', scheduleUpdate);
  updateState();

  if (stickyDetails) {
    const closeStickyToc = (): void => {
      stickyDetails.removeAttribute('open');
    };

    stickyDetails.addEventListener('click', (event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('a[data-toc-id]')) {
        closeStickyToc();
      }
    });

    document.addEventListener('click', (event) => {
      if (!stickyDetails.open) return;
      const target = event.target as Node | null;
      if (target && !stickyDetails.contains(target)) {
        closeStickyToc();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && stickyDetails.open) {
        closeStickyToc();
        stickyDetails.querySelector<HTMLElement>('summary')?.focus();
      }
    });
  }
}
