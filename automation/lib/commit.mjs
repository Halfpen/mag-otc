// 只喺 Steve 批准之後先用。需要：環境變數 MAG_GITHUB_TOKEN（fine-grained，只限 Halfpen/mag-otc Contents 讀寫）
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const git = (repo, args, env = {}) => {
  const r = spawnSync('git', ['-C', repo, ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
  if (r.status !== 0) throw new Error('git ' + args[0] + ' 失敗：' + (r.stderr || '').trim());
  return r.stdout.trim();
};

export function commitAndPush({ repo, date, baseSha, confirm, remote = 'https://github.com/Halfpen/mag-otc.git', branch = 'main' }) {
  if (!confirm) throw new Error('拒絕：要加 --confirm-push 先會 push');
  if (!process.env.MAG_GITHUB_TOKEN) throw new Error('冇 MAG_GITHUB_TOKEN');
  const askDir = fs.mkdtempSync(path.join(os.tmpdir(), 'magask-'));
  const ask = path.join(askDir, 'askpass.sh');
  fs.writeFileSync(ask, '#!/bin/sh\ncase "$1" in *sername*) echo x-access-token;; *) echo "$MAG_GITHUB_TOKEN";; esac\n', { mode: 0o700 });
  const env = { GIT_ASKPASS: ask, GIT_TERMINAL_PROMPT: '0' };
  try {
    git(repo, ['fetch', '--quiet', remote, branch], env);
    const remoteHead = git(repo, ['rev-parse', 'FETCH_HEAD']), head = git(repo, ['rev-parse', 'HEAD']);
    if (remoteHead !== baseSha || head !== baseSha) throw new Error(`repo 已經變咗（base ${baseSha.slice(0, 7)}，HEAD ${head.slice(0, 7)}，remote ${remoteHead.slice(0, 7)}）：要重新 build`);
    git(repo, ['add', 'index.html', 'data.json']);
    const staged = git(repo, ['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
    if (staged.some(f => !['index.html', 'data.json'].includes(f))) throw new Error('staged 有其他檔案：' + staged.join(','));
    if (!staged.length) throw new Error('冇改動');
    git(repo, ['-c', 'user.name=Mag Auto', '-c', 'user.email=mag-auto@users.noreply.github.com', 'commit', '--quiet', '-m', `Mag data + prices: ${date} (auto)`]);
    git(repo, ['push', '--quiet', remote, 'HEAD:' + branch], env);
    return git(repo, ['rev-parse', 'HEAD']);
  } finally { fs.rmSync(askDir, { recursive: true, force: true }); }
}
