import axios, { type AxiosInstance } from "axios";

export function createApiClient(
  baseURL = process.env.NEXT_PUBLIC_API_URL,
): AxiosInstance {
  if (!baseURL?.trim()) {
    throw new Error("NEXT_PUBLIC_API_URL is required");
  }

  let url: URL;

  try {
    url = new URL(baseURL);
  } catch {
    throw new Error("Invalid API URL");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Invalid API URL");
  }

  const client = axios.create({
    baseURL: baseURL.trim(),
    timeout: 10000,
    withCredentials: true,
  });

  client.defaults.headers.common.Accept = "application/json";

  return client;
}