import { createRoot } from 'react-dom/client';
import App from './App.js';
import './styles.css';

const rootElement = document.getElementById('root');

createRoot(rootElement as HTMLElement).render(<App />);
