import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { StorageRoot } from './state/StorageRoot';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StorageRoot>
      <App />
    </StorageRoot>
  </StrictMode>,
);
