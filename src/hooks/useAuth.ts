// hooks/useAuth.ts
import { useState, useEffect } from 'react';
import axios from 'axios';
import apiClient from '../api/api';

interface UserInfo {
  id: number;
  matricule: string;
  email: string;
  nom: string;
  prenom: string;
  role: string;
}

export const useAuth = () => {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState<string | null>(localStorage.getItem('jwt_token'));

  useEffect(() => {
    if (token) {
      // Configurer axios par défaut
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      fetchUserInfo();
    } else {
      setLoading(false);
    }
  }, [token]);

  const fetchUserInfo = async () => {
    try {
      // Appeler votre backend pour récupérer les infos utilisateur
      const response = await apiClient.get('/user/info');
      setUser(response.data);
    } catch (error:any) {
      console.error('Erreur lors de la récupération des infos utilisateur'
        // , error
      );
      if (error.response?.status === 401) {

        logout();
      }
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('jwt_token');
    delete axios.defaults.headers.common['Authorization'];
    setToken(null);
    setUser(null);
  };

  return { user, loading, token, logout };
};