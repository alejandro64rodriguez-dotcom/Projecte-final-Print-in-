import type { AxiosInstance } from "axios";
import { createApiClient } from "@/shared/services/api-client";
import type { RegisterInput } from "../types/auth.types";

export function createRegistrationService(
  client: Pick<AxiosInstance, "post"> = createApiClient(),
) {
  return {
    async register(input: RegisterInput): Promise<void> {
      await client.post("/auth/register", input);
    },

    async verifyEmail(tokenHash: string): Promise<void> {
      await client.post("/auth/verify-email", {
        tokenHash,
      });
    },

    async resendVerificationEmail(email: string): Promise<void> {
      await client.post("/auth/resend-verification", {
        email,
      });
    },
  };
}