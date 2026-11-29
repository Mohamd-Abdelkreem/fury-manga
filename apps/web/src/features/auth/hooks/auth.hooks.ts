import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import type {
  AuthUserData,
  ChangePasswordBody,
  EmailRequestBody,
  LoginBody,
  RegisterBody,
  ResetPasswordBody,
} from "@fury/contracts";
import { useEffect } from "react";
import { authUserDataSchema } from "@fury/contracts";

import { usersApi } from "@/features/users/api/users.api";
import {
  clearAccessToken,
  getAccessToken,
  getApiError,
  type ApiError,
} from "@/services/api/api-client";

import { authApi } from "../api/auth.api";
import { replaceWithLogin } from "../utils/session-navigation";
import {
  getAuthGeneration,
  rotateAuthGeneration,
  subscribeToAuthGeneration,
} from "./auth.session-generation";

export const AUTH_SESSION_QUERY_KEY = ["auth", "session"] as const;
const observedGenerations = new WeakMap<QueryClient, string>();

export const authSessionIsCurrent = (client: QueryClient): boolean => {
  const generation = getAuthGeneration();
  return (
    !generation.external || observedGenerations.get(client) === generation.id
  );
};

const isExpectedAnonymousAuthError = (error: ApiError): boolean =>
  (error.statusCode === 400 && error.code === "BAD_REQUEST") ||
  (error.statusCode === 401 && error.code === "UNAUTHORIZED");

export const loadSession = async (
  onAnonymous: (hadAccessToken: boolean) => void = (hadAccessToken) => {
    if (hadAccessToken) rotateAuthGeneration();
  },
  reuseRefreshAccount = false,
): Promise<AuthUserData | null> => {
  const revision = getAuthGeneration().revision;
  const finishAnonymous = (hadAccessToken: boolean) => {
    if (getAuthGeneration().revision === revision) {
      clearAccessToken();
      onAnonymous(hadAccessToken);
    }
  };
  if (getAccessToken().kind === "missing") {
    try {
      const response = await authApi.refresh();
      if (getAuthGeneration().revision !== revision) {
        const token = getAccessToken();
        if (
          token.kind === "value" &&
          token.value === response.data.tokens.accessToken
        ) {
          clearAccessToken();
        }
        return null;
      }
      // Refresh locks and rechecks the account before issuing this projection.
      if (reuseRefreshAccount)
        return authUserDataSchema.parse({ user: response.data.user });
    } catch (error: unknown) {
      const apiError = getApiError(error);

      if (isExpectedAnonymousAuthError(apiError)) {
        finishAnonymous(false);
        return null;
      }
      throw error;
    }
  }

  try {
    const account = await usersApi.getMe();
    return getAuthGeneration().revision === revision ? account : null;
  } catch (error: unknown) {
    const apiError = getApiError(error);

    if (isExpectedAnonymousAuthError(apiError)) {
      finishAnonymous(true);
      return null;
    }
    throw error;
  }
};

export const useSession = (
  options: Readonly<{ readerBootstrap?: boolean }> = {},
) => {
  const client = useQueryClient();
  useEffect(() => {
    const sync = () => {
      if (authSessionIsCurrent(client)) return;
      clearAccessToken();
      void client.cancelQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
      client.setQueryData(AUTH_SESSION_QUERY_KEY, null);
      observedGenerations.set(client, getAuthGeneration().id);
      void client.invalidateQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
    };
    sync();
    return subscribeToAuthGeneration(sync);
  }, [client]);
  return useQuery({
    queryKey: AUTH_SESSION_QUERY_KEY,
    queryFn: () =>
      loadSession(
        (hadAccessToken) => {
          const cachedAccount = client.getQueryData<AuthUserData | null>(
            AUTH_SESSION_QUERY_KEY,
          );
          if (hadAccessToken || cachedAccount != null) {
            client.setQueryData(AUTH_SESSION_QUERY_KEY, null);
            rotateAuthGeneration();
          }
        },
        options.readerBootstrap === true &&
          client.getQueryState(AUTH_SESSION_QUERY_KEY)?.dataUpdateCount === 0,
      ),
    staleTime: 60_000,
    gcTime: 300_000,
    retry: false,
  });
};

export function useLogin(): UseMutationResult<
  AuthUserData,
  unknown,
  LoginBody
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body) => {
      await authApi.login(body);
      await queryClient.cancelQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
      queryClient.setQueryData(AUTH_SESSION_QUERY_KEY, null);
      rotateAuthGeneration();
      const revision = getAuthGeneration().revision;
      const account = await usersApi.getMe();
      if (getAuthGeneration().revision === revision) {
        queryClient.setQueryData(AUTH_SESSION_QUERY_KEY, account);
      }
      return account;
    },
  });
}

export const useRegister = () =>
  useMutation({ mutationFn: (body: RegisterBody) => authApi.register(body) });

export const useVerifyEmail = () =>
  useMutation({ mutationFn: (token: string) => authApi.verifyEmail(token) });

export const useResendVerification = () =>
  useMutation({
    mutationFn: (body: EmailRequestBody) => authApi.resendVerification(body),
  });

function clearLocalSession(client: QueryClient): void {
  clearAccessToken();
  client.clear();
  rotateAuthGeneration();
}

const useSessionEndingMutation = (allDevices: boolean) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => (allDevices ? authApi.logoutAll() : authApi.logout()),
    onSuccess: () => {
      clearLocalSession(queryClient);
    },
  });
};

export const useLogout = () => useSessionEndingMutation(false);
export const useLogoutAll = () => useSessionEndingMutation(true);

export const useForgotPassword = () =>
  useMutation({
    mutationFn: (body: EmailRequestBody) => authApi.forgotPassword(body),
  });

export const useResetPassword = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ token, body }: { token: string; body: ResetPasswordBody }) =>
      authApi.resetPassword(token, body),
    onSuccess: () => {
      clearLocalSession(queryClient);
      replaceWithLogin();
    },
  });
};

export const useValidateResetToken = (token: string) =>
  useQuery({
    queryKey: ["auth", "reset-token", token] as const,
    queryFn: () => authApi.validateResetToken(token),
    enabled: token.length > 0,
    staleTime: 300_000,
    retry: false,
  });

export const useChangePassword = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ChangePasswordBody) => authApi.changePassword(body),
    onSuccess: () => {
      clearLocalSession(queryClient);
      replaceWithLogin();
    },
  });
};
