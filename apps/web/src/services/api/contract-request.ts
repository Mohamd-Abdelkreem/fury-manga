import type { AxiosRequestConfig } from "axios";
import type { z } from "zod";
import { apiClient, getApiError } from "@/services/api/api-client";

export class ContractRequestError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super("تعذر إكمال الطلب. أعد المحاولة بعد التحقق من الحالة.");
    this.name = "ContractRequestError";
    delete this.stack;
  }
}

export function hasUncertainOutcome(error: unknown) {
  return (
    error instanceof ContractRequestError &&
    (error.status === 0 || error.status >= 500)
  );
}

export async function contractRequest<Data>(
  config: AxiosRequestConfig,
  schema: z.ZodType<{ data: Data }>,
): Promise<Data> {
  try {
    const response = await apiClient.request<unknown>({
      ...config,
      furySkipAuthReplay: config.method !== "GET",
    });
    const parsed = schema.safeParse(response.data);
    if (!parsed.success) throw new ContractRequestError("INVALID_RESPONSE", 0);
    return parsed.data.data;
  } catch (error) {
    if (error instanceof ContractRequestError) throw error;
    const safe = getApiError(error);
    throw new ContractRequestError(safe.code, safe.statusCode);
  }
}
