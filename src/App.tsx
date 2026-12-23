import { ExamsTab } from './components/ExamsTab';
import { ErrorBoundary } from './components/ErrorBoundary';

export default function App() {
  return (
    <ErrorBoundary>
      <ExamsTab />
    </ErrorBoundary>
  );
}
