/* NOVA cross-page navigation and rank-to-rank journey. Homepage markup is intentionally untouched. */
(() => {
  'use strict';
  const path = window.location.pathname;
  const isRank = /\/ranks\/\d{2}-[^/]+\.html$/.test(path);
  const prefix = isRank ? '../' : '';
  const file = path.split('/').pop() || 'index.html';
  const links = [
    ['Головна', prefix + 'index.html', 'index.html'],
    ['Ранги', prefix + 'index.html#ranks', 'ranks'],
    ['Галактика', prefix + 'galaxy-map.html', 'galaxy-map.html'],
    ['Бюджет', prefix + 'budget.html', 'budget.html'],
    ['Алея слави', prefix + 'hall-of-fame.html', 'hall-of-fame.html'],
    ['Кодекс NOVA', prefix + 'rules.html', 'rules.html'],
    ['Музика', 'https://naumqq.github.io/', 'music']
  ];
  const rankFiles = [
    '01-iskra.html','02-zirochka.html','03-kometa.html','04-zirka.html','05-meteor.html',
    '06-suzirya.html','07-suputnyk.html','08-planeta.html','09-sonce.html','10-kosmos.html'
  ];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function normalizeHref(value) {
    const raw = String(value || '').replace(/^\.\//, '');
    if (raw === '#home' || raw === 'index.html') return 'index.html#home';
    if (raw === '#ranks') return 'index.html#ranks';
    return raw;
  }
  function addLink(nav, label, href, key) {
    if ([...nav.querySelectorAll('a')].some(a => normalizeHref(a.getAttribute('href')) === normalizeHref(href) || a.dataset.novaKey === key)) return;
    const a = document.createElement('a');
    a.href = href; a.textContent = label; a.dataset.novaKey = key;
    if (key === 'music') { a.className = 'nova-music-link'; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    if ((key === file) || (key === 'ranks' && isRank)) a.setAttribute('aria-current','page');
    nav.appendChild(a);
  }
  function buildHeader() {
    const existingHeader = document.querySelector('header.topbar');
    if (isRank) {
      document.querySelector('.back-home')?.remove();
      const header = document.createElement('header');
      header.className = 'nova-universe-header';
      header.innerHTML = '<a class="nova-universe-brand" href="' + prefix + 'index.html" aria-label="NOVA — на головну"><img src="' + prefix + 'assets/favicon.png" width="34" height="34" alt=""><span>NOVA<small>TEAMQQ · FAMILY</small></span></a><button class="nova-universe-toggle" type="button" aria-label="Відкрити навігацію" aria-expanded="false">☰</button><nav class="nova-universe-links" aria-label="Навігація NOVA"></nav>';
      document.body.insertBefore(header, document.body.firstChild);
      const nav = header.querySelector('nav');
      links.forEach(([label, href, key]) => addLink(nav, label, href, key));
      return;
    }
    if (file === 'galaxy-map.html') {
      const menu = document.createElement('div'); menu.className = 'nova-map-menu';
      menu.innerHTML = '<button class="nova-universe-toggle" type="button" aria-label="Відкрити навігацію" aria-expanded="false">NOVA MENU</button><nav class="nova-universe-links" aria-label="Навігація NOVA"></nav>';
      document.body.appendChild(menu);
      const nav = menu.querySelector('nav');
      links.forEach(([label, href, key]) => addLink(nav, label, href, key));
      return;
    }
    if (!existingHeader) return;
    let nav = existingHeader.querySelector('nav');
    if (!nav) {
      nav = document.createElement('nav');
      nav.className = 'nova-universe-links';
      nav.setAttribute('aria-label','Навігація NOVA');
      existingHeader.appendChild(nav);
    } else {
      nav.classList.add('nova-universe-links');
    }
    links.forEach(([label, href, key]) => addLink(nav, label, href, key));
    if (!existingHeader.querySelector('.nova-universe-toggle')) {
      const toggle = existingHeader.querySelector('.menu-toggle') || document.createElement('button');
      toggle.classList.add('nova-universe-toggle'); toggle.type = 'button';
      toggle.setAttribute('aria-label','Відкрити навігацію'); toggle.setAttribute('aria-expanded','false');
      if (!toggle.textContent.trim()) toggle.textContent='☰';
      if (!toggle.isConnected) existingHeader.appendChild(toggle);
    }
  }
  function addRankPager() {
    if (!isRank) return;
    const current = rankFiles.indexOf(file);
    if (current < 0) return;
    const main = document.querySelector('main');
    if (!main || main.querySelector('.nova-rank-pager')) return;
    const pager = document.createElement('nav');
    pager.className = 'nova-rank-pager'; pager.setAttribute('aria-label','Перехід між рангами NOVA');
    const prev = current > 0 ? '<a href="' + rankFiles[current-1] + '">← ' + esc(['Іскра','Зірочка','Комета','Зірка','Метеор','Сузір’я','Супутник','Планета','Сонце','Космос'][current-1]) + '</a>' : '<span></span>';
    const next = current < rankFiles.length-1 ? '<a class="nova-rank-next" href="' + rankFiles[current+1] + '">' + esc(['Іскра','Зірочка','Комета','Зірка','Метеор','Сузір’я','Супутник','Планета','Сонце','Космос'][current+1]) + ' →</a>' : '<span></span>';
    pager.innerHTML = prev + '<a class="nova-rank-all" href="../index.html#ranks">УСІ РАНГИ NOVA · ' + (current+1) + ' / 10</a>' + next;
    main.appendChild(pager);
  }
  function addRelatedFooter() {
    if (file === 'index.html' || file === 'galaxy-map.html') return;
    const footer = document.querySelector('footer');
    if (footer && footer.querySelector('.nova-related-links')) return;
    const target = footer || document.body;
    const box = document.createElement('nav');
    box.className = 'nova-related-links'; box.setAttribute('aria-label','Інші розділи NOVA');
    box.innerHTML = links.map(([label,href]) => '<a href="' + href + '">' + esc(label) + '</a>').join('');
    target.appendChild(box);
  }
  function wireToggle() {
    document.querySelectorAll('.nova-universe-toggle').forEach(button => {
      button.addEventListener('click', () => {
        const header = button.closest('header') || button.closest('.nova-map-menu');
        const nav = header?.querySelector('nav');
        const open = nav?.classList.toggle('is-open') || false;
        button.setAttribute('aria-expanded', String(open));
        button.textContent = open ? '×' : '☰';
      });
    });
    document.querySelectorAll('.nova-universe-links a').forEach(a => a.addEventListener('click', () => {
      const nav = a.closest('nav'); nav?.classList.remove('is-open');
      const button = nav?.parentElement?.querySelector('.nova-universe-toggle');
      button?.setAttribute('aria-expanded','false'); if (button) button.textContent='☰';
    }));
  }
  buildHeader(); addRankPager(); addRelatedFooter(); wireToggle();
})();
