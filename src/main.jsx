import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Home from './pages/Home.jsx';
import NotFound from './pages/NotFound.jsx';
import './styles.css';

// CE.6921 is code-split so the home page stays light
const Ce6921Layout = lazy(() => import('./features/ce6921/Ce6921Layout.jsx'));
const Ce6921Overview = lazy(() => import('./features/ce6921/Overview.jsx'));
const Ce6921Student = lazy(() => import('./features/ce6921/StudentDetail.jsx'));
const Ce6921Plan = lazy(() => import('./features/ce6921/PlanConfirmed.jsx'));
const Ce6921Forms = lazy(() => import('./features/ce6921/FormsView.jsx'));
// exam score summaries (nginx asks for the exams password on /exams and /data/exams/)
const ExamsHome = lazy(() => import('./features/exams/ExamsHome.jsx'));
const ExamView = lazy(() => import('./features/exams/ExamView.jsx'));

const Loading = () => <div style={{ padding: 40, textAlign: 'center', color: 'var(--muted)' }}>กำลังโหลด…</div>;

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/ce6921" element={<Ce6921Layout />}>
            <Route index element={<Ce6921Overview />} />
            <Route path="student/:no" element={<Ce6921Student />} />
            <Route path="plan" element={<Ce6921Plan />} />
            <Route path="forms" element={<Ce6921Forms />} />
            <Route path="forms/:no" element={<Ce6921Forms />} />
          </Route>
          <Route path="/exams" element={<ExamsHome />} />
          <Route path="/exams/:id" element={<ExamView />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </StrictMode>,
);
