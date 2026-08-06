import React from 'react';
import ProximityModeSeg from './ProximityModeSeg';
import ExpandableSearchField from './ExpandableSearchField';

/**
 * Full-width proximity segmented control + inline search icon.
 */
export default function BrowseControlsRow({
  mode,
  hasRegion,
  allLabel,
  nearbyLabel,
  editLabel,
  ariaLabel,
  onSelectAll,
  onSelectNearby,
  onEditRegion,
  searchValue,
  onSearchChange,
  onSearchClear,
  searchPlaceholder,
  searchAriaLabel,
  searchResultsLabel,
}) {
  return (
    <div className="browse-controls-block">
      <ProximityModeSeg
        mode={mode}
        hasRegion={hasRegion}
        allLabel={allLabel}
        nearbyLabel={nearbyLabel}
        editLabel={editLabel}
        ariaLabel={ariaLabel}
        onSelectAll={onSelectAll}
        onSelectNearby={onSelectNearby}
        onEditRegion={onEditRegion}
      />
      <ExpandableSearchField
        layout="inline"
        value={searchValue}
        onChange={onSearchChange}
        onClear={onSearchClear}
        placeholder={searchPlaceholder}
        ariaLabel={searchAriaLabel}
        resultsLabel={searchResultsLabel}
      />
    </div>
  );
}
