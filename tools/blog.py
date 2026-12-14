"""Build the AllinaX blog: site/blog.html (listing) and site/blog-<slug>.html (one page per post).

Run from the project folder:  python3 tools/blog.py
Header, footer, icon sprite and final CTA are copied from site/about.html, so nav changes there carry over.
Content lives in tools/blog_posts.py.
"""
import html, json, os, re, sys
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(HERE, '..', 'site')
sys.path.insert(0, HERE)
from blog_posts import AUTHORS, CATEGORIES, POSTS, GUIDES  # noqa: E402

e = lambda s: html.escape(s, quote=True)
ARROW = '<svg class="ico ico-r"><use href="#i-arrow"/></svg>'
POSTS = sorted(POSTS, key=lambda p: p['date'], reverse=True)
BY_SLUG = {p['slug']: p for p in POSTS}


def url(p):
    return f"blog-{p['slug']}.html"


def nice_date(iso):
    d = date.fromisoformat(iso)
    return f"{d.strftime('%b')} {d.day}, {d.year}"


def cat_id(c):
    return re.sub(r'[^a-z]+', '-', c.lower()).strip('-')


def avatar(key, size=''):
    name, role, ini, tone = AUTHORS[key]
    # photo in assets/img/authors/<key>.jpg; the initials show only if the photo fails to load
    return (f'<span class="bl-av {tone} {size}" aria-hidden="true">{ini}'
            f'<img src="assets/img/authors/{key}.jpg" alt="" width="88" height="88" loading="lazy" onerror="this.remove()"></span>')


# ---------- chrome from about.html ----------
src = open(os.path.join(SITE, 'about.html'), encoding='utf-8').read()
HEAD_END = src.index('<main')
FOOT_START = src.index('</main>')
CTA = src[src.index('<!-- ============ Final CTA ============ -->'):FOOT_START]
TOP, BOTTOM = src[:HEAD_END], src[FOOT_START:]


def page(title, desc, body_class, main, og_img='assets/img/og-cover.jpg', og_type='website', extra_head=''):
    top = TOP
    top = re.sub(r'<title>.*?</title>', f'<title>{e(title)}</title>', top, count=1)
    top = re.sub(r'(<meta name="description" content=")[^"]*', lambda m: m.group(1) + e(desc), top, count=1)
    top = re.sub(r'(<meta property="og:title" content=")[^"]*', lambda m: m.group(1) + e(title), top, count=1)
    top = re.sub(r'(<meta property="og:description" content=")[^"]*', lambda m: m.group(1) + e(desc), top, count=1)
    top = re.sub(r'(<meta property="og:image" content=")[^"]*', lambda m: m.group(1) + og_img, top, count=1)
    top = re.sub(r'(<meta property="og:type" content=")[^"]*', lambda m: m.group(1) + og_type, top, count=1)
    top = top.replace('</head>', extra_head + '</head>', 1)
    top = re.sub(r'<body class="[^"]*"', f'<body class="page-inner {body_class}"', top, count=1)
    # mark Blog as the current section in both navs
    top = top.replace('<a class="nav-link" href="blog.html">', '<a class="nav-link" href="blog.html" aria-current="page">')
    top = top.replace('<a class="sheet-link" href="blog.html">', '<a class="sheet-link" href="blog.html" aria-current="page">')
    return top + '<main id="top" tabindex="-1">\n' + main + '\n' + CTA + BOTTOM


def meta_line(p, author=True):
    bits = []
    if author:
        bits.append(f'<span class="bl-by">{avatar(p["author"], "sm")}{e(AUTHORS[p["author"]][0])}</span>')
    bits.append(f'<time datetime="{p["date"]}">{nice_date(p["date"])}</time>')
    bits.append(f'<span>{p["mins"]} min read</span>')
    return '<div class="bl-meta">' + '<i aria-hidden="true">·</i>'.join(bits) + '</div>'


def card(p, i=0, extra=''):
    return (
        # A paper sleeve (body) with the painting tucked behind it; hover slides the painting up.
        f'<a class="bl-card" href="{url(p)}" data-cat="{cat_id(p["cat"])}" data-reveal style="--d:{(i % 3) * 80}ms"{extra}>'
        f'<div class="bl-card-img photo"><img src="assets/img/{p["img"]}" alt="{e(p["alt"])}" loading="lazy"></div>'
        f'<div class="bl-card-body">'
        f'<div class="bl-card-top"><span class="tag ink">{e(p["cat"])}</span><time class="mono" datetime="{p["date"]}">{nice_date(p["date"])}</time></div>'
        f'<h3>{e(p["title"])}</h3><p>{e(p["excerpt"])}</p>'
        f'<div class="bl-card-foot"><span class="bl-by">{avatar(p["author"], "sm")}{e(AUTHORS[p["author"]][0])}<i>· {p["mins"]} min</i></span>'
        f'<span class="bl-go">Read post<svg><use href="#i-arrow"/></svg></span></div>'
        f'</div></a>'
    )


# ---------- listing ----------
def build_listing():
    feat = next(p for p in POSTS if p.get('featured'))
    rest = [p for p in POSTS if p is not feat]
    guides = ''.join(
        f'<a class="card lift spot guide" href="{url(BY_SLUG[s])}" data-reveal style="--d:{i * 70}ms"><span class="guide-n mono">0{i + 1}</span>'
        f'<h3>{e(t)}</h3><p>{e(d)}</p><span class="guide-go">Read guide {ARROW}</span></a>'
        for i, (t, d, s) in enumerate(GUIDES))
    PAGE = 9  # cards shown before "Show more"
    POPULAR = ['deposits-stop-no-shows', 'nadia-bridal-calendar', 'found-on-google-and-ai']
    popular = ''.join(
        f'<li><a class="bl-pop-item" href="{url(q)}">'
        f'<span class="bl-pop-img photo"><img src="assets/img/{q["img"]}" alt="" loading="lazy"></span>'
        f'<span class="bl-pop-txt"><span class="bl-pop-meta mono">{e(q["cat"])} · {q["mins"]} min</span><strong>{e(q["title"])}</strong></span></a></li>'
        for n, q in enumerate(BY_SLUG[k] for k in POPULAR))
    cards = ''.join(card(p, i, ' data-more' if i >= PAGE else '') for i, p in enumerate(rest))
    main = f'''
<!-- ============ Hero: centred heading, then featured story + popular list ============ -->
<section class="p-hero bl-hero">
  <div class="wrap">
    <header class="bl-head">
      <span class="idx" data-reveal>Blog</span>
      <h1 class="display" data-reveal style="--d:80ms">Playbooks <span class="serif">for owners.</span></h1>
      <p class="lede" data-reveal style="--d:160ms">Real lessons from salons, makers and side hustlers, plus short guides for every stage of running a small business.</p>
      <label class="ask bl-search" for="blogQ" data-reveal style="--d:240ms">
        <svg class="spark"><use href="#i-search"/></svg>
        <span class="sr-only">Search the blog</span>
        <input id="blogQ" type="search" autocomplete="off" placeholder="Search posts, e.g. deposits">
      </label>
    </header>

    <div class="bl-top">
      <!-- Featured post: painting fills the card, details float on a frosted panel -->
      <a class="bl-feat" href="{url(feat)}" data-reveal>
        <div class="bl-feat-img photo" data-pix="0.5,1,0.5,0.3" data-cell="10"><img src="assets/img/{feat['img']}" alt="{e(feat['alt'])}" loading="eager"></div>
        <div class="bl-feat-panel">
          <div class="bl-card-top"><span class="tag sun">Featured</span><span class="tag ink">{e(feat['cat'])}</span></div>
          <h2 class="h2">{e(feat['title'])}</h2>
          <p>{e(feat['excerpt'])}</p>
          <div class="bl-feat-foot">{meta_line(feat)}<span class="bl-feat-go" aria-hidden="true">{ARROW}</span></div>
        </div>
      </a>

      <!-- Popular this week -->
      <aside class="bl-pop" data-reveal style="--d:120ms" aria-labelledby="popTitle">
        <div class="bl-pop-head"><h2 id="popTitle" class="mono">Popular this week</h2><a href="#posts">All posts {ARROW}</a></div>
        <ol>{popular}</ol>
      </aside>
    </div>
  </div>
</section>

<!-- ============ All posts ============ -->
<section class="sec bl-list" id="posts">
  <div class="wrap">
    <div class="sec-head">
      <div>
        <span class="idx" data-reveal>Latest</span>
        <h2 class="h2" data-reveal style="--d:80ms;margin-top:18px">Fresh from <span class="serif">the field.</span></h2>
      </div>
      <p class="lede" data-reveal style="--d:160ms">New stories and how-tos every week, from owners and the AllinaX team.</p>
    </div>
    <p class="bl-count mono" id="blogCount" aria-live="polite"></p>
    <div class="bl-grid" id="blogGrid">{cards}</div>
    <div class="bl-empty card" id="blogEmpty" hidden>
      <span class="fee-ico"><svg><use href="#i-search"/></svg></span>
      <h3>No posts match that yet.</h3>
      <p>Try another word or <button type="button" class="bl-reset" id="blogReset">show all posts</button>.</p>
    </div>
    <div class="bl-more-row"><button type="button" class="btn btn-paper" id="blogMore">Show more posts</button></div>
  </div>
</section>

<!-- ============ Guides ============ -->
<section class="sec" id="guides" style="padding-top:0">
  <div class="wrap">
    <div class="sec-head">
      <div>
        <span class="idx" data-reveal>Guides</span>
        <h2 class="h2" data-reveal style="--d:80ms;margin-top:18px">Short playbooks, <span class="serif">one per stage.</span></h2>
      </div>
      <p class="lede" data-reveal style="--d:160ms">Each guide takes ten minutes to read and ends with something you can do today.</p>
    </div>
    <div class="guide-grid">{guides}</div>
  </div>
</section>

'''
    ld = {'@context': 'https://schema.org', '@type': 'Blog', 'name': 'AllinaX Blog',
          'blogPost': [{'@type': 'BlogPosting', 'headline': p['title'], 'datePublished': p['date'], 'url': url(p)} for p in POSTS]}
    extra = f'  <script type="application/ld+json">{json.dumps(ld)}</script>\n'
    out = page('Blog: stories and guides for small business owners — AllinaX',
               'Stories from small business owners and short guides for launching, getting paid and growing in the USA, UK and Canada.',
               'page-blog', main, extra_head=extra)
    open(os.path.join(SITE, 'blog.html'), 'w', encoding='utf-8').write(out)


# ---------- article ----------
def block(b):
    kind, v = b
    if kind == 'p':
        return f'<p>{e(v)}</p>'
    if kind == 'h2':
        return f'<h2 id="{cat_id(v)}">{e(v)}</h2>'
    if kind in ('ul', 'ol'):
        return f'<{kind}>' + ''.join(f'<li>{e(x)}</li>' for x in v) + f'</{kind}>'
    if kind == 'quote':
        t, who = v
        return f'<blockquote><p>“{e(t)}”</p><cite>{e(who)}</cite></blockquote>'
    if kind == 'tip':
        t, d = v
        return (f'<aside class="bd-tip"><span class="fee-ico"><svg><use href="#i-spark"/></svg></span>'
                f'<div><strong>{e(t)}</strong><p>{e(d)}</p></div></aside>')
    if kind == 'fig':
        img, cap = v
        return (f'<figure class="bd-fig"><div class="photo"><img src="assets/img/{img}" alt="{e(cap)}" loading="lazy"></div>'
                f'<figcaption>{e(cap)}</figcaption></figure>')
    if kind == 'stats':
        return '<div class="bd-stats">' + ''.join(f'<div><b>{e(n)}</b><span>{e(l)}</span></div>' for n, l in v) + '</div>'
    raise ValueError(kind)


SHARE = '''<div class="bd-share" aria-label="Share this post">
          <button type="button" class="bd-sh" data-share="copy" aria-label="Copy link"><svg viewBox="0 0 20 20"><path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2l-.9.9M11.5 8.5a3 3 0 0 0-4.2 0l-2.6 2.6a3 3 0 0 0 4.2 4.2l.9-.9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><span class="bd-sh-ok">Copied</span></button>
          <a class="bd-sh" data-share="x" aria-label="Share on X" target="_blank" rel="noopener"><svg viewBox="0 0 20 20"><path d="M4 4l12 12M16 4 4 16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></a>
          <a class="bd-sh" data-share="in" aria-label="Share on LinkedIn" target="_blank" rel="noopener"><svg viewBox="0 0 20 20"><rect x="3.5" y="3.5" width="13" height="13" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M7 9v4.5M7 6.6v.1M10 13.5V9m0 2c0-1.2.8-2 2-2s1.5.9 1.5 2v2.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></a>
          <a class="bd-sh" data-share="mail" aria-label="Share by email"><svg viewBox="0 0 20 20"><rect x="3" y="5" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m3.5 6 6.5 5 6.5-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg></a>
        </div>'''


def build_post(p, i):
    name, role, ini, tone = AUTHORS[p['author']]
    newer = POSTS[i - 1] if i > 0 else None
    older = POSTS[i + 1] if i + 1 < len(POSTS) else None
    related = [q for q in POSTS if q['cat'] == p['cat'] and q is not p]
    related += [q for q in POSTS if q not in related and q is not p]
    related = related[:3]
    toc = ''.join(f'<li><a href="#{cat_id(v)}">{e(v)}</a></li>' for k, v in p['body'] if k == 'h2')
    body = ''.join(block(b) for b in p['body'])

    def pn(q, label, cls):
        if not q:
            return '<span></span>'
        return (f'<a class="bd-pn {cls} card lift" href="{url(q)}"><span class="mono">{label}</span>'
                f'<strong>{e(q["title"])}</strong></a>')

    main = f'''
<div class="bd-progress" aria-hidden="true"><span id="readBar"></span></div>

<!-- ============ Article ============ -->
<article class="p-hero bd" itemscope itemtype="https://schema.org/BlogPosting">
  <div class="wrap">
    <header class="bd-head">
      <nav class="bd-crumbs mono" aria-label="Breadcrumb"><a href="blog.html">Blog</a><span aria-hidden="true">/</span><a href="blog.html#posts">{e(p['cat'])}</a></nav>
      <h1 class="display bd-title" data-reveal itemprop="headline">{e(p['title'])}</h1>
      <p class="lede bd-dek" data-reveal style="--d:80ms" itemprop="description">{e(p['excerpt'])}</p>
      <div class="bd-byline" data-reveal style="--d:160ms">
        <div class="bd-author">{avatar(p['author'], 'lg')}<span><b itemprop="author">{e(name)}</b>{e(role)}</span></div>
        <div class="bd-facts mono"><time datetime="{p['date']}" itemprop="datePublished">{nice_date(p['date'])}</time><i aria-hidden="true">·</i><span>{p['mins']} min read</span></div>
        {SHARE}
      </div>
    </header>
    <figure class="bd-hero" data-reveal>
      <div class="photo" data-pix="0.5,1,0.5,0.3" data-cell="10"><img src="assets/img/{p['img']}" alt="{e(p['alt'])}" loading="eager" itemprop="image"></div>
    </figure>

    <div class="bd-layout">
      <aside class="bd-aside">
        <div class="bd-toc">
          <span class="mono">On this page</span>
          <ol id="toc">{toc}</ol>
        </div>
      </aside>
      <div class="prose bd-body" id="articleBody" itemprop="articleBody">
        {body}
        <footer class="bd-end">
          <div class="bd-tags"><span class="mono">Filed under</span><a class="tag ink" href="blog.html#posts">{e(p['cat'])}</a></div>
          <div class="bd-authorcard card">
            {avatar(p['author'], 'lg')}
            <div><b>{e(name)}</b><span>{e(role)} at AllinaX. Writes about {e(p['cat'].lower())} and the small decisions that keep a business running.</span></div>
          </div>
          <div class="bd-endshare"><span class="mono">Share this post</span>{SHARE}</div>
        </footer>
      </div>
    </div>

    <nav class="bd-pns" aria-label="More posts">{pn(older, 'Previous post', 'prev')}{pn(newer, 'Next post', 'next')}</nav>
  </div>
</article>

<section class="sec" style="padding-top:clamp(40px,5vw,72px)">
  <div class="wrap">
    <div class="sec-head"><div><span class="idx" data-reveal>Keep reading</span><h2 class="h2" data-reveal style="--d:80ms;margin-top:18px">More from <span class="serif">the blog.</span></h2></div>
      <a class="btn btn-paper" href="blog.html" data-reveal style="--d:160ms">All posts {ARROW}</a></div>
    <div class="bl-grid">{''.join(card(q, j) for j, q in enumerate(related))}</div>
  </div>
</section>
'''
    ld = {'@context': 'https://schema.org', '@type': 'BlogPosting', 'headline': p['title'], 'description': p['excerpt'],
          'datePublished': p['date'], 'image': f"assets/img/{p['img']}", 'articleSection': p['cat'],
          'author': {'@type': 'Person', 'name': name}, 'publisher': {'@type': 'Organization', 'name': 'AllinaX'}}
    extra = f'  <script type="application/ld+json">{json.dumps(ld)}</script>\n'
    out = page(f"{p['title']} — AllinaX Blog", p['excerpt'], 'page-blog page-post', main,
               og_img=f"assets/img/{p['img']}", og_type='article', extra_head=extra)
    open(os.path.join(SITE, url(p)), 'w', encoding='utf-8').write(out)


if __name__ == '__main__':
    build_listing()
    for i, p in enumerate(POSTS):
        build_post(p, i)
    print(f'built blog.html + {len(POSTS)} posts')
