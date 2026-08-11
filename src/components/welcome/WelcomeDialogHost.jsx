import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import WelcomeDialog from './WelcomeDialog';
import {
  shouldAutoShowWelcome,
  markWelcomeShown,
  markWelcomeNeverAgain,
} from '../../utils/welcomeDialogStorage';

/**
 * Shows the WinGold welcome dialog once after the customer's first login on this device.
 */
export default function WelcomeDialogHost() {
  const { user, isAuth } = useAuth();
  const location = useLocation();
  const userId = user?._id || user?.id;
  const [open, setOpen] = useState(false);
  const isHomePage = location.pathname === '/';

  useEffect(() => {
    if (!isAuth || !userId || !isHomePage) {
      setOpen(false);
      return undefined;
    }
    if (!shouldAutoShowWelcome(userId)) return undefined;

    const timer = window.setTimeout(() => setOpen(true), 700);
    return () => window.clearTimeout(timer);
  }, [isAuth, userId, isHomePage]);

  const handleUnderstood = () => {
    markWelcomeShown(userId);
    setOpen(false);
  };

  const handleNeverAgain = () => {
    markWelcomeNeverAgain(userId);
    setOpen(false);
  };

  return (
    <WelcomeDialog
      open={open}
      variant="auto"
      onUnderstood={handleUnderstood}
      onNeverAgain={handleNeverAgain}
    />
  );
}
