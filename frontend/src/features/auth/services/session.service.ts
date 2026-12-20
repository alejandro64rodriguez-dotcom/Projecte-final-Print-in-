import type { AxiosInstance } from "axios";
import { createApiClient } from "@/shared/services/api-client";

import type {
  AuthSession,
  LoginInput,
  LoginResponse,
  CurrentSessionResponse,
} from "../types/auth.types";

const csrfConfig = {
  headers: {
    "X-CSRF-Protection": "1",
  },
};

export function createSessionService(
  client: Pick<AxiosInstance, "post" | "get"> = createApiClient(),
) {
  return {
    async login(input: LoginInput): Promise<LoginResponse> {
      const { data } = await client.post<LoginResponse>(
        "/auth/login",
        input,
        csrfConfig,
      );

      return data;
    },

    async refreshSession(): Promise<AuthSession> {
      const { data } = await client.post<AuthSession>(
        "/auth/refresh",
        undefined,
        csrfConfig,
      );

      return data;
    },

    async logout(): Promise<void> {
      await client.post(
        "/auth/logout",
        undefined,
        csrfConfig,
      );
    },

    async getCurrentSession(
      accessToken: string,
    ): Promise<CurrentSessionResponse> {
      const { data } = await client.get<CurrentSessionResponse>(
        "/auth/me",
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );

      return data;
    },
  };
}