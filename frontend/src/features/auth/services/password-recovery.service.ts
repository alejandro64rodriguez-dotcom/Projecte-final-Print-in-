import type { AxiosInstance } from "axios";
import { createApiClient } from "@/shared/services/api-client";
import type { ResetPasswordInput } from "../types/auth.types";

export function createPasswordRecoveryService(
  client: Pick<AxiosInstance, "post"> = createApiClient(),
) {
  return {
    async forgotPassword(email: string): Promise<void> {
      await client.post("/auth/forgot-password", {
        email,
      });
    },

    async resetPassword(input: ResetPasswordInput): Promise<void> {
      await client.post("/auth/reset-password", input);
    },
  };
}