import { createBrowserRouter, createMemoryRouter, useRouteError, type RouteObject } from 'react-router';
import {
  ForgotPasswordScreen,
  LoginScreen,
  PublicOnly,
  RequireAuth,
  ResetPasswordScreen,
  SignupScreen,
} from '@/features/auth';
import { AthleteHome, AthleteSpace, CoachDashboard, InvitationScreen } from '@/features/coach';
import { CheckinScreen } from '@/features/checkin';
import { DocsScreen, PrivacyScreen } from '@/features/docs';
import { CoachNotesBatchScreen, ExerciseDetailScreen, ExercisesScreen } from '@/features/exercises';
import { HomeScreen } from '@/features/home';
import { LogbookScreen } from '@/features/logbook';
import { NutritionScreen } from '@/features/nutrition';
import { ProgramScreen, SessionViewScreen } from '@/features/program';
import { AddRecordScreen, RecordsScreen } from '@/features/records';
import { ReportScreen } from '@/features/report';
import { ReviewScreen } from '@/features/review';
import { SettingsScreen } from '@/features/settings';
import { SleepReviewScreen, SleepScreen } from '@/features/sleep';
import { WorkoutScreen } from '@/features/workout';
import { ErrorScreen } from './ErrorScreen';
import { Layout } from './Layout';

function RouteError() {
  return <ErrorScreen error={useRouteError()} />;
}

export const routes: RouteObject[] = [
  {
    // Erreur de rendu d'un écran : écran de secours en français, jamais celui de React Router.
    errorElement: <RouteError />,
    children: [
      // Pages publiques : compte et documentation.
      { path: '/connexion', element: <PublicOnly><LoginScreen /></PublicOnly> },
      { path: '/inscription', element: <PublicOnly><SignupScreen /></PublicOnly> },
      { path: '/mot-de-passe-oublie', element: <ForgotPasswordScreen /> },
      { path: '/nouveau-mot-de-passe', element: <RequireAuth><ResetPasswordScreen /></RequireAuth> },
      { path: '/docs', element: <DocsScreen /> },
      { path: '/confidentialite', element: <PrivacyScreen /> },
      {
        element: (
          <RequireAuth>
            <Layout />
          </RequireAuth>
        ),
        children: [
          { path: '/', element: <HomeScreen /> },
          { path: '/program', element: <ProgramScreen /> },
          { path: '/program/:sessionId', element: <SessionViewScreen /> },
          { path: '/workout', element: <WorkoutScreen /> },
          { path: '/report', element: <ReportScreen /> },
          { path: '/journal', element: <LogbookScreen /> },
          { path: '/bilan', element: <ReviewScreen /> },
          { path: '/bilan-semaine', element: <CheckinScreen /> },
          { path: '/nutrition', element: <NutritionScreen /> },
          { path: '/sommeil', element: <SleepScreen /> },
          { path: '/sommeil/bilan', element: <SleepReviewScreen /> },
          { path: '/records/add', element: <AddRecordScreen /> },
          { path: '/records/:exerciseId?', element: <RecordsScreen /> },
          { path: '/exercises', element: <ExercisesScreen /> },
          { path: '/exercises/coach', element: <CoachNotesBatchScreen /> },
          { path: '/exercises/:id', element: <ExerciseDetailScreen /> },
          { path: '/settings', element: <SettingsScreen /> },
          { path: '/coach', element: <CoachDashboard /> },
          { path: '/coach/invitation/:linkId', element: <InvitationScreen /> },
          {
            // Espace d'un athlète vu par son coach : écrans existants en lecture seule, programme modifiable.
            path: '/coach/athletes/:athleteId',
            element: <AthleteSpace />,
            children: [
              { index: true, element: <AthleteHome /> },
              { path: 'report', element: <ReportScreen /> },
              { path: 'journal', element: <LogbookScreen /> },
              { path: 'bilan', element: <ReviewScreen /> },
              { path: 'bilan-semaine', element: <CheckinScreen /> },
              { path: 'nutrition', element: <NutritionScreen /> },
              { path: 'sommeil', element: <SleepScreen /> },
              { path: 'sommeil/bilan', element: <SleepReviewScreen /> },
              { path: 'records/:exerciseId?', element: <RecordsScreen /> },
              { path: 'program', element: <ProgramScreen /> },
              { path: 'program/:sessionId', element: <SessionViewScreen /> },
            ],
          },
        ],
      },
    ],
  },
];

/** Routeur de l'application (historique du navigateur). */
export const createAppRouter = () => createBrowserRouter(routes);
/** Routeur en mémoire pour les tests, ouvert sur `initialEntries`. */
export const createTestRouter = (initialEntries: string[]) =>
  createMemoryRouter(routes, { initialEntries });
