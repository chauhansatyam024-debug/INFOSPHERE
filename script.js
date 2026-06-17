const API_KEY = 'bbeb397a8f6242bd8e996006bfa5fbf1';
const BASE_URL = 'https://newsapi.org/v2/top-headlines';

const TOPICS = [
    { name: 'Technology', category: 'technology' },
    { name: 'World', category: 'general' },
    { name: 'Business', category: 'business' },
    { name: 'Entertainment', category: 'entertainment' },
    { name: 'Science', category: 'science' },
    { name: 'Health', category: 'health' },
    { name: 'Sports', category: 'sports' }
];

const grid = document.querySelector('.news-grid');

function createColumn(topic) {
    const col = document.createElement('div');
    col.className = 'column';
    col.innerHTML = `
        <div class="column-header">${topic.name}</div>
        <div class="per-column-search">
            <input type="text" placeholder="Search ${topic.name}..." data-category="${topic.category}">
        </div>
        <div class="articles-container" id="container-${topic.category}"></div>
        <div class="show-more">
            <a href="javascript:void(0)" onclick="openFullPage('${topic.category}', '${topic.name}')">Show More</a>
        </div>
    `;
    return col;
}

function renderArticles(articles, container, topic) {
    container.innerHTML = '';
    articles.slice(0, 20).forEach((a, i) => {
        const div = document.createElement('div');
        div.className = 'article';
        // store original index so we can restore order later
        div.dataset.index = i;
        div.dataset.searchText = `${a.title} ${a.description || ''} ${a.source.name}`.toLowerCase();
        div.innerHTML = `<h3><a href="${a.url}" target="_blank">${a.title}</a></h3>
                         <div class="meta">${a.source.name} • ${new Date(a.publishedAt).toLocaleDateString()}</div>
                         <div class="description">${a.description || ''}</div>`;
        container.appendChild(div);
    });
    const input = container.parentElement.querySelector(`input[data-category="${topic.category}"]`);
    input.oninput = () => filterColumn(topic.category, input.value);
}

function filterColumn(cat, q) {
    q = (q || '').toLowerCase().trim();
    const container = document.getElementById(`container-${cat}`);
    if (!container) return;

    // collect articles and remove any previous highlight
    const articles = Array.from(container.querySelectorAll('.article'));
    articles.forEach(a => a.classList.remove('highlight'));

    // if query is empty, restore original order and show all
    if (q === '') {
        articles.sort((x, y) => (+(x.dataset.index || 0)) - (+(y.dataset.index || 0)));
        articles.forEach(a => {
            a.classList.remove('hidden');
            container.appendChild(a);
        });
        return;
    }

    const matches = [];
    const nonMatches = [];

    articles.forEach(a => {
        const searchText = a.dataset.searchText || '';
        const hasMatch = searchText.includes(q);
        if (hasMatch) {
            matches.push(a);
            a.classList.remove('hidden');
        } else {
            nonMatches.push(a);
            a.classList.add('hidden');
        }
    });

    // move matching articles to top, then non-matching ones below
    matches.concat(nonMatches).forEach(a => container.appendChild(a));

    // scroll to and highlight the first match in this column
    if (matches.length > 0) {
        const first = matches[0];
        setTimeout(() => {
            try { first.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
            catch (e) { container.scrollTop = first.offsetTop - 10; }
            first.classList.add('highlight');
        }, 60);
    }
}

async function loadNews(topic) {
    const c = document.getElementById(`container-${topic.category}`);
    c.innerHTML = '<div class="loading">Loading...</div>';
    try {
        const res = await fetch(`${BASE_URL}?country=us&category=${topic.category}&pageSize=100&apiKey=${API_KEY}`);
        const d = await res.json();
        if (d.status === 'ok') renderArticles(d.articles, c, topic);
        else c.innerHTML = `<div class="error">${d.message}</div>`;
    } catch { c.innerHTML = '<div class="error">Run via server (Live Server)</div>'; }
}

document.getElementById('globalSearch')?.addEventListener('input', function () {
    const q = this.value.toLowerCase().trim();
    const columns = Array.from(document.querySelectorAll('.column'));

    // remove any previous highlight
    document.querySelectorAll('.article.highlight').forEach(el => el.classList.remove('highlight'));

    // Count matches in each column and update visibility
    const columnScores = columns.map(col => {
        const container = col.querySelector('.articles-container');
        let matchCount = 0;
        let firstMatchArticle = null;

        container.querySelectorAll('.article').forEach(a => {
            const searchText = a.dataset.searchText || '';
            const hasMatch = q === '' || searchText.includes(q);
            a.classList.toggle('hidden', q !== '' && !hasMatch);
            if (hasMatch) {
                matchCount++;
                if (!firstMatchArticle) firstMatchArticle = a;
            }
        });

        return { col, matchCount, firstMatchArticle, container };
    });

    // Sort columns by match count (highest first), then reorder in DOM
    if (q !== '') {
        columnScores.sort((a, b) => b.matchCount - a.matchCount);
        columnScores.forEach((item, idx) => {
            grid.appendChild(item.col);
            // Scroll to first matching article in this column with a small stagger
            if (item.firstMatchArticle && item.matchCount > 0) {
                const delay = Math.min(200, 60 + idx * 80);
                setTimeout(() => {
                    try {
                        // this will scroll the nearest scrollable ancestor (the .articles-container)
                        item.firstMatchArticle.scrollIntoView({ behavior: 'smooth', block: 'start', inline: 'nearest' });
                    } catch (e) {
                        // fallback: set container scrollTop
                        item.container.scrollTop = item.firstMatchArticle.offsetTop - 10;
                    }
                    item.firstMatchArticle.classList.add('highlight');
                }, delay);
            }
        });
    } else {
        // Reset to original order when search is cleared
        const originalOrder = ['technology', 'general', 'business', 'entertainment', 'science', 'health', 'sports'];
        columns.sort((a, b) => {
            const catA = a.querySelector('.articles-container').id.replace('container-', '');
            const catB = b.querySelector('.articles-container').id.replace('container-', '');
            return originalOrder.indexOf(catA) - originalOrder.indexOf(catB);
        });
        columns.forEach(col => grid.appendChild(col));
    }
});

window.openFullPage = async (cat, name) => {
    // Open a blank window and render a simple list of articles there
    const w = window.open('', '_blank');
    if (!w) return alert('Popup blocked — allow popups for this site to use Show More.');
    w.document.title = `${name} - Infosphere`;
    w.document.body.innerHTML = `
        <style>body{font-family:Segoe UI,Arial,sans-serif;background:#0f0f1a;color:#eee;padding:20px}a{color:#4fc3f7}</style>
        <h1 style="margin-top:0">${name}</h1>
        <div id="loader">Loading...</div>
        <div id="list"></div>
    `;

    try {
        const res = await fetch(`${BASE_URL}?country=us&category=${cat}&pageSize=100&apiKey=${API_KEY}`);
        const data = await res.json();
        const listEl = w.document.getElementById('list');
        const loader = w.document.getElementById('loader');
        loader && (loader.style.display = 'none');
        if (data && data.status === 'ok' && Array.isArray(data.articles)) {
            if (data.articles.length === 0) {
                listEl.innerHTML = '<p>No articles found.</p>';
                return;
            }
            const html = data.articles.map(a => `
                <article style="padding:12px;border-bottom:1px solid #333;margin-bottom:8px">
                    <h3 style="margin:0"><a href="${a.url}" target="_blank">${a.title}</a></h3>
                    <div style="color:#aaa;font-size:0.9em">${a.source.name} • ${new Date(a.publishedAt).toLocaleString()}</div>
                    <p style="margin-top:8px;color:#ddd">${a.description || ''}</p>
                </article>
            `).join('');
            listEl.innerHTML = html;
        } else {
            listEl.innerHTML = `<p style="color:#ff6b6b">Error: ${data && data.message ? data.message : 'Unable to load articles'}</p>`;
        }
    } catch (err) {
        const listEl = w.document.getElementById('list');
        const loader = w.document.getElementById('loader');
        loader && (loader.style.display = 'none');
        listEl.innerHTML = `<p style="color:#ff6b6b">Failed to fetch articles. Run via Live Server and check console.</p>`;
        console.error('openFullPage error', err);
    }
};

document.addEventListener('DOMContentLoaded', () => {
    TOPICS.forEach(t => {
        grid.appendChild(createColumn(t));
        loadNews(t);
    });
});
