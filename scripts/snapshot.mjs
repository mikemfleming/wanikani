import {readFile, writeFile, mkdir, rename} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {WaniKaniClient} from '../src/api.js';
import {dailySnapshots} from '../src/snapshot-days.js';
import {hybridForecast} from '../src/hybrid.js';
import {snapshot, record, forecast} from '../src/forecast.js';
const token = process.argv[2] || process.env.WANIKANI_API_TOKEN;
if (!token) throw new Error('Pass a read-only token with npm run snapshot -- <token> or set WANIKANI_API_TOKEN.');
const output = resolve(process.env.WANIKANI_PROGRESS_FILE || 'public/progress.json');
const memory = new Map();
const client = new WaniKaniClient(token, 'daily-script', {
  cache: {get: async () => undefined, set: async () => {}},
  storage: {getItem: key => memory.get(key), setItem: (key,value) => memory.set(key,value)},
  lock: async (_name, fn) => fn(),
});
let history=[];
try { history=JSON.parse(await readFile(output,'utf8')); }
catch(error) { if(error.code !== 'ENOENT') throw error; }
if(!Array.isArray(history)) throw new Error('Snapshot file must contain an array.');
const data = await client.forecast();
// Aggregate per-subject answer totals let the chart track cumulative review work.
data.statistics = (await client.resource('review_statistics', true)).value;
if(history.some(s => s.account !== data.user.id)) throw new Error('Snapshot file belongs to a different account. Choose another output file.');
const next=record(history,snapshot(data));
const daily = dailySnapshots(next).map(([, entry]) => entry);
next.at(-1).predictions = {
  baseline: forecast(daily).milestones[0]?.date ?? null,
  hybrid: hybridForecast(daily).milestones[0] ?? null,
};
await mkdir(dirname(output),{recursive:true});
await writeFile(output+'.tmp',JSON.stringify(next,null,2)+'\n',{mode:0o600});
await rename(output+'.tmp',output);
console.log(`Saved ${next.at(-1).date}: ${next.at(-1).passed} kanji reached Guru and ${next.at(-1).reviewsCompleted} review answers counted.`);
