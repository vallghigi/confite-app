// src/index.js (CÓDIGO MÍNIMO PARA CRA)
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.js'; // Ya está renombrado a App.js

const root = createRoot(document.getElementById('root'));
root.render(<App />);
