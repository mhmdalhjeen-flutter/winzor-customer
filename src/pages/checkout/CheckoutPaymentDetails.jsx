import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getCheckoutPaths } from '../../utils/checkoutHelpers';

/** Legacy route — redirects to unified checkout page. */
export default function CheckoutPaymentDetails() {
  const { storeId } = useParams();
  const navigate = useNavigate();
  const paths = getCheckoutPaths(storeId, storeId === 'all');

  useEffect(() => {
    navigate(paths.review, { replace: true });
  }, [navigate, paths.review]);

  return null;
}
