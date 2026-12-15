import { httpJson, ukParts, isoUtc } from './util.mjs';

export function pageIdFromUrl(url) {
  const s = String(url);
  let m = s.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
  if (m) return m[1].toLowerCase();
  m = new URL(s).pathname.match(/([0-9a-f]{32})$/i);
  if (!m) throw new Error('Notion 連結入面搵唔到 page id: ' + s);
  const h = m[1].toLowerCase();
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-');
}

const val = v => (v && v.value && v.value.value) ? v.value.value : (v ? v.value : null);
const titleOf = b => ((b && b.properties && b.properties.title) || []).map(seg => seg[0]).join('');

// 用 notion.site 公開嘅 loadPageChunk（唔使登入；要 browser UA，否則 403）
export async function fetchNotion(url) {
  const u = new URL(url);
  if (!/\.notion\.site$/i.test(u.hostname)) throw new Error('只接受 https://xxx.notion.site/… 連結');
  const pid = pageIdFromUrl(url);
  const api = `https://${u.hostname}/api/v3/loadPageChunk`;
  const blocks = {};
  let cursor = { stack: [] }, n = 0;
  do {
    const d = await httpJson(api, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ page: { id: pid }, limit: 100, cursor, chunkNumber: n, verticalColumns: false }) });
    for (const [k, v] of Object.entries((d.recordMap && d.recordMap.block) || {})) { const b = val(v); if (b) blocks[k] = b; }
    cursor = d.cursor || { stack: [] }; n++;
  } while (cursor.stack && cursor.stack.length && n < 40);
  const root = blocks[pid];
  if (!root) throw new Error('loadPageChunk 冇返回 root block');
  const lines = [], missing = [];
  const walk = (id, depth) => {
    const b = blocks[id];
    if (!b) { missing.push(id); return; }
    const t = titleOf(b);
    if (t) lines.push(t);
    if (b.type === 'page' && depth > 0) return;           // 子頁面只取標題，唔入去
    for (const c of b.content || []) walk(c, depth + 1);
  };
  for (const c of root.content || []) walk(c, 1);
  const c = ukParts(root.created_time), e = ukParts(root.last_edited_time);
  const meta = {
    notion_url: url, page_id: pid, title: titleOf(root),
    created_at_utc: isoUtc(root.created_time), edited_at_utc: isoUtc(root.last_edited_time),
    uk_date: c.date, uk_created_time: c.time, uk_edited_time: e.time,
    fetched_at_utc: new Date().toISOString(), chunks: n, block_count: Object.keys(blocks).length,
    line_count: lines.length, missing_blocks: missing.length, page_version: root.version,
  };
  return { meta, lines, blocks };
}
