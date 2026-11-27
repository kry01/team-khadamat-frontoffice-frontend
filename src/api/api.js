// api/api.ts
import axios from "axios";

// Récupération des variables d'environnement
const ENV_API_URL = import.meta.env.VITE_API_URL;

const PROJET_1_LOGIN_URL = import.meta.env.VITE_PROJET_1_LOGIN_URL ;

const constructApiUrl = () => {
  if (ENV_API_URL) {
    return ENV_API_URL;
  }

  return ENV_API_URL ;
};

const API_BASE_URL = constructApiUrl();

// Fonction pour récupérer le token INTERNE
const getInternalToken = () => {
  return localStorage.getItem('internal_token');
};

// Fonction centralisée pour gérer la non-authentification
const handleUnauthorized = () => {
  localStorage.removeItem('internal_token');
  localStorage.removeItem('jwt_token');
  localStorage.removeItem('user_matricule');
  localStorage.removeItem('user_email');
  localStorage.removeItem('token_expires_in');
  localStorage.removeItem('token_expires_at');
  window.location.replace(PROJET_1_LOGIN_URL);
};

// Création de l'instance axios
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 30000,
  withCredentials: true,
});

// Intercepteur pour ajouter le token INTERNE à chaque requête
apiClient.interceptors.request.use(
  (config) => {
    // Ne pas ajouter le token pour l'endpoint d'échange et de logout
    if (!config.url?.includes('/auth/exchange') && !config.url?.includes('/auth/logout')) {
      const token = getInternalToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => {
    // console.error('[API] Request error:', error);
    console.error('[API] Request error:');
    return Promise.reject(error);
  }
);

// Intercepteur pour gérer les réponses
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      console.error(`[API] Error ${error.response.status}:`
        // , error.response.data
      );
      
      if (error.response.status === 401) {
        handleUnauthorized();
      }
    } else if (error.request) {
      console.error('[API] No response received:', error.request);
    } else {
      console.error('[API] Error:', error.message);
    }
    return Promise.reject(error);
  }
);

export default apiClient;