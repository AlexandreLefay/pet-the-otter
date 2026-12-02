// Les règles de la base (database.rules.json), jouées par un petit interprète : la cascade des .read et
// .write, et tous les .validate. Ce n'est pas l'émulateur de Firebase, mais ça attrape une règle oubliée.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'

const rules = JSON.parse(fs.readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8')).rules
const at = (v, p) => p.reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), v)
const snap = (root, path) => ({
  val: () => { const v = at(root, path); return v === undefined ? null : v },
  exists() { return this.val() !== null },
  child: k => snap(root, [...path, ...String(k).split('/')]),
  parent: () => snap(root, path.slice(0, -1)),
  hasChildren: ks => { const v = at(root, path); return !!v && typeof v === 'object' && ks.every(k => v[k] !== undefined) },
  isString: () => typeof at(root, path) === 'string', isNumber: () => typeof at(root, path) === 'number', isBoolean: () => typeof at(root, path) === 'boolean',
})
const NOW = 1e12
const ev = (expr, vars) => {
  if (typeof expr === 'boolean') return expr
  try { return !!new Function(...Object.keys(vars), `return (${expr})`)(...Object.values(vars)) } catch { return false }
}
const step = (node, k) => { if (!node) return null; if (node[k] && !k.startsWith('.')) return [node[k], null]; const w = Object.keys(node).find(x => x.startsWith('$')); return w ? [node[w], w] : null }
function can(kind, root, next, path, auth) {
  const vars = {}
  let node = rules
  for (let i = 0; ; i++) {
    const p = path.slice(0, i)
    if (node?.['.' + kind] !== undefined && ev(node['.' + kind], { auth, now: NOW, root: snap(root, []), data: snap(root, p), newData: snap(next, p), ...vars })) return true
    if (i === path.length) return false
    const s = step(node, path[i]); if (!s) return false
    node = s[0]; if (s[1]) vars[s[1]] = path[i]
  }
}
function validate(root, next, path, auth) {
  const walk = (node, p, vars) => {
    if (at(next, p) === undefined) return true
    if (node?.['.validate'] !== undefined && !ev(node['.validate'], { auth, now: NOW, root: snap(root, []), data: snap(root, p), newData: snap(next, p), ...vars })) return false
    const v = at(next, p)
    if (v && typeof v === 'object') for (const k of Object.keys(v)) { const s = step(node, k); if (s && !walk(s[0], [...p, k], s[1] ? { ...vars, [s[1]]: k } : vars)) return false }
    return true
  }
  const vars = {}
  let node = rules
  for (const k of path) { const s = step(node, k); if (!s) return true; node = s[0]; if (s[1]) vars[s[1]] = k }
  return walk(node, path, vars)
}
const clone = v => JSON.parse(JSON.stringify(v))
function update(root, changes, auth) {
  const next = clone(root)
  for (const [p, v] of Object.entries(changes)) { const ks = p.split('/'); let o = next; ks.slice(0, -1).forEach(k => { o = o[k] ??= {} }); if (v === null) delete o[ks.at(-1)]; else o[ks.at(-1)] = v }
  for (const p of Object.keys(changes)) { const ks = p.split('/'); if (!can('write', root, next, ks, auth) || (changes[p] !== null && !validate(root, next, ks, auth))) return null }
  return next
}
const ok = (name, got, want) => test(name, () => assert.equal(!!got, want))
const K = 'a'.repeat(40), K2 = 'b'.repeat(40), line = (score = 5) => ({ name: 'Lou', score, marees: 0, finished: false, play: 3, t: NOW })
const A = { uid: 'A' }, B = { uid: 'B' }, M = { uid: 'M' }
let db = { admins: { M: true }, adminKey: 'secret', leaderboard: { vieux: line() } }
const claim = (id, u, k) => ({ [`keys/${id}`]: k, [`owners/${id}/${u}`]: k })
ok('sans connexion, on ne réclame rien', update(db, claim('l1', 'A', K), null), false)
let d1 = update(db, claim('l1', 'A', K), A); ok('A réclame une ligne neuve', d1, true)
ok('A inscrit un autre compte que le sien', update(db, claim('l1', 'B', K), A), false)
ok('clé trop courte refusée', update(db, claim('l1', 'A', 'x'), A), false)
d1 = update(d1, { 'leaderboard/l1': line() }, A); ok('A écrit sa ligne', d1, true)
ok('A met à jour son score', update(d1, { 'leaderboard/l1': line(9) }, A), true)
ok('B écrit la ligne de A', update(d1, { 'leaderboard/l1': line(9) }, B), false)
ok('un inconnu sans connexion écrit la ligne de A', update(d1, { 'leaderboard/l1': line(9) }, null), false)
ok('B réclame la ligne de A avec une autre clé', update(d1, claim('l1', 'B', K2), B), false)
ok('B s’inscrit sans toucher à la clé', update(d1, { 'owners/l1/B': K2 }, B), false)
ok('B change la clé', update(d1, { 'keys/l1': K2 }, B), false)
ok('B efface la clé', update(d1, { 'keys/l1': null }, B), false)
ok('B efface l’inscription de A', update(d1, { 'owners/l1/A': null }, B), false)
ok('B efface la ligne de A', update(d1, { 'leaderboard/l1': null }, B), false)
ok('A, autre appareil (compte A2), avec la clé', (() => { const x = update(d1, claim('l1', 'A2', K), { uid: 'A2' }); return x && update(x, { 'leaderboard/l1': line(11) }, { uid: 'A2' }) })(), true)
ok('A revient (même compte, même clé)', update(d1, claim('l1', 'A', K), A), true)
ok('ancienne ligne : son joueur la réclame et l’écrit', (() => { const x = update(db, claim('vieux', 'A', K), A); return x && update(x, { 'leaderboard/vieux': line(7) }, A) })(), true)
ok('score invalide refusé', update(d1, { 'leaderboard/l1': line(1e15) }, A), false)
ok('personne ne lit les clés', can('read', d1, d1, ['keys', 'l1'], A), false)
ok('ni les inscriptions', can('read', d1, d1, ['owners', 'l1'], A), false)
ok('ni adminKey', can('read', d1, d1, ['adminKey'], M), false)
ok('tout le monde lit le classement', can('read', d1, d1, ['leaderboard'], null), true)
ok('tout le monde reconnaît les règles', can('read', d1, d1, ['config', 'locks'], null), true)
ok('A devient admin', update(d1, { 'admins/A': true }, A), false)
ok('A retire M des admins', update(d1, { 'admins/M': null }, A), false)
const d2 = update(d1, { 'banned/l1': { name: 'Lou', t: 1 }, 'leaderboard/l1': null }, M); ok('l’admin retire A', d2, true)
ok('A, banni, n’écrit plus', update(d2, { 'leaderboard/l1': line() }, A), false)
ok('A lit la liste des bannis', can('read', d2, d2, ['banned'], A), false)
ok('l’admin la lit', can('read', d2, d2, ['banned'], M), true)
const d3 = update(d2, { 'banned/l1': null }, M); ok('l’admin réintègre A', d3, true)
ok('A se réintègre', update(d2, { 'banned/l1': null }, A), false)
ok('A réécrit', update(d3, { 'leaderboard/l1': line() }, A), true)
ok('A bannit B', update(d1, { 'banned/l2': { name: 'x', t: 1 } }, A), false)
ok('l’admin efface une ligne sans bannir', update(d1, { 'leaderboard/l1': null }, M), true)
ok('l’admin publie une annonce', update(d1, { 'config/notice': { text: 'salut', t: 5 } }, M), true)
ok('l’admin retire l’annonce', update(d1, { 'config/notice': null }, M), true)
ok('A publie une annonce', update(d1, { 'config/notice': { text: 'salut', t: 5 } }, A), false)
ok('tout le monde lit l’annonce', can('read', d1, d1, ['config', 'notice'], null), true)
ok('l’admin garde l’annonce sous la cloche', update(d1, { 'news/n1': { text: 'salut', t: 5 } }, M), true)
ok('l’admin efface un message de la cloche', update(d1, { 'news/n1': null }, M), true)
ok('A écrit sous la cloche', update(d1, { 'news/n1': { text: 'salut', t: 5 } }, A), false)
ok('message vide refusé', update(d1, { 'news/n1': { text: '', t: 5 } }, M), false)
ok('tout le monde lit la cloche', can('read', d1, d1, ['news'], null), true)
ok('A lit sa propre fiche admin', can('read', d1, d1, ['admins', 'A'], A), true)
ok('A lit celle de M', can('read', d1, d1, ['admins', 'M'], A), false)
ok('présence sans connexion', update(d1, { 'presence/p': { t: 5 } }, null), true)
ok('présence avec pseudo', update(d1, { 'presence/p': { t: 5, n: 'Lou' } }, null), true)
ok('présence : pseudo trop long', update(d1, { 'presence/p': { t: 5, n: 'x'.repeat(17) } }, null), false)
ok('présence : champ inconnu', update(d1, { 'presence/p': { t: 5, ip: '1' } }, null), false)
ok('ancien code admin : bannir', update(d1, { 'banned/l1': 'secret' }, null), true)
ok('mauvais code', update(d1, { 'banned/l1': 'faux' }, null), false)
ok('écrire ailleurs', update(d1, { 'nimporte/x': 1 }, A), false)
const idea = (u, o = {}) => ({ text: 'une loutre qui skie', name: 'Lou', uid: u, t: NOW, ...o })
const send = (u, o, last = NOW) => ({ 'suggestions/s1': idea(u, o), [`lastSuggestion/${u}`]: last })
const s1 = update(d1, send('A'), A); ok('A envoie une suggestion', s1, true)
ok('sans connexion', update(d1, send('A'), null), false)
ok('A au nom de B', update(d1, send('B'), A), false)
ok('sans la marque de temps', update(d1, { 'suggestions/s1': idea('A') }, A), false)
ok('fausse marque', update(d1, send('A', {}, 5), A), false)
ok('deux d’affilée', update(s1, { 'suggestions/s2': idea('A'), 'lastSuggestion/A': NOW }, A), false)
ok('une minute après', update({ ...d1, lastSuggestion: { A: NOW - 60000 } }, send('A'), A), true)
ok('trop court', update(d1, send('A', { text: 'non' }), A), false)
ok('trop long', update(d1, send('A', { text: 'x'.repeat(501) }), A), false)
ok('champ en trop', update(d1, send('A', { x: 1 }), A), false)
ok('date trafiquée', update(d1, send('A', { t: 5 }), A), false)
ok('A réécrit la sienne', update(s1, { 'suggestions/s1': idea('A', { text: 'autre chose' }), 'lastSuggestion/A': NOW }, A), false)
ok('A efface la sienne', update(s1, { 'suggestions/s1': null }, A), false)
ok('A lit les suggestions', can('read', s1, s1, ['suggestions'], A), false)
ok('l’admin les lit', can('read', s1, s1, ['suggestions'], M), true)
ok('l’admin en supprime une', update(s1, { 'suggestions/s1': null }, M), true)
ok('A efface sa marque de temps', update(s1, { 'lastSuggestion/A': null }, A), false)
