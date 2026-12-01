import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {initAntiDevTools} from './utils/antiDevtools';
import App from './App.tsx';
import './index.css';

initAntiDevTools();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
