#!/usr/bin/env node
// handbook-push.mjs — check, then push handbook-app/ to ITS Apps Script project.
//
//   npm run handbook:push              check the derived copy, then push
//   npm run handbook:push -- --dry-run say which project and which clasp, push nothing
//
// Cycle 26 F57. Two things were wrong with `… && cd handbook-app && clasp push -f`:
//
//  1. The committed handbook-app/.clasp.json carries a PLACEHOLDER script id
//     (the real one is the operator's — a script id is not a secret, but this
//     one was never committed), so the deployed app could only be pushed from a
//     hand-edited, uncommitted file that the next checkout or pull puts back.
//     The id now comes from, in order:
//       - the HANDBOOK_SCRIPT_ID environment variable;
//       - handbook-app/.clasp.local.json — {"scriptId": "…"}, gitignored;
//       - the committed .clasp.json, once somebody commits the real id there.
//     While none gives one, the push REFUSES and says where to put it — it used
//     to hand the placeholder to clasp, which fails with an unrelated message.
//     When the id is not the committed one it is written into .clasp.json for
//     the push only, and the committed file is put back afterwards, pushed or
//     not (the web-app/ dev push does the same — scripts/push-env.sh).
//
//  2. It needed a `clasp` on the PATH and said nothing about which one ran. It
//     now picks one the way Team Tools' push does, and prints it: $CLASP when
//     set, else the clasp installed on this machine (the one `clasp login` ran
//     with — operator 2026-12-30), else the SAME pinned version through npx.
//
// Everything else in .clasp.json (rootDir, filePushOrder — load order matters)
// is the committed file's, whichever id is used.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const CLASP_DEFAULT = 'npx --yes @google/clasp@2.4.2';
export const PLACEHOLDER_RE = /^SET-ME/i;
const ID_RE = /^[A-Za-z0-9_-]{20,}$/;

/** Which clasp to run: { cmd, said }. The same order as scripts/push-env.sh's
 *  pick_clasp. An installed clasp that cannot say its version is not usable. */
export function pickClasp(env) {
  const set = String(env.CLASP || '').trim();
  if (set) return { cmd: set, said: set + ' (from $CLASP)' };
  const v = spawnSync('clasp --version', { shell: true, encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'ignore'] });
  if (v.status === 0) return { cmd: 'clasp', said: 'the installed one (' + String(v.stdout || '').trim().split('\n').pop() + ')' };
  return { cmd: CLASP_DEFAULT, said: 'none installed — using ' + CLASP_DEFAULT };
}

/** PURE — which script id to push to: { id, from } or { error }. */
export function resolveScriptId({ env, local, committed }) {
  const pick = [['the HANDBOOK_SCRIPT_ID environment variable', env], ['handbook-app/.clasp.local.json', local], ['the committed handbook-app/.clasp.json', committed]]
    .map(([from, v]) => [from, String(v == null ? '' : v).trim()])
    .filter(([, v]) => v && !PLACEHOLDER_RE.test(v))[0];
  if (!pick) {
    return { error: 'No script id for the handbook app. The committed handbook-app/.clasp.json holds a placeholder.\n' +
      '  Put the real id (Apps Script editor → Project Settings → Script ID) in ONE of:\n' +
      '    - handbook-app/.clasp.local.json   as {"scriptId": "…"}   (gitignored — it stays on this machine)\n' +
      '    - the HANDBOOK_SCRIPT_ID environment variable\n' +
      '    - handbook-app/.clasp.json itself, committed (see docs/operator-state.md, the handbook app)' };
  }
  if (!ID_RE.test(pick[1])) return { error: 'The script id from ' + pick[0] + ' does not look like one: "' + pick[1] + '".' };
  return { id: pick[1], from: pick[0] };
}

/** PURE — F65 (Cycle 28): may the push go out over this working tree? `porcelain` is
 *  `git status --porcelain -- <app>` (null when the app is not in a checkout: nothing to
 *  compare). Returns an error string, or null.
 *
 *  - `.clasp.json` differing from the commit refuses ALWAYS. The push writes the real
 *    script id into that TRACKED file and puts the committed one back afterwards; an
 *    interrupt the restore never saw (a killed terminal, SIGKILL) left the real id in a
 *    tracked file of a public repository, and the next push would have read it back as
 *    "the committed file" and restored IT. Nothing the push does may start from there.
 *  - any other uncommitted file refuses unless `allowDirty`: clasp pushes the working
 *    tree, so what went live would be in no commit — the derived-copy check above reads
 *    the same tree and cannot tell either. PUSH_ALLOW_DIRTY=1 is the deliberate override
 *    (the handbook has no dev instance to try a change on). */
export function pushTreeRefusal({ porcelain, allowDirty, claspRel }) {
  if (porcelain == null) return null;
  const paths = String(porcelain).split('\n').map((l) => l.replace(/\s+$/, '')).filter(Boolean)
    .map((l) => l.slice(3).replace(/^"|"$/g, '').split(' -> ').pop());
  if (!paths.length) return null;
  if (paths.indexOf(claspRel) >= 0) {
    return claspRel + ' differs from the committed file — an interrupted push may have left the real script id in it.\n' +
      '  Put the committed file back (git checkout -- ' + claspRel + '), check `git diff` shows nothing there, then push again.\n' +
      '  Nothing was pushed.';
  }
  if (allowDirty) return null;
  return 'uncommitted changes under the handbook app — a push sends the working tree, so what went live would be in no commit:\n' +
    paths.slice(0, 20).map((p) => '    ' + p).join('\n') + (paths.length > 20 ? '\n    … and ' + (paths.length - 20) + ' more' : '') + '\n' +
    '  Commit (or stash) them and push again, or set PUSH_ALLOW_DIRTY=1 to push them anyway. Nothing was pushed.';
}

/** The app's checkout: { top, porcelain } — paths relative to `top`, as `git status`
 *  prints them — or null when the app is not in one (no commit to compare with). */
function gitTree_(dir) {
  const top = spawnSync('git', ['-C', dir, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' });
  if (top.status !== 0) return null;
  const r = spawnSync('git', ['-C', dir, 'status', '--porcelain', '--', '.'], { encoding: 'utf8' });
  if (r.status !== 0) return null;
  return { top: top.stdout.trim(), porcelain: r.stdout };
}

function main(argv) {
  const dry = argv.includes('--dry-run');
  const at = argv.indexOf('--app');
  const app = at >= 0 && argv[at + 1] ? resolve(argv[at + 1]) : join(ROOT, 'handbook-app');
  const file = join(app, '.clasp.json');
  if (!existsSync(file)) { console.error('handbook-push: ' + file + ' is missing.'); return 2; }
  const original = readFileSync(file, 'utf8');
  let committed, local = '';
  try { committed = JSON.parse(original); } catch (e) { console.error('handbook-push: ' + file + ' is not JSON: ' + e.message); return 2; }
  const localFile = join(app, '.clasp.local.json');
  if (existsSync(localFile)) {
    try { local = (JSON.parse(readFileSync(localFile, 'utf8')) || {}).scriptId; }
    catch (e) { console.error('handbook-push: ' + localFile + ' is not JSON: ' + e.message); return 2; }
  }
  const got = resolveScriptId({ env: process.env.HANDBOOK_SCRIPT_ID, local, committed: committed.scriptId });
  if (got.error) { console.error('handbook-push: ' + got.error); return 1; }
  const tree = gitTree_(app);
  if (tree) {
    const claspRel = relative(tree.top, file).split(sep).join('/');
    const refused = pushTreeRefusal({ porcelain: tree.porcelain, allowDirty: process.env.PUSH_ALLOW_DIRTY === '1', claspRel });
    if (refused) { console.error('handbook-push: ' + refused); return 1; }
  }
  const { cmd: clasp, said } = pickClasp(process.env);   // after the refusals: they stay instant
  if (dry) {
    console.log('handbook-push (dry run): would push ' + app + ' to script ' + got.id + ' (from ' + got.from + ') with `' + clasp + ' push -f`.');
    return 0;
  }
  const check = spawnSync(process.execPath, [join(ROOT, 'scripts/handbook-sync.mjs'), '--check'], { cwd: ROOT, stdio: 'inherit' });
  if (check.status !== 0) { console.error('handbook-push: the derived copy is stale — run `npm run handbook:sync`, commit, then push.'); return check.status || 1; }
  const swap = committed.scriptId !== got.id;
  let status = 1;
  // F65 (Cycle 28): the `finally` below runs when clasp returns — but a SIGINT,
  // SIGTERM or SIGHUP with no handler ends node at once, between the swap and the
  // restore, and left the real id in the tracked file. With a handler, node stays
  // up, spawnSync returns (the child took the signal too), the `finally` restores,
  // and the handler then restores again (idempotent) and exits 130. SIGKILL cannot
  // be caught: that is what pushTreeRefusal's .clasp.json rule is for, next run.
  const restore = () => { if (swap) { try { writeFileSync(file, original); } catch (e) { /* reported below by the next run's refusal */ } } };
  ['SIGINT', 'SIGTERM', 'SIGHUP'].forEach((sig) => process.on(sig, () => { restore(); console.error('handbook-push: ' + sig + ' — the committed .clasp.json is back.'); process.exit(130); }));
  try {
    if (swap) writeFileSync(file, JSON.stringify(Object.assign({}, committed, { scriptId: got.id }), null, 2) + '\n');
    console.log('→ clasp: ' + said);
    console.log('→ Pushing the handbook app to script ' + got.id + ' (from ' + got.from + ')…');
    const res = spawnSync(clasp + ' push -f', { cwd: app, stdio: 'inherit', shell: true });
    status = res.status == null ? 1 : res.status;
  } finally {
    restore();   // the committed file, byte for byte — pushed or not
  }
  if (status === 0) {
    console.log('✓ Pushed. The /exec address still serves the OLD version until you cut a New version');
    console.log('  (Apps Script editor → Deploy → Manage deployments → Edit → Version: New version).');
  } else console.error('handbook-push: clasp exited ' + status + ' — nothing else was changed.');
  return status;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
