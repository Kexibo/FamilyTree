import type { PropsWithChildren } from 'react';
import { Navigate } from 'react-router-dom';

import { authStorage } from '../shared/utils/authStorage';

export const ProtectedRoute = ({ children }: PropsWithChildren) => {
  const tokens = authStorage.getTokens();

  if (!tokens?.access_token) {
    return <Navigate to="/login" replace />;
  }

  return children;
};
