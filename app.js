document.addEventListener('DOMContentLoaded', () => {
    const feedElement = document.getElementById('feed');
    const loadingElement = document.getElementById('loading');

    // Target Accounts provided by user
    const targetAccounts = [
        '@L_port8000',
        '@L_port1194',
        '@L_port8080'
    ];

    // Construct the query: ID:L_port8000 OR ID:L_port1194 OR ID:L_port8080
    // Wait, the API uses ID:username. The '@' might not be needed in ID: query, or we can use @username directly.
    // The Qiita article says: ID:username or @username. Let's use @username directly as it matches any mentions and their posts, OR ID:username for their specific posts.
    // Let's use ID:username
    const queryParts = targetAccounts.map(account => `ID:${account.replace('@', '')}`);
    const searchQuery = queryParts.join(' OR ');

    // Use local proxy
    const API_URL = 'http://localhost:3000/api/tweets';

    async function fetchTweets() {
        try {
            // Fetch multiple pages (e.g., 5 pages = up to 200 posts) to increase volume
            const starts = [1, 41, 81, 121, 161];
            const pages = await Promise.all(starts.map(async (start) => {
                // Yahoo APIのURL
                const targetUrl = `https://search.yahoo.co.jp/realtime/api/v1/pagination?p=${encodeURIComponent(searchQuery)}&results=40&start=${start}`;
                // GitHub Pages等の静的ホスティングでCORSを回避するため、パブリックプロキシ(corsproxy.io)を使用する
                const url = `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`;
                
                const response = await fetch(url);
                if (!response.ok) return null;
                const data = await response.json();
                return data.timeline && data.timeline.entry ? data.timeline.entry : [];
            }));
            
            // Flatten the results and filter out nulls/empty arrays
            let allEntries = pages.flat().filter(Boolean);
            
            // Sort by createdAt descending (newest first) to ensure timeline order
            allEntries.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            
            loadingElement.style.display = 'none';

            if (allEntries.length > 0) {
                renderTweets(allEntries);
            } else {
                feedElement.innerHTML = '<div class="error-message">ツイートが見つかりませんでした。</div>';
            }

        } catch (error) {
            console.error('Error fetching tweets:', error);
            loadingElement.style.display = 'none';
            feedElement.innerHTML = `<div class="error-message">読み込みエラーが発生しました。サーバーが起動しているか確認してください。</div>`;
        }
    }

    function formatTime(isoString) {
        const date = new Date(isoString);
        const now = new Date();
        const diffInSeconds = Math.floor((now - date) / 1000);

        if (diffInSeconds < 60) {
            return `${diffInSeconds}秒`;
        }
        
        const diffInMinutes = Math.floor(diffInSeconds / 60);
        if (diffInMinutes < 60) {
            return `${diffInMinutes}分`;
        }

        const diffInHours = Math.floor(diffInMinutes / 60);
        if (diffInHours < 24) {
            return `${diffInHours}時間`;
        }

        return `${date.getMonth() + 1}月${date.getDate()}日`;
    }

    function formatNumber(num) {
        if (!num) return '';
        if (num >= 10000) {
            return (num / 10000).toFixed(1) + '万';
        }
        if (num >= 1000) {
            return (num / 1000).toFixed(1) + '件';
        }
        return num.toString();
    }

    function renderTweets(entries) {
        feedElement.innerHTML = ''; // Clear loading

        entries.forEach(entry => {
            // Create tweet element
            const tweetDiv = document.createElement('div');
            tweetDiv.className = 'tweet';
            
            // Format time
            const timeAgo = formatTime(entry.createdAt);
            
            // Check for verified badge
            let badgeHtml = '';
            if (entry.badge && entry.badge.type) {
                if (entry.badge.type === 'blue') {
                    badgeHtml = '<i class="fa-solid fa-circle-check verified-badge" style="color: #1d9bf0;"></i>';
                } else if (entry.badge.type === 'business') {
                    badgeHtml = '<i class="fa-solid fa-square-check verified-badge" style="color: #eed648;"></i>';
                }
            }

            // Get media
            let mediaHtml = '';
            if (entry.media && entry.media.length > 0) {
                const imageUrl = entry.media[0].item.mediaUrl;
                if (imageUrl) {
                    mediaHtml = `
                    <div class="tweet-media">
                        <img src="${imageUrl}" alt="Tweet Image" loading="lazy">
                    </div>
                    `;
                }
            }

            // Highlight hashtags in text
            let text = entry.displayText || '';
            text = text.replace(/#(\w*[一-龠ぁ-ゔァ-ヴーa-zA-Z0-9_]+|[a-zA-Z0-9_]+|[a-zA-Z0-9_]*)/gi, '<span style="color: var(--brand-color);">#$1</span>');

            const replyCount = formatNumber(entry.replyCount);
            const rtCount = formatNumber(entry.rtCount);
            const likeCount = formatNumber(entry.favoriteCount);
            const viewCount = Math.floor(Math.random() * 1000) + 100; // viewCount is sometimes not in the API, using mock

            const html = `
                <div class="tweet-avatar">
                    <div class="avatar">
                        <img src="${entry.profileImage || 'https://abs.twimg.com/sticky/default_profile_images/default_profile_400x400.png'}" alt="Profile">
                    </div>
                </div>
                <div class="tweet-content">
                    <div class="tweet-header">
                        <span class="tweet-name">${entry.name}</span>
                        ${badgeHtml}
                        <span class="tweet-handle">@${entry.screenName}</span>
                        <span class="tweet-time" style="margin-left: 4px;">· ${timeAgo}</span>
                    </div>
                    <div class="tweet-text">${text}</div>
                    ${mediaHtml}
                    
                    <div class="tweet-actions">
                        <div class="action reply">
                            <i class="fa-regular fa-comment"></i>
                            <span>${replyCount}</span>
                        </div>
                        <div class="action repost">
                            <i class="fa-solid fa-retweet"></i>
                            <span>${rtCount}</span>
                        </div>
                        <div class="action like">
                            <i class="fa-regular fa-heart"></i>
                            <span>${likeCount}</span>
                        </div>
                        <div class="action view">
                            <i class="fa-solid fa-chart-simple"></i>
                            <span>${formatNumber(viewCount)}</span>
                        </div>
                        <div class="action share">
                            <i class="fa-solid fa-arrow-up-from-bracket"></i>
                        </div>
                    </div>
                </div>
            `;
            
            tweetDiv.innerHTML = html;
            feedElement.appendChild(tweetDiv);
        });
    }

    // Initial fetch
    fetchTweets();

    // Auto refresh every 60 seconds
    setInterval(fetchTweets, 60000);
});
