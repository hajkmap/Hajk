import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { ToastContainer } from "react-toastify";

import { queryConfig } from "./lib/react-query.ts";

import RootLayout from "./layouts/root/index.tsx";
import IndexPage from "./pages/index.tsx";

import ErrorPage from "./pages/error/index.tsx";
import SearchLayersPage from "./pages/layers/search-layers.tsx";
import EditingLayersPage from "./pages/layers/editing-layers.tsx";
import DisplayLayersPage from "./pages/layers/display-layers.tsx";
import LayerSettings from "./pages/layers/settings.tsx";
import MapsPage from "./pages/maps/index.tsx";
import MapSettings from "./pages/maps/settings.tsx";
import ToolsPage from "./pages/tools/index.tsx";
import ToolSettings from "./pages/tools/settings";

import useAppStateStore from "./store/use-app-state-store.ts";
import BackendUnavailable from "./components/backend-unavailable/index.tsx";
import SettingsPage from "./pages/settings/index.tsx";
import ServicesPage from "./pages/services/index.tsx";
import ServiceSettings from "./pages/services/settings.tsx";
import GroupsPage from "./pages/groups/index.tsx";
import GroupSettings from "./pages/groups/settings.tsx";
import UsersPage from "./pages/users/index.tsx";
import UserRolesPage from "./pages/user-roles/index.tsx";
import FormComponentsExamplePage from "./pages/examples/index.tsx";
import DatabasePage from "./pages/database/index.tsx";
import DeletedItemsPage from "./pages/deleted/index.tsx";
import FeedbackPage from "./pages/feedback/index.tsx";
import { SquareSpinnerComponent } from "./components/progress/square-progress.jsx";

const queryClient = new QueryClient({
  defaultOptions: queryConfig,
});

const router = createBrowserRouter(
  [
    {
      path: "/",
      element: <RootLayout />,
      errorElement: <ErrorPage />,
      children: [
        {
          index: true,
          element: <IndexPage />,
        },
        {
          path: "search-layers",
          element: <SearchLayersPage />,
        },
        {
          path: "search-layers/:layerId",
          element: <LayerSettings />,
        },
        {
          path: "editing-layers",
          element: <EditingLayersPage />,
        },
        {
          path: "editing-layers/:layerId",
          element: <LayerSettings />,
        },
        {
          path: "display-layers",
          element: <DisplayLayersPage />,
        },
        {
          path: "display-layers/:layerId",
          element: <LayerSettings />,
        },
        {
          path: "maps",
          element: <MapsPage />,
        },
        {
          path: "maps/:mapId",
          element: <MapSettings />,
        },
        {
          path: "tools",
          element: <ToolsPage />,
        },
        {
          path: "tools/:toolId",
          element: <ToolSettings />,
        },
        {
          path: "services",
          element: <ServicesPage />,
        },
        {
          path: "services/:serviceId",
          element: <ServiceSettings />,
        },
        {
          path: "groups",
          element: <GroupsPage />,
        },
        {
          path: "groups/:groupId",
          element: <GroupSettings />,
        },
        {
          path: "settings",
          element: <SettingsPage />,
        },

        {
          path: "users",
          element: <UsersPage />,
        },
        {
          path: "user-roles",
          element: <UserRolesPage />,
        },
        {
          path: "examples",
          element: <FormComponentsExamplePage />,
        },
        {
          path: "database",
          element: <DatabasePage />,
        },
        {
          path: "deleted",
          element: <DeletedItemsPage />,
        },
        {
          path: "feedback",
          element: <FeedbackPage />,
        },
      ],
    },
  ],
  {
    basename: import.meta.env.BASE_URL,
  },
);

export default function App() {
  const { loadConfig, loading, checkBackend, backendStatus } =
    useAppStateStore();

  useEffect(() => {
    void loadConfig().then(() => checkBackend());
  }, [loadConfig, checkBackend]);

  if (loading || backendStatus === "checking") {
    return <SquareSpinnerComponent />;
  }

  if (backendStatus === "offline") {
    return <BackendUnavailable />;
  }

  return (
    <QueryClientProvider client={queryClient}>
      {import.meta.env.DEV && <ReactQueryDevtools />}
      <RouterProvider router={router} />
      <ToastContainer />
    </QueryClientProvider>
  );
}
