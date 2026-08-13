import React, { useMemo } from 'react';
import CompetitionCardItem from '../CompetitionCardItem';
import { useAuth } from '../../context/AuthContext';
import { useCompetitionsList } from '../../hooks/useCompetitionsList';
import { useFeaturedCompetitions } from '../../hooks/useFeaturedCompetitions';

function mergeFeaturedCompetitions(fromFeatured, list) {
  const featuredFromList = list.filter((c) => c?.isFeatured);
  const seen = new Set();
  const merged = [];

  for (const comp of fromFeatured) {
    if (!comp?._id || merged.length >= 2) break;
    merged.push(comp);
    seen.add(String(comp._id));
  }

  for (const comp of featuredFromList) {
    if (merged.length >= 2) break;
    if (!seen.has(String(comp._id))) {
      merged.push(comp);
      seen.add(String(comp._id));
    }
  }

  return merged.slice(0, 2);
}

export default function FeaturedCompetitions() {
  const { user, updateUser } = useAuth();
  const { data: fromFeatured = [], isLoading: featuredLoading } = useFeaturedCompetitions();
  const { data: list = [], isLoading: listLoading } = useCompetitionsList();

  const competitions = useMemo(
    () => mergeFeaturedCompetitions(fromFeatured, list),
    [fromFeatured, list],
  );

  const loading = (featuredLoading || listLoading) && !competitions.length;

  const handleCompetitionUpdate = (updatedComp, userPoints) => {
    if (userPoints != null) updateUser({ points: userPoints });
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        <div className="h-[5.5rem] sm:h-[6rem] rounded-[16px] bg-white border border-gray-100 shadow-sm animate-pulse" />
        <div className="h-[5.5rem] sm:h-[6rem] rounded-[16px] bg-white border border-gray-100 shadow-sm animate-pulse hidden md:block" />
      </div>
    );
  }

  if (!competitions.length) return null;

  const userPoints = user?.points ?? 0;

  return (
    <section className="home-competitions" aria-labelledby="home-competitions-heading">
      <h2 id="home-competitions-heading" className="sr-only">المسابقات</h2>
      <div className={`home-competitions__grid ${competitions.length > 1 ? 'home-competitions__grid--dual' : 'home-competitions__grid--single'}`}>
        {competitions.map((comp) => (
          <CompetitionCardItem
            key={comp._id}
            competition={comp}
            userPoints={userPoints}
            embedded
            onUpdate={handleCompetitionUpdate}
          />
        ))}
      </div>
    </section>
  );
}
