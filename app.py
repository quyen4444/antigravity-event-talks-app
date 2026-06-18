import urllib.request
import xml.etree.ElementTree as ET
import time
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Simple in-memory cache
feed_cache = {
    'data': None,
    'last_updated': 0
}
CACHE_TTL = 300  # 5 minutes in seconds

def fetch_and_parse_feed(force_refresh=False):
    current_time = time.time()
    if not force_refresh and feed_cache['data'] and (current_time - feed_cache['last_updated'] < CACHE_TTL):
        return feed_cache['data'], 'cached'
    
    url = 'https://docs.cloud.google.com/feeds/bigquery-release-notes.xml'
    req = urllib.request.Request(
        url, 
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
    )
    
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
        
        root = ET.fromstring(xml_data)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = []
        feed_title = root.find('atom:title', ns).text if root.find('atom:title', ns) is not None else "BigQuery Release Notes"
        
        for e in root.findall('atom:entry', ns):
            date_str = e.find('atom:title', ns).text  # e.g., "June 16, 2026"
            updated_str = e.find('atom:updated', ns).text  # e.g., "2026-06-16T00:00:00-07:00"
            link_el = e.find('atom:link', ns)
            link = link_el.attrib.get('href') if link_el is not None else ''
            
            content_el = e.find('atom:content', ns)
            content_html = content_el.text if content_el is not None else ''
            
            if not content_html:
                continue
            
            # Parse HTML content
            soup = BeautifulSoup(content_html, 'html.parser')
            headings = soup.find_all('h3')
            
            if not headings:
                # If there are no <h3> tags, treat the whole entry content as one general update
                text_content = soup.get_text(separator=' ').strip()
                entries.append({
                    'id': e.find('atom:id', ns).text or f"bq-rn-{updated_str}",
                    'date': date_str,
                    'updated': updated_str,
                    'link': link,
                    'type': 'Announcement',  # Default type if no h3 headings
                    'html': str(soup),
                    'text': text_content
                })
                continue
            
            for idx, h3 in enumerate(headings):
                update_type = h3.get_text().strip()
                
                # Gather all sibling elements after this h3, until the next h3
                sibling_htmls = []
                sibling_texts = []
                current = h3.next_sibling
                while current and current.name != 'h3':
                    if current.name:
                        sibling_htmls.append(str(current))
                        sibling_texts.append(current.get_text().strip())
                    elif isinstance(current, str) and current.strip():
                        # text node
                        sibling_texts.append(current.strip())
                    current = current.next_sibling
                
                html_body = "".join(sibling_htmls).strip()
                text_body = " ".join([t for t in sibling_texts if t]).strip()
                
                # Build an anchor link if possible
                anchor_link = link
                if link:
                    # Anchor naming convention usually matches the title/date
                    safe_anchor = date_str.replace(' ', '_').replace(',', '')
                    anchor_link = f"{link}#{safe_anchor}"
                
                # Unique ID for the split update
                entry_id = e.find('atom:id', ns).text or f"bq-rn-{updated_str}"
                sub_id = f"{entry_id}#{update_type}#{idx}"
                
                entries.append({
                    'id': sub_id,
                    'date': date_str,
                    'updated': updated_str,
                    'link': anchor_link,
                    'type': update_type,
                    'html': html_body,
                    'text': text_body
                })
                
        # Cache the results
        feed_cache['data'] = {
            'title': feed_title,
            'entries': entries,
            'fetched_at': current_time
        }
        feed_cache['last_updated'] = current_time
        return feed_cache['data'], 'live'
        
    except Exception as ex:
        print(f"Error fetching/parsing feed: {ex}")
        # Return cache as fallback if available
        if feed_cache['data']:
            return feed_cache['data'], 'fallback'
        raise ex

@app.route('/')
def home():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        data, source = fetch_and_parse_feed(force_refresh)
        return jsonify({
            'success': True,
            'source': source,
            'title': data['title'],
            'fetched_at': data['fetched_at'],
            'entries': data['entries']
        })
    except Exception as ex:
        return jsonify({
            'success': False,
            'error': str(ex)
        }), 500

if __name__ == '__main__':
    # Running on local development server
    app.run(host='0.0.0.0', port=5000, debug=True)
