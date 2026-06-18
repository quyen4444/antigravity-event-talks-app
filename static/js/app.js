// App State
let state = {
  allEntries: [],
  filteredEntries: [],
  selectedTag: 'All',
  searchQuery: '',
  selectedNote: null,
  isRefreshing: false
};

// DOM Elements
const elements = {
  notesContainer: document.getElementById('notes-container'),
  searchInput: document.getElementById('search-input'),
  filterTagsContainer: document.getElementById('filter-tags'),
  refreshBtn: document.getElementById('refresh-btn'),
  refreshIcon: document.getElementById('refresh-icon'),
  lastUpdatedText: document.getElementById('last-updated-text'),
  feedTitle: document.getElementById('feed-title'),
  exportCsvBtn: document.getElementById('export-csv-btn'),
  themeToggleBtn: document.getElementById('theme-toggle-btn'),
  themeIconSun: document.getElementById('theme-icon-sun'),
  themeIconMoon: document.getElementById('theme-icon-moon'),
  
  // Modal Elements
  modalOverlay: document.getElementById('tweet-modal'),
  modalClose: document.getElementById('modal-close'),
  cancelTweetBtn: document.getElementById('cancel-tweet-btn'),
  postTweetBtn: document.getElementById('post-tweet-btn'),
  tweetTextarea: document.getElementById('tweet-textarea'),
  charCounter: document.getElementById('char-counter'),
  previewText: document.getElementById('tweet-preview-text'),
  previewType: document.getElementById('preview-type'),
  
  // Toast
  toast: document.getElementById('toast'),
  toastMessage: document.getElementById('toast-message')
};

// Standard types and colors map for seeding tags
const KNOWN_TYPES = ['Feature', 'Announcement', 'Issue', 'Fixed', 'Changed', 'Deprecated'];

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  initTheme();
  fetchReleaseNotes(false);
});

// Event Listeners
function setupEventListeners() {
  // Refresh Feed
  elements.refreshBtn.addEventListener('click', () => {
    fetchReleaseNotes(true);
  });

  // Export CSV
  elements.exportCsvBtn.addEventListener('click', () => {
    exportToCSV();
  });

  // Theme Toggle
  elements.themeToggleBtn.addEventListener('click', toggleTheme);

  // Search Input (Debounced keyup)
  let searchTimeout;
  elements.searchInput.addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      state.searchQuery = e.target.value.trim().toLowerCase();
      filterAndRender();
    }, 200);
  });

  // Clear search on Escape key press
  elements.searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      elements.searchInput.value = '';
      state.searchQuery = '';
      filterAndRender();
    }
  });

  // Modal actions
  elements.modalClose.addEventListener('click', closeModal);
  elements.cancelTweetBtn.addEventListener('click', closeModal);
  elements.modalOverlay.addEventListener('click', (e) => {
    if (e.target === elements.modalOverlay) closeModal();
  });

  // Textarea input for character counter and preview synchronization
  elements.tweetTextarea.addEventListener('input', (e) => {
    updateTweetComposer(e.target.value);
  });

  // Tweet Button
  elements.postTweetBtn.addEventListener('click', handlePostTweet);
}

// Fetch Release Notes from API
async function fetchReleaseNotes(forceRefresh = false) {
  if (state.isRefreshing) return;
  
  setRefreshingState(true);
  
  try {
    const url = `/api/release-notes${forceRefresh ? '?refresh=true' : ''}`;
    const response = await fetch(url);
    const result = await response.json();
    
    if (result.success) {
      state.allEntries = result.entries;
      
      // Update metadata
      if (elements.feedTitle) {
        elements.feedTitle.innerText = result.title;
      }
      
      updateLastUpdatedTime(result.fetched_at);
      
      // Render tags dynamic based on active types
      renderFilterTags();
      
      // Filter & Render Cards
      filterAndRender();
      
      showToast(forceRefresh ? 'Feed refreshed successfully' : 'Release notes loaded', 'success');
    } else {
      showToast(`Error: ${result.error}`, 'error');
      renderEmptyState("Failed to retrieve updates", "There was an issue processing the server response.");
    }
  } catch (error) {
    console.error('Fetch error:', error);
    showToast('Failed to fetch release notes from server.', 'error');
    renderEmptyState("Network Connection Error", "Please verify the Flask server is running and try again.");
  } finally {
    setRefreshingState(false);
  }
}

// Set loading UI states
function setRefreshingState(isRefreshing) {
  state.isRefreshing = isRefreshing;
  
  if (isRefreshing) {
    elements.refreshIcon.classList.add('spinner');
    elements.refreshBtn.disabled = true;
    
    if (state.allEntries.length === 0) {
      elements.notesContainer.innerHTML = `
        <div class="loading-container">
          <div class="loading-spinner"></div>
          <div class="loading-text">Fetching latest Google BigQuery releases...</div>
        </div>
      `;
    }
  } else {
    elements.refreshIcon.classList.remove('spinner');
    elements.refreshBtn.disabled = false;
  }
}

// Format fetched timestamp
function updateLastUpdatedTime(timestamp) {
  const date = new Date(timestamp * 1000);
  const timeString = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  elements.lastUpdatedText.innerText = `Last updated: ${timeString}`;
}

// Dynamic Filter Tags rendering
function renderFilterTags() {
  // Get all unique types in entries
  const presentTypes = new Set(state.allEntries.map(e => e.type));
  
  // Combine known and new types, filter tags
  const uniqueTags = ['All', ...Array.from(presentTypes)];
  const uniqueOrderedTags = [...new Set(uniqueTags)]; // deduplicate just in case
  
  elements.filterTagsContainer.innerHTML = '';
  
  uniqueOrderedTags.forEach(tag => {
    const tagBtn = document.createElement('button');
    tagBtn.className = `filter-tag ${state.selectedTag === tag ? 'active' : ''}`;
    tagBtn.innerText = tag;
    tagBtn.addEventListener('click', () => {
      // Toggle tag
      document.querySelectorAll('.filter-tag').forEach(b => b.classList.remove('active'));
      tagBtn.classList.add('active');
      state.selectedTag = tag;
      filterAndRender();
    });
    elements.filterTagsContainer.appendChild(tagBtn);
  });
}

// Filter logic
function filterAndRender() {
  state.filteredEntries = state.allEntries.filter(entry => {
    // Check Tag Match
    const matchesTag = state.selectedTag === 'All' || entry.type === state.selectedTag;
    
    // Check Search Match
    const searchString = `${entry.date} ${entry.type} ${entry.text}`.toLowerCase();
    const matchesSearch = !state.searchQuery || searchString.includes(state.searchQuery);
    
    return matchesTag && matchesSearch;
  });
  
  renderNotes();
}

// Render Notes to Container
function renderNotes() {
  elements.notesContainer.innerHTML = '';
  
  if (state.filteredEntries.length === 0) {
    renderEmptyState(
      "No updates found", 
      state.searchQuery 
        ? `No results match your search query: "${state.searchQuery}". Try clearing some filters.`
        : `No release notes available for category: "${state.selectedTag}".`
    );
    return;
  }
  
  state.filteredEntries.forEach(entry => {
    const card = document.createElement('article');
    card.className = 'note-card';
    card.id = `card-${entry.id}`;
    
    // Construct HTML content, optionally highlighting search terms
    let displayBody = entry.html;
    if (state.searchQuery) {
      displayBody = highlightSearchText(displayBody, state.searchQuery);
    }
    
    const badgeClass = getBadgeClass(entry.type);
    
    card.innerHTML = `
      <div class="card-meta">
        <div class="card-meta-left">
          <span class="badge ${badgeClass}">${entry.type}</span>
          <span class="update-date">
            <svg viewBox="0 0 24 24"><path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2zm-7 5h5v5h-5v-5z"/></svg>
            ${entry.date}
          </span>
        </div>
        <div class="card-meta-actions" style="display: flex; gap: 0.5rem;">
          <button class="btn btn-secondary" onclick="copyToClipboard('${entry.id}')" style="padding: 0.4rem 0.8rem; font-size: 0.75rem;" title="Copy to Clipboard">
            <svg width="14" height="14" fill="currentColor" viewBox="0 0 24 24" style="margin-right: 2px; vertical-align: middle;"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>
            Copy
          </button>
          <button class="btn btn-secondary btn-primary" onclick="openTweetComposer('${entry.id}')" style="padding: 0.4rem 0.8rem; font-size: 0.75rem;">
            <svg width="14" height="14" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
            Compose Tweet
          </button>
        </div>
      </div>
      <div class="card-body">
        ${displayBody}
      </div>
      <div class="card-actions">
        ${entry.link ? `
          <a href="${entry.link}" target="_blank" class="card-link" rel="noopener noreferrer">
            View Source Documentation
            <svg viewBox="0 0 24 24"><path d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41 9.83-9.83V10h2V3h-7z"/></svg>
          </a>
        ` : ''}
      </div>
    `;
    
    elements.notesContainer.appendChild(card);
  });
}

// Empty State Renderer
function renderEmptyState(title, description) {
  elements.notesContainer.innerHTML = `
    <div class="empty-state">
      <svg viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-2 10H7v-2h10v2zm0-4H7V7h10v2zm0 8H7v-2h10v2z"/></svg>
      <h3>${title}</h3>
      <p>${description}</p>
      ${(state.selectedTag !== 'All' || state.searchQuery) ? `
        <button class="btn btn-primary" onclick="resetFilters()" style="margin-top: 1.25rem; padding: 0.5rem 1rem; font-size: 0.8rem;">
          Clear Filters & Search
        </button>
      ` : ''}
    </div>
  `;
}

// Simple highlighter helper
function highlightSearchText(htmlContent, query) {
  if (!query) return htmlContent;
  
  // Simple check to avoid corrupting HTML tags
  const regex = new RegExp(`(?![^<>]*>)(${escapeRegExp(query)})`, 'gi');
  return htmlContent.replace(regex, '<mark style="background: rgba(251, 191, 36, 0.3); color: #fff; padding: 0.1rem 0.2rem; border-radius: 4px;">$1</mark>');
}

function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Badge styling helper
function getBadgeClass(type) {
  const normType = type ? type.toLowerCase() : '';
  if (normType.includes('feature')) return 'badge-feature';
  if (normType.includes('issue')) return 'badge-issue';
  if (normType.includes('fixed')) return 'badge-fixed';
  if (normType.includes('change')) return 'badge-changed';
  if (normType.includes('deprecat')) return 'badge-deprecated';
  if (normType.includes('announce')) return 'badge-announcement';
  return 'badge-default';
}

// Tweet Composer Logic
window.openTweetComposer = function(entryId) {
  const note = state.allEntries.find(e => e.id === entryId);
  if (!note) return;
  
  state.selectedNote = note;
  
  // Highlight card visually
  document.querySelectorAll('.note-card').forEach(c => c.classList.remove('selected'));
  const card = document.getElementById(`card-${entryId}`);
  if (card) card.classList.add('selected');
  
  // Format initial tweet content
  // Template: 📢 BigQuery [Type] (June 16): [Text contents]
  // Read more: [Link]
  const typeTag = note.type ? `[${note.type}]` : '';
  const dateStr = note.date;
  
  // Extract a clean paragraph text (remove Markdown/formatting leftover)
  let cleanText = note.text;
  
  // Compose final Tweet layout
  const linkText = note.link ? `\n\nRead more: ${note.link}` : '';
  const header = `📢 Google BigQuery ${typeTag} (${dateStr}):\n`;
  
  // Maximum character calculation
  // Twitter limits at 280. Links take exactly 23 characters in Twitter's t.co shortener.
  // We compute the length as if the link is 23 characters long.
  const linkLength = note.link ? 23 + 2 : 0; // 23 for t.co link, 2 for newlines
  const availableLength = 280 - header.length - linkLength;
  
  if (cleanText.length > availableLength) {
    cleanText = cleanText.substring(0, availableLength - 3) + '...';
  }
  
  const defaultTweet = `${header}${cleanText}${linkText}`;
  
  elements.tweetTextarea.value = defaultTweet;
  updateTweetComposer(defaultTweet);
  
  // Open Modal
  elements.modalOverlay.classList.add('active');
  elements.tweetTextarea.focus();
};

function closeModal() {
  elements.modalOverlay.classList.remove('active');
  
  // Clear selection highlight
  if (state.selectedNote) {
    const card = document.getElementById(`card-${state.selectedNote.id}`);
    if (card) card.classList.remove('selected');
  }
  
  state.selectedNote = null;
}

// Update Tweet stats and Preview in real time
function updateTweetComposer(text) {
  // Calculate simulated characters. 
  // We must calculate links as 23 characters for accurate count representation.
  let calculatedLength = text.length;
  
  if (state.selectedNote && state.selectedNote.link) {
    // Replace the literal URL in length check with 23 characters
    const urlPattern = new RegExp(escapeRegExp(state.selectedNote.link), 'g');
    const textWithoutUrl = text.replace(urlPattern, '');
    const urlOccurrences = (text.match(urlPattern) || []).length;
    calculatedLength = textWithoutUrl.length + (urlOccurrences * 23);
  }
  
  const remaining = 280 - calculatedLength;
  elements.charCounter.innerText = remaining;
  
  // Styles for character alert
  elements.charCounter.className = 'char-counter';
  if (remaining < 30 && remaining >= 0) {
    elements.charCounter.classList.add('warning');
  } else if (remaining < 0) {
    elements.charCounter.classList.add('danger');
  }
  
  // Enable/Disable Tweet Button
  if (calculatedLength === 0 || remaining < 0) {
    elements.postTweetBtn.disabled = true;
    elements.postTweetBtn.style.opacity = 0.5;
    elements.postTweetBtn.style.cursor = 'not-allowed';
  } else {
    elements.postTweetBtn.disabled = false;
    elements.postTweetBtn.style.opacity = 1;
    elements.postTweetBtn.style.cursor = 'pointer';
  }
  
  // Update X preview box contents
  // Render links with standard style
  let previewHtml = escapeHtml(text);
  if (state.selectedNote && state.selectedNote.link) {
    const escapedUrl = escapeHtml(state.selectedNote.link);
    previewHtml = previewHtml.replace(
      new RegExp(escapeRegExp(escapedUrl), 'g'), 
      `<a href="${escapedUrl}" target="_blank" rel="noopener noreferrer">${escapedUrl}</a>`
    );
  }
  
  elements.previewText.innerHTML = previewHtml;
  elements.previewType.innerText = state.selectedNote ? state.selectedNote.type : 'Update';
}

// Simple HTML escaping helper
function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Post Tweet triggers Web Intent
function handlePostTweet() {
  const text = elements.tweetTextarea.value.trim();
  if (!text) return;
  
  // Twitter Intent URL: https://twitter.com/intent/tweet?text=URL_ENCODED_TEXT
  const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
  
  // Open Twitter in a new window/tab
  window.open(twitterIntentUrl, '_blank', 'noopener,noreferrer');
  
  closeModal();
  showToast('Opened Twitter Web Composer', 'success');
}

// Toast notification trigger
function showToast(message, type = 'success') {
  elements.toastMessage.innerText = message;
  elements.toast.className = `toast toast-${type} active`;
  
  setTimeout(() => {
    elements.toast.classList.remove('active');
  }, 3500);
}

// Copy plain text content of release to clipboard
window.copyToClipboard = function(entryId) {
  const note = state.allEntries.find(e => e.id === entryId);
  if (!note) return;
  
  // Build a nice formatted text representation
  const textToCopy = `Google BigQuery [${note.type}] (${note.date}):\n${note.text}\n\nSource: ${note.link}`;
  
  navigator.clipboard.writeText(textToCopy)
    .then(() => {
      showToast('Copied to clipboard!', 'success');
    })
    .catch(err => {
      console.error('Copy failed:', err);
      showToast('Failed to copy to clipboard', 'error');
    });
};

// Export currently filtered entries to CSV
function exportToCSV() {
  if (state.filteredEntries.length === 0) {
    showToast('No entries to export.', 'error');
    return;
  }
  
  const headers = ['ID', 'Date', 'Type', 'Content', 'Link'];
  const escapeCSV = (val) => {
    if (val === null || val === undefined) return '""';
    let str = String(val);
    str = str.replace(/"/g, '""');
    return `"${str}"`;
  };
  
  const csvRows = [];
  csvRows.push(headers.join(','));
  
  state.filteredEntries.forEach(entry => {
    const row = [
      escapeCSV(entry.id),
      escapeCSV(entry.date),
      escapeCSV(entry.type),
      escapeCSV(entry.text),
      escapeCSV(entry.link)
    ];
    csvRows.push(row.join(','));
  });
  
  const csvContent = csvRows.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  
  const timestamp = new Date().toISOString().split('T')[0];
  const category = state.selectedTag ? state.selectedTag.toLowerCase() : 'all';
  link.setAttribute('download', `bigquery_releases_${category}_${timestamp}.csv`);
  link.style.visibility = 'hidden';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  showToast(`Exported ${state.filteredEntries.length} items to CSV`, 'success');
}

// Initialize theme state from local storage or preference settings
function initTheme() {
  const savedTheme = localStorage.getItem('theme');
  const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  
  // Choose light if explicitly set to light, or no setting and prefers light (dark is default)
  const isLight = savedTheme === 'light' || (!savedTheme && !systemPrefersDark);
  
  if (isLight) {
    document.documentElement.setAttribute('data-theme', 'light');
    elements.themeIconSun.style.display = 'none';
    elements.themeIconMoon.style.display = 'block';
  } else {
    document.documentElement.removeAttribute('data-theme');
    elements.themeIconSun.style.display = 'block';
    elements.themeIconMoon.style.display = 'none';
  }
}

// Toggle page color theme between dark and light modes
function toggleTheme() {
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  
  if (isLight) {
    document.documentElement.removeAttribute('data-theme');
    localStorage.setItem('theme', 'dark');
    elements.themeIconSun.style.display = 'block';
    elements.themeIconMoon.style.display = 'none';
    showToast('Switched to Dark Mode', 'success');
  } else {
    document.documentElement.setAttribute('data-theme', 'light');
    localStorage.setItem('theme', 'light');
    elements.themeIconSun.style.display = 'none';
    elements.themeIconMoon.style.display = 'block';
    showToast('Switched to Light Mode', 'success');
  }
}

// Reset all active filters and search queries
window.resetFilters = function() {
  state.selectedTag = 'All';
  state.searchQuery = '';
  elements.searchInput.value = '';
  
  // Highlight the 'All' tag and deactivate other tags
  document.querySelectorAll('.filter-tag').forEach(b => {
    if (b.innerText === 'All') {
      b.classList.add('active');
    } else {
      b.classList.remove('active');
    }
  });
  
  filterAndRender();
  showToast('Filters cleared', 'success');
};
