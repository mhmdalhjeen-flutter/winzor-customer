export const COMPETITION_COUNTDOWN_LABEL = 'المتبقي من الوقت';

/** Presentation-only clock string — does not affect ended/eligibility logic. */
export function formatCompetitionCountdownClock(endDate) {
  const diff = new Date(endDate) - Date.now();
  if (diff <= 0) return '00:00:00';
  const totalSeconds = Math.floor(diff / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value) => String(value).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export default function CompetitionCountdownLabel({
  time,
  className = '',
  labelClassName = '',
  timeClassName = '',
  inline = false,
}) {
  if (inline) {
    return (
      <span className={`inline-flex flex-col items-start leading-tight ${className}`}>
        <span className={labelClassName}>{COMPETITION_COUNTDOWN_LABEL}</span>
        <span className={timeClassName}>{time}</span>
      </span>
    );
  }

  return (
    <div className={`flex flex-col items-center text-center ${className}`}>
      <span className={labelClassName}>{COMPETITION_COUNTDOWN_LABEL}</span>
      <span className={timeClassName}>{time}</span>
    </div>
  );
}
