// contexts/AuthContext.jsx
import React, { createContext, useState, useContext, useEffect, useRef } from 'react';
import apiClient from '../api/api';
import AuthService from '../api/AuthService';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [error, setError] = useState(null);
  const authInitStartedRef = useRef(false);

  // useEffect(() => {
  //   const initAuth = async () => {
  //     console.log('=== INIT AUTH START ===');

  //     try {
  //       // 1. Vérifier si on a un token interne valide
  //       const hasInternalToken = AuthService.isAuthenticated();
  //       console.log('Has valid internal token?', hasInternalToken);

  //       if (hasInternalToken) {
  //         const userMatricule = AuthService.getUserMatricule();
  //         const userEmail = AuthService.getUserEmail();
  //         console.log('User from internal token:', { matricule: userMatricule, email: userEmail });

  //         setUser({
  //           matricule: userMatricule,
  //           email: userEmail
  //         });
  //         setIsAuthenticated(true);
  //         setLoading(false);
  //         console.log('=== INIT AUTH SUCCESS (internal token) ===');
  //         return;
  //       }

  //       // 2. Sinon, tenter d'échanger le token externe
  //       const externalToken = localStorage.getItem('jwt_token');
  //       console.log('External token exists?', !!externalToken);

  //       if (!externalToken) {
  //         console.log('No external token found, redirecting to login');
  //         setLoading(false);
  //         // NE PAS REDIRIGER ICI - laisser le composant parent gérer
  //         return;
  //       }

  //       console.log('Attempting token exchange...');
  //       const exchanged = await AuthService.exchangeToken();
  //       console.log('Token exchange result:', exchanged);

  //       if (exchanged) {
  //         const userMatricule = AuthService.getUserMatricule();
  //         const userEmail = AuthService.getUserEmail();
  //         console.log('User from exchange:', { matricule: userMatricule, email: userEmail });

  //         setUser({
  //           matricule: userMatricule,
  //           email: userEmail
  //         });
  //         setIsAuthenticated(true);
  //       } else {
  //         console.log('Token exchange failed');
  //         // Nettoyer les tokens invalides
  //         localStorage.removeItem('jwt_token');
  //         localStorage.removeItem('internal_token');
  //       }

  //       setLoading(false);
  //       console.log('=== INIT AUTH COMPLETE ===');

  //     } catch (err) {
  //       console.error('Init auth error:', err);
  //       setError(err.message);
  //       setLoading(false);
  //     }
  //   };

  //   initAuth();
  // }, []);

  // contexts/AuthContext.jsx 18 MAI 2026
  // useEffect(() => {
  //   const initAuth = async () => {
  //     // Vérifier si on a déjà un token interne valide
  //     if (AuthService.isAuthenticated()) {
  //       const matricule = AuthService.getUserMatricule();
  //       const email = AuthService.getUserEmail();
  //       setUser({ matricule, email });
  //       setIsAuthenticated(true);
  //       setLoading(false);
  //       return;
  //     }

  //     // Chercher un code SSO dans l'URL
  //     const params = new URLSearchParams(window.location.search);
  //     const ssoCode = params.get('code');

  //     if (ssoCode) {
  //       // Nettoyer l'URL immédiatement (le code ne doit pas rester visible)
  //       window.history.replaceState({}, document.title, window.location.pathname);

  //       const success = await AuthService.exchangeSsoCode(ssoCode);
  //       if (success) {
  //         setUser({
  //           matricule: AuthService.getUserMatricule(),
  //           email: AuthService.getUserEmail()
  //         });
  //         setIsAuthenticated(true);
  //       }
  //     }

  //     setLoading(false);
  //   };

  //   initAuth();
  // }, []);

  useEffect(() => {
    if (authInitStartedRef.current) return;
    authInitStartedRef.current = true;

    const initAuth = async () => {

      // ✅ 1. Vérifier le code SSO EN PREMIER, avant tout
      const params = new URLSearchParams(window.location.search);
      const ssoCode = params.get('code');
 
      if (ssoCode) {
        // Nettoyer l'URL immédiatement
        window.history.replaceState({}, document.title, window.location.pathname);

        // Vider l'ancien token AVANT l'échange (compte différent possible)
        AuthService.clearStorage();

        const success = await AuthService.exchangeSsoCode(ssoCode);
        if (success) {
          setUser({
            matricule: AuthService.getUserMatricule(),
            email: AuthService.getUserEmail()
          });

          setIsAuthenticated(true);
        } else {
          // Échange échoué → retour login

          window.location.replace(import.meta.env.VITE_PROJET_1_LOGIN_URL);
        }

        setLoading(false);
        return;
      }

      // ✅ 2. Seulement si pas de code SSO, utiliser le token existant
      if (AuthService.isAuthenticated()) {
        setUser({
          matricule: AuthService.getUserMatricule(),
          email: AuthService.getUserEmail()
        });
        setIsAuthenticated(true);
        setLoading(false);
        return;
      }
      setLoading(false);
    };

    initAuth();
  }, []);

  const logout = async () => {
    await AuthService.logout();
    setUser(null);
    setIsAuthenticated(false);
  };

  const value = {
    user,
    loading,
    isAuthenticated,
    error,
    logout,
    api: apiClient
  };

  return React.createElement(AuthContext.Provider, { value }, children);
};