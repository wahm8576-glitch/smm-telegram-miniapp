'use strict';

const DEFAULT_POINTS_PER_STAR = 10;
const MIN_CUSTOM_POINTS = 10;
const MAX_CUSTOM_POINTS = 10_000_000;
const MAX_STARS = 100_000;
const DEFAULT_TOPUP_PACKAGES = [
  { id: 'starter-100', title: 'باقة البداية', stars: 10, points: 100, enabled: true },
  { id: 'value-140', title: 'باقة القيمة', stars: 12, points: 140, enabled: true },
  { id: 'value-300', title: 'باقة التوفير', stars: 25, points: 300, enabled: true },
  { id: 'value-700', title: 'باقة النمو', stars: 50, points: 700, enabled: true },
  { id: 'value-1500', title: 'باقة المحترفين', stars: 100, points: 1500, enabled: true },
];

function normalizeTopupConfig(value) {
  const pointsPerStar = Number(value && value.customPointsPerStar);
  return {
    customPointsPerStar: Number.isInteger(pointsPerStar) && pointsPerStar >= 1 && pointsPerStar <= 100_000
      ? pointsPerStar : DEFAULT_POINTS_PER_STAR,
  };
}

function calculateCustomTopup(points, config) {
  const amount = Number(points);
  const { customPointsPerStar } = normalizeTopupConfig(config);
  if (!Number.isInteger(amount) || amount < MIN_CUSTOM_POINTS || amount > MAX_CUSTOM_POINTS) {
    throw new Error(`أدخل عدد نقاط صحيحًا بين ${MIN_CUSTOM_POINTS} و${MAX_CUSTOM_POINTS.toLocaleString('en-US')}.`);
  }
  const stars = Math.ceil(amount / customPointsPerStar);
  if (!Number.isSafeInteger(stars) || stars < 1 || stars > MAX_STARS) {
    throw new Error('هذا المبلغ يتجاوز حد الدفع عبر Telegram Stars. اختر عدد نقاط أقل.');
  }
  return { points: amount, stars, pointsPerStar: customPointsPerStar };
}

module.exports = {
  DEFAULT_POINTS_PER_STAR,
  MIN_CUSTOM_POINTS,
  MAX_CUSTOM_POINTS,
  MAX_STARS,
  DEFAULT_TOPUP_PACKAGES,
  normalizeTopupConfig,
  calculateCustomTopup,
};
