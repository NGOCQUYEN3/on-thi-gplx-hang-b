import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Load real merged dataset
const dataPath = path.resolve('src/data/questions.json');
const questions = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

// Import compiled logic via simple inline mirror of examEngine.ts?
// Better: dynamically compile src/utils/examEngine.ts with Vite/esbuild or run via tsx/node strip-types.
// Node v26 supports native TypeScript type-stripping! Let's import directly if possible,
// or bundle briefly with esbuild (installed with Vite).
import { buildSync } from 'esbuild';

const outFile = path.resolve('node_modules/.tmp/test_bundle_engine.mjs');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
buildSync({
  entryPoints: [path.resolve('src/utils/examEngine.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: outFile,
});

const { generateOfficialExam, gradeExam } = await import(`file:///${outFile.replace(/\\/g, '/')}`);

const qMap = new Map(questions.map((q) => [q.id, q]));

console.log(`Loaded ${questions.length} questions for exam engine verification.`);

// Test 1: 30 consecutive generated exams with strict 5-exam non-repetition
const recentLists = [];
const exams = [];

for (let i = 1; i <= 30; i++) {
  const gen = generateOfficialExam(questions, recentLists, i, 5);
  assert.equal(gen.questionIds.length, 30, `Exam ${i} must have 30 questions`);
  assert.equal(new Set(gen.questionIds).size, 30, `Exam ${i} must have 30 unique questions`);
  assert.equal(gen.overlapWithLast5, 0, `Exam ${i} must have 0 overlap with last 5 exams (got ${gen.overlapWithLast5})`);
  assert.equal(gen.fallbackUsedCount, 0, `Exam ${i} should not need cooldown fallback`);

  // Verify exact official Bộ Công An quotas
  const qs = gen.questionIds.map((id) => qMap.get(id));
  const critCount = qs.filter((q) => q.isCritical).length;
  const khaiNiemCount = qs.filter((q) => q.topicId === 'khai-niem' && !q.isCritical).length;
  const quyTacCount = qs.filter((q) => q.topicId === 'quy-tac' && !q.isCritical).length;
  const vanHoaCount = qs.filter((q) => q.topicId === 'van-hoa' && !q.isCritical).length;
  const kyThuatCount = qs.filter((q) => q.topicId === 'ky-thuat' && !q.isCritical).length;
  const cauTaoCount = qs.filter((q) => q.topicId === 'cau-tao' && !q.isCritical).length;
  const bienBaoCount = qs.filter((q) => q.topicId === 'bien-bao').length;
  const saHinhCount = qs.filter((q) => q.topicId === 'sa-hinh').length;

  assert.equal(critCount, 1, `Exam ${i}: expected 1 critical, got ${critCount}`);
  assert.equal(khaiNiemCount, 1, `Exam ${i}: expected 1 khai-niem, got ${khaiNiemCount}`);
  assert.equal(quyTacCount, 7, `Exam ${i}: expected 7 quy-tac, got ${quyTacCount}`);
  assert.equal(vanHoaCount, 1, `Exam ${i}: expected 1 van-hoa, got ${vanHoaCount}`);
  assert.equal(kyThuatCount, 1, `Exam ${i}: expected 1 ky-thuat, got ${kyThuatCount}`);
  assert.equal(cauTaoCount, 1, `Exam ${i}: expected 1 cau-tao, got ${cauTaoCount}`);
  assert.equal(bienBaoCount, 9, `Exam ${i}: expected 9 bien-bao, got ${bienBaoCount}`);
  assert.equal(saHinhCount, 9, `Exam ${i}: expected 9 sa-hinh, got ${saHinhCount}`);

  // Verify Q1 is Khái niệm, critical hidden inside Q2–Q9, Q10 Văn hóa, Q11 Kỹ thuật, Q12 Cấu tạo, Q13–21 Biển báo, Q22–30 Sa hình
  assert.equal(qs[0].topicId, 'khai-niem');
  const critIdx = qs.findIndex((q) => q.isCritical);
  assert.ok(critIdx >= 1 && critIdx <= 8, `Exam ${i}: critical question must be in Q2..Q9, got index ${critIdx}`);
  assert.equal(qs[9].topicId, 'van-hoa');
  assert.equal(qs[10].topicId, 'ky-thuat');
  assert.equal(qs[11].topicId, 'cau-tao');
  for (let s = 12; s <= 20; s++) assert.equal(qs[s].topicId, 'bien-bao');
  for (let s = 21; s <= 29; s++) assert.equal(qs[s].topicId, 'sa-hinh');

  exams.push(gen.questionIds);
  recentLists.unshift(gen.questionIds);
}

// Pairwise cooldown verification across ALL 30 exams: |i - j| <= 5 => overlap === 0
let maxNearOverlap = 0;
let eligibleRepeatSeen = false;
for (let i = 0; i < exams.length; i++) {
  const si = new Set(exams[i]);
  for (let j = i + 1; j < exams.length; j++) {
    const overlap = exams[j].filter((id) => si.has(id)).length;
    if (j - i <= 5) {
      maxNearOverlap = Math.max(maxNearOverlap, overlap);
      assert.equal(overlap, 0, `Pair (${i + 1}, ${j + 1}) within 5-exam window overlapped by ${overlap}`);
    } else if (overlap > 0) {
      eligibleRepeatSeen = true;
    }
  }
}
console.log(`PASS Test 1: 30 consecutive exams generated; max overlap within 5-exam window = ${maxNearOverlap}; repeats allowed after 5 exams = ${eligibleRepeatSeen}`);

// Test 2: Grading rules (27/30 PASS, 26/30 FAIL, 29/30 with 1 wrong critical FAIL, 29/30 unanswered critical FAIL)
const sampleIds = exams[0];
const allCorrectAnswers = {};
const wrongOneNormal = {};
const wrongFourNormal = {};
const wrongCritical = {};
const unansweredCritical = {};

const firstCrit = sampleIds.find((id) => qMap.get(id).isCritical);
const normals = sampleIds.filter((id) => !qMap.get(id).isCritical);

for (const id of sampleIds) {
  const q = qMap.get(id);
  const right = q.correctOptionId;
  const wrong = q.options.find((o) => o.id !== right).id;
  allCorrectAnswers[id] = right;
  wrongOneNormal[id] = id === normals[0] ? wrong : right;
  wrongFourNormal[id] = normals.slice(0, 4).includes(id) ? wrong : right;
  wrongCritical[id] = id === firstCrit ? wrong : right;
  if (id !== firstCrit) unansweredCritical[id] = right;
}

const g27 = gradeExam(
  qMap,
  sampleIds,
  Object.fromEntries(sampleIds.map((id) => [id, normals.slice(0, 3).includes(id) ? qMap.get(id).options.find((o) => o.id !== qMap.get(id).correctOptionId).id : qMap.get(id).correctOptionId])),
  { id: 't1', examNumber: 1, durationSeconds: 600 },
);
assert.equal(g27.correctCount, 27);
assert.equal(g27.passed, true, '27/30 with 0 critical errors must PASS');

const g26 = gradeExam(qMap, sampleIds, wrongFourNormal, { id: 't2', examNumber: 2, durationSeconds: 600 });
assert.equal(g26.correctCount, 26);
assert.equal(g26.passed, false, '26/30 must FAIL');

const gCritWrong = gradeExam(qMap, sampleIds, wrongCritical, { id: 't3', examNumber: 3, durationSeconds: 600 });
assert.equal(gCritWrong.correctCount, 29);
assert.equal(gCritWrong.passed, false, '29/30 with wrong critical must FAIL');
assert.equal(gCritWrong.criticalFailedIds.length, 1);
assert.ok(gCritWrong.failReason.includes('ĐIỂM LIỆT'));

const gCritBlank = gradeExam(qMap, sampleIds, unansweredCritical, { id: 't4', examNumber: 4, durationSeconds: 600 });
assert.equal(gCritBlank.correctCount, 29);
assert.equal(gCritBlank.passed, false, '29/30 with unanswered critical must FAIL');
assert.equal(gCritBlank.criticalFailedIds.length, 1);
assert.deepEqual(gCritBlank.flaggedQuestionIds, [], 'default flaggedQuestionIds must be empty array');

const gFlagged = gradeExam(qMap, sampleIds, allCorrectAnswers, {
  id: 't5',
  examNumber: 5,
  durationSeconds: 600,
  flaggedQuestionIds: [sampleIds[0], sampleIds[2], 999999],
});
assert.deepEqual(
  gFlagged.flaggedQuestionIds,
  [sampleIds[0], sampleIds[2]],
  'flaggedQuestionIds must persist valid IDs and filter out invalid IDs',
);

console.log('PASS Test 2: All official Bộ Công An grading thresholds and flaggedQuestionIds persistence verified.');
