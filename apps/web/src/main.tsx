import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { Toaster } from "./components/ui";
import { ApiError } from "./lib/api";
import { GateProvider } from "./lib/gate";
import { SessionProvider } from "./lib/session";
import { startUpdates } from "./lib/updates";
import { startInstall } from "./lib/install";
import { UpdateBar } from "./components/UpdateBar";
import "./styles/app.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      // A 4xx will not fix itself; a dropped connection might.
      retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500),
      refetchOnWindowFocus: true,
    },
  },
});

startUpdates();
startInstall();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <GateProvider>
          <App />
        </GateProvider>
        <Toaster />
        <UpdateBar />
      </SessionProvider>
    </QueryClientProvider>
  </StrictMode>,
);
