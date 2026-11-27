// main.jsx ou main.tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// S'assurer que l'élément root existe avant de rendre l'application
const rootElement = document.getElementById('root');

if (!rootElement) {
  console.error('Element with id "root" not found in index.html');
  // Créer l'élément root s'il n'existe pas
  const newRoot = document.createElement('div');
  newRoot.id = 'root';
  document.body.appendChild(newRoot);
  const root = ReactDOM.createRoot(newRoot);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
} else {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}