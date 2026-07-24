/**
 * TheNutriApp Legal Platform — shared client logic
 * Used by both index.html and article.html
 */

const Legal = (() => {

  /** Load the manifest that lists every article (single source of truth) */
  async function loadManifest() {
    const res = await fetch('/content/manifest.json');
    if (!res.ok) throw new Error('Could not load article manifest');
    const data = await res.json();
    return data.articles;
  }

  /**
   * Parse a markdown file's YAML-ish frontmatter block:
   * ---
   * title: Terms of Use
   * updated: July 16, 2026
   * readTime: 20 min read
   * summary: ...
   * ---
   * (markdown body follows)
   */
  function parseFrontmatter(raw) {
    const match = raw.match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
    if (!match) return { meta: {}, body: raw };

    const [, block, body] = match;
    const meta = {};
    block.split('\n').forEach(line => {
      const idx = line.indexOf(':');
      if (idx === -1) return;
      const key = line.slice(0, idx).trim();
      const value = line.slice(idx + 1).trim();
      meta[key] = value;
    });
    return { meta, body: body.trim() };
  }

  /**
   * Minimal markdown -> HTML renderer.
   * Covers everything used in these legal documents: headings, paragraphs,
   * bold/italic, links, lists, hr, blockquote, inline code.
   * (No external dependency, so the page has zero third-party runtime deps.)
   */
  function renderMarkdown(md) {
    const lines = md.split('\n');
    let html = '';
    let inList = null; // 'ul' | 'ol' | null
    let inParagraph = [];

    const flushParagraph = () => {
      if (inParagraph.length) {
        html += `<p>${inlineFormat(inParagraph.join(' '))}</p>\n`;
        inParagraph = [];
      }
    };
    const closeList = () => {
      if (inList) { html += `</${inList}>\n`; inList = null; }
    };

    for (let raw of lines) {
      const line = raw.trimEnd();

      if (line.trim() === '') { flushParagraph(); closeList(); continue; }

      if (/^---+$/.test(line.trim())) {
        flushParagraph(); closeList();
        html += '<hr>\n';
        continue;
      }

      const h = line.match(/^(#{1,4})\s+(.*)$/);
      if (h) {
        flushParagraph(); closeList();
        const level = Math.max(2, Math.min(4, h[1].length));
        html += `<h${level}>${inlineFormat(h[2])}</h${level}>\n`;
        continue;
      }

      const bq = line.match(/^>\s?(.*)$/);
      if (bq) {
        flushParagraph(); closeList();
        html += `<blockquote><p>${inlineFormat(bq[1])}</p></blockquote>\n`;
        continue;
      }

      const ul = line.match(/^[-*]\s+(.*)$/);
      if (ul) {
        flushParagraph();
        if (inList !== 'ul') { closeList(); html += '<ul>\n'; inList = 'ul'; }
        html += `<li>${inlineFormat(ul[1])}</li>\n`;
        continue;
      }

      const ol = line.match(/^\d+\.\s+(.*)$/);
      if (ol) {
        flushParagraph();
        if (inList !== 'ol') { closeList(); html += '<ol>\n'; inList = 'ol'; }
        html += `<li>${inlineFormat(ol[1])}</li>\n`;
        continue;
      }

      inParagraph.push(line);
    }
    flushParagraph();
    closeList();
    return html;
  }

  function inlineFormat(text) {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
  }

  /** Add stable heading IDs and build the sticky "On this page" navigation. */
  function buildTableOfContents(contentEl, navEl) {
    if (!contentEl || !navEl) return;

    const usedIds = new Set();
    const headings = [...contentEl.querySelectorAll('h2, h3, h4')];

    navEl.innerHTML = headings.map((heading, index) => {
      const baseId = heading.textContent
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-') || `section-${index + 1}`;
      let id = baseId;
      let suffix = 2;
      while (usedIds.has(id)) id = `${baseId}-${suffix++}`;
      usedIds.add(id);
      heading.id = id;

      return `<a class="on-this-page__link on-this-page__link--${heading.tagName.toLowerCase()}" href="#${id}">${heading.textContent}</a>`;
    }).join('');

    const links = [...navEl.querySelectorAll('a')];
    if (!headings.length) {
      navEl.closest('.on-this-page').hidden = true;
      return;
    }

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        links.forEach(link => link.classList.toggle('is-active', link.hash === `#${entry.target.id}`));
      });
    }, { rootMargin: '-18% 0px -72% 0px' });

    headings.forEach(heading => observer.observe(heading));
  }

  /** Build breadcrumb markup. trail = [{label, href?}] — last item has no href */
  function renderBreadcrumbs(trail) {
    return trail.map((item, i) => {
      const isLast = i === trail.length - 1;
      const sep = i > 0 ? '<span class="docket__sep">/</span>' : '';
      const node = isLast
        ? `<span class="docket__current" aria-current="page">${item.label}</span>`
        : `<a href="${item.href}">${item.label}</a>`;
      return sep + node;
    }).join(' ');
  }

  /** Wire up save / print / share buttons found on the page */
  function bindArticleActions(root = document) {
    const printBtn = root.querySelector('[data-action="print"]');
    const saveBtn = root.querySelector('[data-action="save"]');
    const shareBtn = root.querySelector('[data-action="share"]');

    if (printBtn) {
      printBtn.addEventListener('click', () => window.print());
    }

    if (saveBtn) {
      // "Save" = download the current page as a standalone HTML file
      saveBtn.addEventListener('click', () => {
        const html = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
        const blob = new Blob([html], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const slug = (document.body.dataset.slug || 'document');
        a.href = url;
        a.download = `thenutriapp-${slug}.html`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast('Saved to your downloads');
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', async () => {
        const url = window.location.href;
        const title = document.title;
        if (navigator.share) {
          try {
            await navigator.share({ title, url });
            return;
          } catch (err) {
            if (err && err.name === 'AbortError') return; // user cancelled
          }
        }
        try {
          await navigator.clipboard.writeText(url);
          showToast('Link copied to clipboard');
        } catch {
          showToast(url);
        }
      });
    }
  }

  let toastTimer = null;
  function showToast(message) {
    let toast = document.querySelector('.toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'toast';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    requestAnimationFrame(() => toast.classList.add('is-visible'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2200);
  }

  return { loadManifest, parseFrontmatter, renderMarkdown, buildTableOfContents, renderBreadcrumbs, bindArticleActions, showToast };
})();
