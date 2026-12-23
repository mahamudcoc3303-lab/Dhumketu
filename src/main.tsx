import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { SimulationsTab } from './components/SimulationsTab.tsx';
import { HomeSimBridge } from './components/HomeSimBridge.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

function mountTabs() {
  const examsTarget = document.getElementById('exams-root');
  if (examsTarget) {
    createRoot(examsTarget).render(<App />);
  }

  const simsTarget = document.getElementById('simulations-root');
  if (simsTarget) {
    createRoot(simsTarget).render(
      <ErrorBoundary>
        <SimulationsTab />
      </ErrorBoundary>
    );
  }

  const homeSimTarget = document.getElementById('home-sim-root');
  if (homeSimTarget) {
    createRoot(homeSimTarget).render(
      <ErrorBoundary>
        <HomeSimBridge />
      </ErrorBoundary>
    );
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountTabs);
} else {
  mountTabs();
}
