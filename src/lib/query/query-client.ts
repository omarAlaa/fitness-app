import { AppState } from "react-native";
import { focusManager, onlineManager, QueryClient } from "@tanstack/react-query";
import * as Network from "expo-network";

onlineManager.setEventListener((setOnline) => {
  let receivedNetworkEvent = false;
  const updateOnlineState = (state: Network.NetworkState) => {
    receivedNetworkEvent = true;
    setOnline(state.isInternetReachable ?? state.isConnected ?? true);
  };
  const subscription = Network.addNetworkStateListener(updateOnlineState);
  void Network.getNetworkStateAsync()
    .then((state) => {
      if (!receivedNetworkEvent) updateOnlineState(state);
    })
    .catch(() => {
      if (!receivedNetworkEvent) setOnline(true);
    });

  return () => subscription.remove();
});

focusManager.setEventListener((setFocused) => {
  setFocused(AppState.currentState === "active");
  const subscription = AppState.addEventListener("change", (state) => {
    setFocused(state === "active");
  });
  return () => subscription.remove();
});

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 60_000,
    },
  },
});
