import { resolveImageUrl } from './mediaUrl';

/**
 * Inline background for CompetitionCardItem when admin configures card styling.
 * Returns null when no custom settings apply (preserve existing CSS defaults).
 */
export function getCompetitionCardBackgroundStyle(competition, { embedded = false } = {}) {
  if (!competition) return null;

  const color =
    typeof competition.cardBackgroundColor === 'string'
      ? competition.cardBackgroundColor.trim()
      : '';
  const useImage = Boolean(competition.useImageAsCardBackground);
  const imageUrl = resolveImageUrl(competition.image, { width: 800 });

  if (useImage && imageUrl) {
    const overlay = embedded
      ? 'linear-gradient(rgba(252, 248, 238, 0.78), rgba(252, 248, 238, 0.78))'
      : 'linear-gradient(rgba(30, 22, 56, 0.55), rgba(30, 22, 56, 0.55))';
    const safeUrl = imageUrl.replace(/"/g, '\\"');
    return {
      backgroundImage: `${overlay}, url("${safeUrl}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
    };
  }

  if (color) {
    return { background: color };
  }

  return null;
}
