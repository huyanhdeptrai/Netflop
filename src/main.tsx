import './polyfills';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/be-vietnam-pro/900.css';
import './index.css';
import './tv/tv.css';
import { initRemote } from './tv/remote';
import { FavoritesProvider } from './services/FavoritesContext';
import { HistoryProvider } from './services/HistoryContext';

initRemote();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HistoryProvider>
      <FavoritesProvider>
        <App />
      </FavoritesProvider>
    </HistoryProvider>
  </StrictMode>,
);
