import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Layout from './components/layout/Layout';
import HomePage from './pages/HomePage';
import MapPage from './pages/MapPage';
import InsightsPage from './pages/InsightsPage';
import AlertsPage from './pages/AlertsPage';
import ProfilePage from './pages/ProfilePage';
import PolicyDashboard from './pages/PolicyDashboard';
import ResearchDashboard from './pages/ResearchDashboard';
import ContributePage from './pages/ContributePage';
import StationDetailPage from './pages/StationDetailPage';
import CropPlannerPage from './pages/CropPlannerPage';
import WaterBudgetPage from './pages/WaterBudgetPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 1,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="map" element={<MapPage />} />
            <Route path="insights" element={<InsightsPage />} />
            <Route path="alerts" element={<AlertsPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="station/:code" element={<StationDetailPage />} />
            <Route path="contribute" element={<ContributePage />} />
            <Route path="crop-planner" element={<CropPlannerPage />} />
            <Route path="water-budget" element={<WaterBudgetPage />} />
          </Route>
          {/* Expert Dashboards - Full page layout */}
          <Route path="/policy" element={<PolicyDashboard />} />
          <Route path="/research" element={<ResearchDashboard />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;

