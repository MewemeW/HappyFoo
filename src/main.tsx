import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './ui/ui.css';
import { bootDesktop } from './desktop/native';

// in the desktop app the data file is read first, so the store finds it in place
bootDesktop().finally(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
);
