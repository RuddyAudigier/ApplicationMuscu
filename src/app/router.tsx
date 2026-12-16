import { createBrowserRouter, createMemoryRouter, type RouteObject } from 'react-router';
import { CoachNotesBatchScreen, ExerciseDetailScreen, ExercisesScreen } from '@/features/exercises';
import { HomeScreen } from '@/features/home';
import { ProgramScreen, SessionViewScreen } from '@/features/program';
import { AddRecordScreen, RecordsScreen } from '@/features/records';
import { ReportScreen } from '@/features/report';
import { ReviewScreen } from '@/features/review';
import { SettingsScreen } from '@/features/settings';
import { SleepReviewScreen, SleepScreen } from '@/features/sleep';
import { WorkoutScreen } from '@/features/workout';
import { Layout } from './Layout';

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: '/', element: <HomeScreen /> },
      { path: '/program', element: <ProgramScreen /> },
      { path: '/program/:sessionId', element: <SessionViewScreen /> },
      { path: '/workout', element: <WorkoutScreen /> },
      { path: '/report', element: <ReportScreen /> },
      { path: '/bilan', element: <ReviewScreen /> },
      { path: '/sommeil', element: <SleepScreen /> },
      { path: '/sommeil/bilan', element: <SleepReviewScreen /> },
      { path: '/records/add', element: <AddRecordScreen /> },
      { path: '/records/:exerciseId?', element: <RecordsScreen /> },
      { path: '/exercises', element: <ExercisesScreen /> },
      { path: '/exercises/coach', element: <CoachNotesBatchScreen /> },
      { path: '/exercises/:id', element: <ExerciseDetailScreen /> },
      { path: '/settings', element: <SettingsScreen /> },
    ],
  },
];

/** Routeur de l'application (historique du navigateur). */
export const createAppRouter = () => createBrowserRouter(routes);
/** Routeur en mémoire pour les tests, ouvert sur `initialEntries`. */
export const createTestRouter = (initialEntries: string[]) =>
  createMemoryRouter(routes, { initialEntries });
