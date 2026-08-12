/** Returns true when today is the same calendar day as the competition draw (endDate). */
export function isCompetitionDrawDay(endDate, now = new Date()) {
  if (!endDate) return false;
  const draw = new Date(endDate);
  if (Number.isNaN(draw.getTime())) return false;

  return (
    draw.getFullYear() === now.getFullYear()
    && draw.getMonth() === now.getMonth()
    && draw.getDate() === now.getDate()
  );
}

/** Draw-day card applies only while the competition is still active (before end time). */
export function shouldShowDrawDayCard(competition) {
  if (!competition || competition.hasEnded) return false;
  const endDate = competition.endDate;
  if (!endDate) return false;

  const draw = new Date(endDate);
  if (Number.isNaN(draw.getTime())) return false;
  if (draw.getTime() <= Date.now()) return false;

  return isCompetitionDrawDay(endDate);
}
