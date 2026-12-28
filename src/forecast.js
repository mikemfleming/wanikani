export const day = 86400000;
export const snapshotTime = s => Date.parse(s.capturedAt || s.date);
export const snapshotKey = s => s.capturedAt || s.date;
export function snapshotLabel(s) {
  if (!s.capturedAt) return `${s.date} (time unavailable)`;
  return new Date(s.capturedAt).toLocaleString('en-US', {timeZone:'America/Chicago', month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit', timeZoneName:'short'});
}
const emptySubjectCounts = () => ({radical: 0, kanji: 0, vocabulary: 0, kana_vocabulary: 0, unknown: 0});
const subjectBucket = (counts, type) => Object.hasOwn(counts, type) ? type : 'unknown';
const answerFields = ['meaning_correct', 'meaning_incorrect', 'reading_correct', 'reading_incorrect'];

export function snapshot(data, now = new Date()) {
  const visible = data.subjects.filter(s => s.object === 'kanji' && !s.data.hidden_at);
  const assignments = new Map();
  const lessonsCompletedByType = emptySubjectCounts();
  const reviewAnswersByType = emptySubjectCounts();
  let lessonsCompleted = 0;
  let reviewsCompleted = 0;
  for (const {data: assignment} of data.assignments) {
    if (assignment.hidden) continue;
    assignments.set(assignment.subject_id, assignment);
    if (assignment.started_at) {
      lessonsCompleted += 1;
      lessonsCompletedByType[subjectBucket(lessonsCompletedByType, assignment.subject_type)] += 1;
    }
  }
  // Review statistics provide cumulative answer counts per subject.
  for (const {data: statistic} of data.statistics || []) {
    const answers = answerFields.reduce((sum, key) => sum + (Number(statistic[key]) || 0), 0);
    reviewsCompleted += answers;
    reviewAnswersByType[subjectBucket(reviewAnswersByType, statistic.subject_type)] += answers;
  }
  // Store timing only, without assignment IDs or individual answer records.
  const guruQueue = [];
  const intervals = data.user.level <= 2 ? [2, 4, 8, 23] : [4, 8, 23, 47];
  const hoursAfter = stage => intervals.slice(stage).reduce((sum, h) => sum + h, 0);
  const oneReviewAway = [];
  for (const {id, data: subject} of visible) {
    const assignment = assignments.get(id);
    if (subject.level !== data.user.level || assignment?.passed_at) continue;
    const stage = assignment?.srs_stage || 0;
    let due = Date.parse(assignment?.available_at) || now.getTime();
    if (!stage && !assignment?.unlocked_at) {
      for (const component of subject.component_subject_ids || []) {
        const radical = assignments.get(component);
        if (radical?.passed_at) continue;
        const ready = Math.max(now.getTime(), Date.parse(radical?.available_at) || 0);
        due = Math.max(due, ready + hoursAfter(radical?.srs_stage || 0) * 3600000);
      }
    }
    guruQueue.push({due, hours: hoursAfter(stage), reviews: 4-stage, lesson: !stage});
    if (stage !== 4) continue;
    oneReviewAway.push({
      character: subject.characters,
      meaning: subject.meanings.find(meaning => meaning.primary)?.meaning,
      readings: (subject.readings || []).filter(reading => reading.primary).map(reading => reading.reading),
      availableAt: assignment.available_at,
    });
  }
  oneReviewAway.sort((a, b) => (Date.parse(a.availableAt) || Infinity) - (Date.parse(b.availableAt) || Infinity));
  return { date: now.toISOString().slice(0, 10), account: data.user.id, level: data.user.level,
    oneReviewAway, guruQueue,
    kanjiIncorrect: data.statistics?.reduce((sum, {data: s}) => s.subject_type === 'kanji'
      ? sum + (s.meaning_incorrect || 0) + (s.reading_incorrect || 0) : sum, 0),
    capturedAt: now.toISOString(),
    lessonsCompleted, reviewsCompleted, lessonsCompletedByType, reviewAnswersByType,
    passed: visible.filter(s => assignments.get(s.id)?.passed_at).length,
    levels: Array.from({length: 60}, (_, i) => {
      const kanji = visible.filter(s => s.data.level === i + 1);
      return { level: i + 1, total: kanji.length, passed: kanji.filter(s => assignments.get(s.id)?.passed_at).length };
    }) };
}
export function record(history, entry) {
  // Keep each timestamped check, including multiple checks on the same date.
  const now = snapshotTime(entry);
  let entries = history.filter(s => s.account === entry.account && snapshotTime(s) <= now && snapshotTime(s) >= now - 366 * day).sort((a,b) => snapshotTime(a)-snapshotTime(b));
  const previous = entries.filter(s => snapshotKey(s) !== snapshotKey(entry)).at(-1);
  if (previous && (previous.level > entry.level || previous.passed > entry.passed)) entries = [];
  return [...entries.filter(s => snapshotKey(s) !== snapshotKey(entry)), entry].slice(-1500);
}
export function forecast(history) {
  const latest = history.at(-1);
  if (!latest) return { rate: null, milestones: [] };
  const recent = history.filter(s => s.account === latest.account && snapshotTime(s) >= snapshotTime(latest) - 28 * day);
  const first = recent[0];
  const elapsed = (snapshotTime(latest) - snapshotTime(first)) / day;
  const rate = elapsed > 0 ? Math.max(0, latest.passed - first.passed) / elapsed : null;
  let remaining = 0;
  const milestones = latest.levels.filter(l => l.level >= latest.level && l.level < 60 && l.total > 0).map(l => {
    remaining += Math.max(0, Math.ceil(l.total * .9) - l.passed);
    return { level: l.level + 1, remaining, date: rate > 0 ? new Date(snapshotTime(latest) + Math.ceil(remaining / rate) * day).toISOString().slice(0,10) : null };
  });
  return { rate, elapsed, milestones };
}
