import React, { useEffect, useState } from 'react';
import { useNetworkStatus } from '../../hooks/useOfflineSupport';
import {
  markOfflineInfoNeverAgain,
  markOfflineInfoUnderstood,
  shouldShowOfflineInfo,
} from '../../offline/offlineInfoStorage';
import OfflineInfoDialog from './OfflineInfoDialog';

/**
 * Shows the offline explanation dialog only the first time Offline mode is detected.
 */
export default function OfflineInfoHost() {
  const online = useNetworkStatus();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (online) return undefined;
    if (!shouldShowOfflineInfo()) return undefined;

    const timer = window.setTimeout(() => setOpen(true), 350);
    return () => window.clearTimeout(timer);
  }, [online]);

  const handleUnderstood = () => {
    markOfflineInfoUnderstood();
    setOpen(false);
  };

  const handleNeverAgain = () => {
    markOfflineInfoNeverAgain();
    setOpen(false);
  };

  return (
    <OfflineInfoDialog
      open={open}
      onUnderstood={handleUnderstood}
      onNeverAgain={handleNeverAgain}
    />
  );
}
