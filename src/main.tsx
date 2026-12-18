import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initI18n } from './i18n';
import { initNativeShell } from './lib/native';

void initNativeShell();

void initI18n().then(() => {
  createRoot(document.getElementById('root')!).render(<App />);
});
