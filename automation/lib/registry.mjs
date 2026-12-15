import path from 'node:path';
import { ASSETS, NAME_TO_CK } from '../config.mjs';
import { exists, readJson } from './util.mjs';

// 內建 ASSETS + repo 嘅 assets_extra.json（同 admin registerAsset 一樣）
export function loadRegistry(repoDir) {
  const assets = ASSETS.map(a => ({ ck: a[0], name: a[1], display: a[2], symbol: a[3], source: a[4], extra: false }));
  const nameToCk = { ...NAME_TO_CK };
  const p = path.join(repoDir, 'assets_extra.json');
  const extra = exists(p) ? (readJson(p).assets || []) : [];
  for (const a of extra) {
    if (!assets.some(x => x.ck === a.ck)) assets.push({ ck: a.ck, name: a.name, display: a.display, symbol: a.symbol || null, source: a.source, group: a.group, extra: true });
    for (const n of a.aliases || []) if (n) nameToCk[n] = a.ck;
  }
  return { assets, nameToCk, extraRaw: extra };
}
