import type { AxiosInstance } from "axios";
import { createApiClient } from "@/shared/services/api-client";

import type {
  AuthSession,
  MfaEnrollment,
  MfaChallenge,
  VerifyMfaInput,
} from "../types/auth.types";

function bearerAuthorization(accessToken: string) {
  return {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  };
}

export function createMfaService(
  client: Pick<AxiosInstance, "post"> = createApiClient(),
) {
  return {
    async enrollMfa(
      accessToken: string,
    ): Promise<MfaEnrollment> {
      const { data } = await client.post<MfaEnrollment>(
        "/auth/mfa/enroll",
        undefined,
        bearerAuthorization(accessToken),
      );

      return data;
    },

    async challengeMfa(
      accessToken: string,
      factorId: string,
    ): Promise<MfaChallenge> {
      const { data } = await client.post<MfaChallenge>(
        "/auth/mfa/challenge",
        { factorId },
        bearerAuthorization(accessToken),
      );

      return data;
    },

    async verifyMfa(
      accessToken: string,
      input: VerifyMfaInput,
    ): Promise<AuthSession> {
      const { data } = await client.post<AuthSession>(
        "/auth/mfa/verify",
        input,
        {
          headers: {
            ...bearerAuthorization(accessToken).headers,
            "X-CSRF-Protection": "1",
          },
        },
      );

      return data;
    },
  };
}