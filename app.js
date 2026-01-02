// ===== Configuration =====
const CONFIG = {
    TMDB_API_KEY: ' ',
    TMDB_BASE: 'https://api.themoviedb.org/3',
    IMG_BASE: 'https://image.tmdb.org/t/p',
    EMBED_SERVERS: {
        'VidSrc': 'https://vidsrc.xyz/embed',
        'VidSrc Pro': 'https://vidsrc.to/embed',
        '2Embed': 'https://www.2embed.cc/embed',
        'AutoEmbed': 'https://autoembed.co/movie/tmdb/',
        'SuperEmbed': 'https://multiembed.mov/directstream.php?video_id='
    }
};

// ===== State =====
let currentSlide = 0;
let heroMovies = [];
let slideInterval = null;
let currentPage = 1;
let currentType = 'movie';
let selectedMovie = null;
let searchTimeout = null;
let lastTap = 0;

// ===== Initialize =====
document.addEventListener('DOMContentLoaded', init);

async function init() {
    showLoading();
    try {
        await Promise.all([
            loadHeroSlider(),
            loadTrending(),
            loadTop10(),
            loadPopularMovies(),
            loadPopularTV(),
            loadByGenre('actionMovies', 28, 'movie'),
            loadByGenre('comedyMovies', 35, 'movie'),
            loadByGenre('dramaMovies', 18, 'movie'),
            loadByGenre('horrorMovies', 27, 'movie'),
            loadByGenre('scifiMovies', 878, 'movie')
        ]);
        startSlideshow();
        setupTouchControls();
    } catch (error) {
        console.error('Init error:', error);
    }
    hideLoading();
}

// ===== API Functions =====
async function tmdbFetch(endpoint, params = {}) {
    const url = new URL(`${CONFIG.TMDB_BASE}${endpoint}`);
    url.searchParams.set('api_key', CONFIG.TMDB_API_KEY);
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));

    const response = await fetch(url);
    if (!response.ok) throw new Error('API Error');
    return response.json();
}

// ===== Hero Slider =====
async function loadHeroSlider() {
    const data = await tmdbFetch('/trending/movie/week');
    heroMovies = data.results.slice(0, 5);

    const slidesContainer = document.getElementById('heroSlides');
    const indicatorsContainer = document.getElementById('heroIndicators');

    slidesContainer.innerHTML = heroMovies.map((movie, i) => `
        <div class="hero-slide" style="background-image: url(${CONFIG.IMG_BASE}/original${movie.backdrop_path})">
            <div class="hero-slide-overlay"></div>
            <div class="hero-slide-content">
                <h1 class="hero-slide-title">${movie.title || movie.name}</h1>
                <p class="hero-slide-desc">${movie.overview}</p>
                <div class="hero-slide-meta">
                    <span class="rating-badge">⭐ ${movie.vote_average.toFixed(1)}</span>
                    <span class="meta-item">${(movie.release_date || '').split('-')[0]}</span>
                    <span class="meta-item">${movie.media_type === 'tv' ? '📺 TV Show' : '🎬 Movie'}</span>
                </div>
                <div class="hero-slide-actions">
                    <button class="btn btn-primary btn-glow" onclick="preparePlay(${movie.id}, '${movie.media_type === 'tv' ? 'tv' : 'movie'}')">
                        <span class="btn-icon">▶</span> Watch Now
                    </button>
                    <button class="btn btn-secondary" onclick="showMovieModal(${movie.id}, '${movie.media_type === 'tv' ? 'tv' : 'movie'}')">
                        <span class="btn-icon">ℹ</span> More Info
                    </button>
                </div>
            </div>
        </div>
    `).join('');

    indicatorsContainer.innerHTML = heroMovies.map((_, i) =>
        `<div class="hero-indicator ${i === 0 ? 'active' : ''}" onclick="goToSlide(${i})"></div>`
    ).join('');
}

function startSlideshow() {
    slideInterval = setInterval(() => {
        nextSlide();
    }, 6000);
}

function stopSlideshow() {
    if (slideInterval) {
        clearInterval(slideInterval);
        slideInterval = null;
    }
}

function goToSlide(index) {
    currentSlide = index;
    updateSlider();
    stopSlideshow();
    startSlideshow();
}

function nextSlide() {
    currentSlide = (currentSlide + 1) % heroMovies.length;
    updateSlider();
}

function prevSlide() {
    currentSlide = (currentSlide - 1 + heroMovies.length) % heroMovies.length;
    updateSlider();
    stopSlideshow();
    startSlideshow();
}

function updateSlider() {
    const slides = document.getElementById('heroSlides');
    const indicators = document.querySelectorAll('.hero-indicator');

    slides.style.transform = `translateX(-${currentSlide * 100}%)`;
    indicators.forEach((ind, i) => {
        ind.classList.toggle('active', i === currentSlide);
    });
}

// ===== Load Functions =====
async function loadTrending() {
    const data = await tmdbFetch('/trending/all/week');
    renderSlider('trendingSlider', data.results);
}

async function loadTop10() {
    const data = await tmdbFetch('/trending/movie/week');
    renderTop10('top10Container', data.results.slice(0, 10));
}

async function loadPopularMovies() {
    const data = await tmdbFetch('/movie/popular');
    renderSlider('popularMovies', data.results, 'movie');
}

async function loadPopularTV() {
    const data = await tmdbFetch('/tv/popular');
    renderSlider('popularTV', data.results, 'tv');
}

async function loadByGenre(containerId, genreId, type) {
    const data = await tmdbFetch(`/discover/${type}`, {
        with_genres: genreId,
        sort_by: 'popularity.desc'
    });
    renderSlider(containerId, data.results, type);
}

// ===== Render Functions =====
function renderSlider(containerId, items, defaultType = null) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = items.map(item => {
        const type = item.media_type || defaultType || 'movie';
        const title = item.title || item.name;
        const year = (item.release_date || item.first_air_date || '').split('-')[0];
        const poster = item.poster_path
            ? `${CONFIG.IMG_BASE}/w500${item.poster_path}`
            : 'https://via.placeholder.com/500x750/1a1a28/ffffff?text=No+Poster';

        return `
            <div class="movie-card" onclick="showMovieModal(${item.id}, '${type}')">
                <div class="poster">
                    <img src="${poster}" alt="${title}" loading="lazy">
                    <div class="poster-overlay">
                        <div class="play-icon">▶</div>
                    </div>
                </div>
                <div class="info">
                    <div class="title">${title}</div>
                    <div class="meta">
                        <span class="card-rating">⭐ ${item.vote_average?.toFixed(1) || 'N/A'}</span>
                        <span>${year}</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function renderTop10(containerId, items) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = items.map((item, index) => {
        const poster = item.poster_path
            ? `${CONFIG.IMG_BASE}/w500${item.poster_path}`
            : 'https://via.placeholder.com/500x750/1a1a28/ffffff?text=No+Poster';

        return `
            <div class="top10-card" onclick="showMovieModal(${item.id}, 'movie')">
                <span class="top10-number">${index + 1}</span>
                <div class="poster">
                    <img src="${poster}" alt="${item.title}" loading="lazy">
                </div>
            </div>
        `;
    }).join('');
}

function renderGrid(containerId, items, defaultType = null) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = items.map(item => {
        const type = item.media_type || defaultType || 'movie';
        const title = item.title || item.name;
        const year = (item.release_date || item.first_air_date || '').split('-')[0];
        const poster = item.poster_path
            ? `${CONFIG.IMG_BASE}/w500${item.poster_path}`
            : 'https://via.placeholder.com/500x750/1a1a28/ffffff?text=No+Poster';

        return `
            <div class="movie-card" onclick="showMovieModal(${item.id}, '${type}')">
                <div class="poster">
                    <img src="${poster}" alt="${title}" loading="lazy">
                    <div class="poster-overlay">
                        <div class="play-icon">▶</div>
                    </div>
                </div>
                <div class="info">
                    <div class="title">${title}</div>
                    <div class="meta">
                        <span class="card-rating">⭐ ${item.vote_average?.toFixed(1) || 'N/A'}</span>
                        <span>${year}</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// ===== Live Search =====
async function liveSearch() {
    const query = document.getElementById('searchInput').value.trim();
    const dropdown = document.getElementById('searchDropdown');

    if (query.length < 2) {
        dropdown.classList.add('hidden');
        return;
    }

    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(async () => {
        try {
            const data = await tmdbFetch('/search/multi', { query });
            const filtered = data.results.filter(r => r.media_type === 'movie' || r.media_type === 'tv').slice(0, 8);

            if (filtered.length === 0) {
                dropdown.classList.add('hidden');
                return;
            }

            dropdown.innerHTML = filtered.map(item => {
                const poster = item.poster_path
                    ? `${CONFIG.IMG_BASE}/w92${item.poster_path}`
                    : 'https://via.placeholder.com/92x138/1a1a28/ffffff?text=N/A';
                const title = item.title || item.name;
                const year = (item.release_date || item.first_air_date || '').split('-')[0];
                const type = item.media_type === 'tv' ? '📺 TV' : '🎬 Movie';

                return `
                    <div class="search-item" onclick="showMovieModal(${item.id}, '${item.media_type}'); closeSearchDropdown();">
                        <img src="${poster}" alt="${title}">
                        <div class="search-item-info">
                            <div class="search-item-title">${title}</div>
                            <div class="search-item-meta">${type} • ${year} • ⭐ ${item.vote_average?.toFixed(1) || 'N/A'}</div>
                        </div>
                    </div>
                `;
            }).join('');

            dropdown.classList.remove('hidden');
        } catch (error) {
            console.error('Search error:', error);
        }
    }, 300);
}

function closeSearchDropdown() {
    document.getElementById('searchDropdown').classList.add('hidden');
    document.getElementById('searchInput').value = '';
}

async function searchMovies() {
    const query = document.getElementById('searchInput').value.trim();
    if (!query) return;

    closeSearchDropdown();
    showLoading();

    try {
        const data = await tmdbFetch('/search/multi', { query });
        const filtered = data.results.filter(r => r.media_type === 'movie' || r.media_type === 'tv');

        document.getElementById('homeSections').classList.add('hidden');
        document.getElementById('heroSlider').classList.add('hidden');
        document.getElementById('categorySection').classList.remove('hidden');
        document.getElementById('categoryTitle').textContent = `🔍 Search: "${query}"`;

        renderGrid('categoryGrid', filtered);
        document.getElementById('loadMoreBtn').classList.add('hidden');

        document.getElementById('mobileMenu').classList.remove('active');
    } catch (error) {
        console.error('Search error:', error);
    }
    hideLoading();
}

// ===== Movie Modal =====
async function showMovieModal(id, type) {
    showLoading();
    try {
        const endpoint = type === 'tv' ? `/tv/${id}` : `/movie/${id}`;
        const data = await tmdbFetch(endpoint);
        selectedMovie = { ...data, type };

        const backdrop = data.backdrop_path
            ? `${CONFIG.IMG_BASE}/original${data.backdrop_path}`
            : '';
        const poster = data.poster_path
            ? `${CONFIG.IMG_BASE}/w500${data.poster_path}`
            : 'https://via.placeholder.com/500x750/1a1a28/ffffff?text=No+Poster';

        document.getElementById('modalBackdrop').style.backgroundImage = `url(${backdrop})`;
        document.getElementById('modalPoster').src = poster;
        document.getElementById('modalTitle').textContent = data.title || data.name;
        document.getElementById('modalRating').innerHTML = `⭐ ${data.vote_average?.toFixed(1) || 'N/A'}`;
        document.getElementById('modalYear').textContent = (data.release_date || data.first_air_date || '').split('-')[0];
        document.getElementById('modalRuntime').textContent = data.runtime ? `${data.runtime} min` : (data.episode_run_time?.[0] ? `${data.episode_run_time[0]} min/ep` : '');
        document.getElementById('modalOverview').textContent = data.overview || 'No overview available.';

        const genresHtml = (data.genres || []).map(g => `<span class="genre-tag">${g.name}</span>`).join('');
        document.getElementById('modalGenres').innerHTML = genresHtml;

        // TV Show episodes
        const tvEpisodes = document.getElementById('tvEpisodes');
        if (type === 'tv' && data.seasons?.length > 0) {
            tvEpisodes.classList.remove('hidden');
            renderSeasons(data.seasons.filter(s => s.season_number > 0), id);
        } else {
            tvEpisodes.classList.add('hidden');
        }

        document.getElementById('modalPlayBtn').onclick = () => {
            if (type === 'tv') {
                playTV(id, 1, 1);
            } else {
                playMovie(id);
            }
        };

        document.getElementById('movieModal').classList.add('active');
        document.body.style.overflow = 'hidden';
    } catch (error) {
        console.error('Error loading movie:', error);
        alert('Failed to load movie details');
    }
    hideLoading();
}

function renderSeasons(seasons, tvId) {
    const container = document.getElementById('seasonSelector');
    container.innerHTML = seasons.map((s, i) =>
        `<button class="season-btn ${i === 0 ? 'active' : ''}" onclick="loadEpisodes(${tvId}, ${s.season_number}, this)">
            S${s.season_number}
        </button>`
    ).join('');

    if (seasons.length > 0) {
        loadEpisodes(tvId, seasons[0].season_number);
    }
}

async function loadEpisodes(tvId, seasonNum, btn = null) {
    if (btn) {
        document.querySelectorAll('.season-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
    }

    try {
        const data = await tmdbFetch(`/tv/${tvId}/season/${seasonNum}`);
        const container = document.getElementById('episodeList');
        container.innerHTML = (data.episodes || []).map(ep =>
            `<button class="episode-btn" onclick="playTV(${tvId}, ${seasonNum}, ${ep.episode_number})">
                <span>E${ep.episode_number}: ${ep.name || 'Episode ' + ep.episode_number}</span>
                <span>▶</span>
            </button>`
        ).join('');
    } catch (error) {
        console.error('Error loading episodes:', error);
    }
}

function closeModal() {
    document.getElementById('movieModal').classList.remove('active');
    document.body.style.overflow = '';
}

// ===== Player =====
// Helper to fetch details before playing if needed
async function preparePlay(id, type) {
    console.log(`Preparing play for ID: ${id}, Type: ${type}`);

    // Explicitly set type if coming from buttons where type might be ambiguous strings
    if (type === 'tv' || type === 'movie') {
        // Correct type passed
    } else {
        console.warn('Invalid type passed to preparePlay, defaulting to movie');
        type = 'movie';
    }

    if (!selectedMovie || selectedMovie.id !== id) {
        showLoading();
        try {
            const endpoint = type === 'tv' ? `/tv/${id}` : `/movie/${id}`;
            const data = await tmdbFetch(endpoint);
            selectedMovie = { ...data, type };
        } catch (error) {
            console.error('Error preparing play:', error);
            alert('Error loading movie details. Please try again or check your connection.');
            hideLoading();
            return; // Stop if fetch fails
        }
        hideLoading();
    }

    if (type === 'tv') {
        // Default to S1E1
        playTV(id, 1, 1);
    } else {
        playMovie(id);
    }
}

function playMovie(id) {
    closeModal();
    if (!selectedMovie) return;

    const playerModal = document.getElementById('playerModal');
    const title = selectedMovie.title || selectedMovie.name;

    document.getElementById('playerTitle').textContent = title;

    // Populate Player Details
    document.getElementById('playerTitleMain').textContent = title;
    document.getElementById('playerMeta').innerHTML = `
        <span class="rating-badge">⭐ ${selectedMovie.vote_average?.toFixed(1) || 'N/A'}</span>
        <span>${(selectedMovie.release_date || '').split('-')[0]}</span>
        <span>${selectedMovie.runtime} min</span>
    `;
    document.getElementById('playerOverview').textContent = selectedMovie.overview;
    document.getElementById('playerGenreTags').innerHTML = (selectedMovie.genres || []).map(g => `<span class="genre-tag">${g.name}</span>`).join('');

    // Hide episodes list for movies
    document.getElementById('playerEpisodesContainer').classList.add('hidden');

    const servers = document.getElementById('playerServers');
    servers.innerHTML = Object.entries(CONFIG.EMBED_SERVERS).map(([name, url], i) => {
        let embedUrl;
        if (name === 'SuperEmbed') {
            embedUrl = `${url}${id}&tmdb=1`;
        } else if (name === 'AutoEmbed') {
            embedUrl = `${url}${id}`;
        } else {
            embedUrl = `${url}/movie/${id}`;
        }
        return `<button class="server-btn ${i === 0 ? 'active' : ''}" onclick="switchServer('${embedUrl}', this)">${name}</button>`;
    }).join('');

    // Load first server
    const firstEntry = Object.entries(CONFIG.EMBED_SERVERS)[0];
    let firstUrl;
    if (firstEntry[0] === 'SuperEmbed') {
        firstUrl = `${firstEntry[1]}${id}&tmdb=1`;
    } else if (firstEntry[0] === 'AutoEmbed') {
        firstUrl = `${firstEntry[1]}${id}`;
    } else {
        firstUrl = `${firstEntry[1]}/movie/${id}`;
    }
    document.getElementById('playerIframe').src = firstUrl;

    playerModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function playTV(id, season, episode) {
    closeModal();
    if (!selectedMovie) return;

    const playerModal = document.getElementById('playerModal');
    const title = selectedMovie.name || selectedMovie.title;

    document.getElementById('playerTitle').textContent = `${title} - S${season}E${episode}`;

    // Populate Player Details
    document.getElementById('playerTitleMain').textContent = title;
    document.getElementById('playerMeta').innerHTML = `
        <span class="rating-badge">⭐ ${selectedMovie.vote_average?.toFixed(1) || 'N/A'}</span>
        <span>Season ${season} • Episode ${episode}</span>
    `;
    document.getElementById('playerOverview').textContent = selectedMovie.overview;
    document.getElementById('playerGenreTags').innerHTML = (selectedMovie.genres || []).map(g => `<span class="genre-tag">${g.name}</span>`).join('');

    // Show episodes list for TV
    const episodesContainer = document.getElementById('playerEpisodesContainer');
    episodesContainer.classList.remove('hidden');

    // Check if we need to render seasons buttons (if not already there or different show)
    renderPlayerSeasons(selectedMovie.seasons.filter(s => s.season_number > 0), id, season);

    const servers = document.getElementById('playerServers');
    servers.innerHTML = Object.entries(CONFIG.EMBED_SERVERS).map(([name, url], i) => {
        let embedUrl;
        if (name === 'SuperEmbed') {
            embedUrl = `${url}${id}&tmdb=1&s=${season}&e=${episode}`;
        } else if (name === 'AutoEmbed') {
            embedUrl = `https://autoembed.co/tv/tmdb/${id}-${season}-${episode}`;
        } else {
            embedUrl = `${url}/tv/${id}/${season}/${episode}`;
        }
        return `<button class="server-btn ${i === 0 ? 'active' : ''}" onclick="switchServer('${embedUrl}', this)">${name}</button>`;
    }).join('');

    // Load first server
    const firstEntry = Object.entries(CONFIG.EMBED_SERVERS)[0];
    let firstUrl;
    if (firstEntry[0] === 'SuperEmbed') {
        firstUrl = `${firstEntry[1]}${id}&tmdb=1&s=${season}&e=${episode}`;
    } else if (firstEntry[0] === 'AutoEmbed') {
        firstUrl = `https://autoembed.co/tv/tmdb/${id}-${season}-${episode}`;
    } else {
        firstUrl = `${firstEntry[1]}/tv/${id}/${season}/${episode}`;
    }
    document.getElementById('playerIframe').src = firstUrl;

    playerModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function renderPlayerSeasons(seasons, tvId, currentSeason) {
    const container = document.getElementById('playerSeasonSelector');
    container.innerHTML = seasons.map((s) =>
        `<button class="season-btn ${s.season_number === currentSeason ? 'active' : ''}" onclick="loadPlayerEpisodes(${tvId}, ${s.season_number}, this)">
            S${s.season_number}
        </button>`
    ).join('');

    // Load episodes for the current/selected season
    loadPlayerEpisodes(tvId, currentSeason);
}

async function loadPlayerEpisodes(tvId, seasonNum, btn = null) {
    if (btn) {
        document.querySelectorAll('#playerSeasonSelector .season-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
    }

    try {
        const data = await tmdbFetch(`/tv/${tvId}/season/${seasonNum}`);
        const container = document.getElementById('playerEpisodeList');
        container.innerHTML = (data.episodes || []).map(ep =>
            `<button class="episode-btn-small" onclick="playTV(${tvId}, ${seasonNum}, ${ep.episode_number})">
                <span class="ep-num">${ep.episode_number}</span>
                <span class="ep-name">${ep.name}</span>
                <span class="ep-play">▶</span>
            </button>`
        ).join('');
    } catch (error) {
        console.error('Error loading episodes:', error);
    }
}


function switchServer(url, btn) {
    document.querySelectorAll('.server-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('playerIframe').src = url;
}

function closePlayer() {
    document.getElementById('playerModal').classList.add('hidden');
    document.getElementById('playerIframe').src = '';
    document.body.style.overflow = '';
}

// ===== Touch Controls for Skip =====
function setupTouchControls() {
    const leftZone = document.getElementById('touchLeft');
    const rightZone = document.getElementById('touchRight');

    if (leftZone) {
        leftZone.addEventListener('click', handleLeftTap);
        leftZone.addEventListener('touchend', handleLeftTap);
    }

    if (rightZone) {
        rightZone.addEventListener('click', handleRightTap);
        rightZone.addEventListener('touchend', handleRightTap);
    }
}

function handleLeftTap(e) {
    e.preventDefault();
    const now = Date.now();
    if (now - lastTap < 300) {
        showSkipIndicator('back');
    }
    lastTap = now;
}

function handleRightTap(e) {
    e.preventDefault();
    const now = Date.now();
    if (now - lastTap < 300) {
        showSkipIndicator('forward');
    }
    lastTap = now;
}

function showSkipIndicator(direction) {
    const indicator = direction === 'forward'
        ? document.getElementById('skipForwardIndicator')
        : document.getElementById('skipBackIndicator');

    if (indicator) {
        indicator.classList.remove('hidden');
        setTimeout(() => {
            indicator.classList.add('hidden');
        }, 500);
    }

    // Note: Can't actually control iframe video, just show visual feedback
    console.log(`Skip ${direction} requested (iframe cannot be controlled directly)`);
}

// ===== Navigation =====
async function navigateTo(section) {
    document.getElementById('mobileMenu').classList.remove('active');
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));

    if (section === 'home') {
        document.getElementById('homeSections').classList.remove('hidden');
        document.getElementById('categorySection').classList.add('hidden');
        document.getElementById('heroSlider').classList.remove('hidden');
        return;
    }

    document.getElementById('heroSlider').classList.add('hidden');
    document.getElementById('homeSections').classList.add('hidden');
    document.getElementById('categorySection').classList.remove('hidden');
    document.getElementById('loadMoreBtn').classList.remove('hidden');

    showLoading();
    try {
        let data;
        if (section === 'movies') {
            document.getElementById('categoryTitle').textContent = '🎬 All Movies';
            data = await tmdbFetch('/movie/popular', { page: 1 });
            currentType = 'movie';
        } else if (section === 'tvshows') {
            document.getElementById('categoryTitle').textContent = '📺 All TV Shows';
            data = await tmdbFetch('/tv/popular', { page: 1 });
            currentType = 'tv';
        }

        currentPage = 1;
        renderGrid('categoryGrid', data.results, currentType);
    } catch (error) {
        console.error('Navigation error:', error);
    }
    hideLoading();
}

async function loadMore() {
    currentPage++;
    showLoading();
    try {
        const endpoint = currentType === 'tv' ? '/tv/popular' : '/movie/popular';
        const data = await tmdbFetch(endpoint, { page: currentPage });

        const container = document.getElementById('categoryGrid');
        const fragment = document.createDocumentFragment();

        data.results.forEach(item => {
            const card = document.createElement('div');
            card.className = 'movie-card';
            card.onclick = () => showMovieModal(item.id, currentType);

            const title = item.title || item.name;
            const year = (item.release_date || item.first_air_date || '').split('-')[0];
            const poster = item.poster_path
                ? `${CONFIG.IMG_BASE}/w500${item.poster_path}`
                : 'https://via.placeholder.com/500x750/1a1a28/ffffff?text=No+Poster';

            card.innerHTML = `
                <div class="poster">
                    <img src="${poster}" alt="${title}" loading="lazy">
                    <div class="poster-overlay">
                        <div class="play-icon">▶</div>
                    </div>
                </div>
                <div class="info">
                    <div class="title">${title}</div>
                    <div class="meta">
                        <span class="card-rating">⭐ ${item.vote_average?.toFixed(1) || 'N/A'}</span>
                        <span>${year}</span>
                    </div>
                </div>
            `;
            fragment.appendChild(card);
        });

        container.appendChild(fragment);
    } catch (error) {
        console.error('Load more error:', error);
    }
    hideLoading();
}

function goHome() {
    navigateTo('home');
}

// ===== Mobile Menu =====
function toggleMobileMenu() {
    document.getElementById('mobileMenu').classList.toggle('active');
}

// ===== Loading =====
function showLoading() {
    document.getElementById('loadingOverlay').classList.remove('hidden');
}

function hideLoading() {
    document.getElementById('loadingOverlay').classList.add('hidden');
}

// ===== Keyboard Shortcuts =====
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closeModal();
        closePlayer();
        closeSearchDropdown();
    }
});

// Close search dropdown when clicking outside
document.addEventListener('click', (e) => {
    const dropdown = document.getElementById('searchDropdown');
    const searchBox = document.querySelector('.search-box');
    if (!searchBox?.contains(e.target) && !dropdown?.contains(e.target)) {
        dropdown?.classList.add('hidden');
    }
});
