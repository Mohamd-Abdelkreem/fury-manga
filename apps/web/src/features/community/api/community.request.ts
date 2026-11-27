import axios, { type AxiosRequestConfig } from "axios";
import type { z } from "zod";

import { apiClient } from "@/services/api/api-client";
import {
  classifyCommunityFailure,
  CommunityError,
  isCommunityWrite,
  type CommunityRequest,
} from "../model/community.errors";

export async function requestCommunity<T>(
  operation: CommunityRequest,
  schema: z.ZodType<{ data: T; statusCode: number }>,
  request: AxiosRequestConfig,
  matches: (data: T) => boolean = () => true,
): Promise<T> {
  if (request.signal?.aborted === true) {
    throw new CommunityError(operation, "TRANSPORT_FAILURE", "not-dispatched");
  }
  try {
    const response = await apiClient.request<unknown>({
      ...request,
      ...(operation === "listDiscussion"
        ? { furyPublicRead: true }
        : { furySkipAuthReplay: true }),
    });
    const result = schema.safeParse(response.data);
    if (
      !result.success ||
      result.data.statusCode !== response.status ||
      !matches(result.data.data)
    ) {
      throw new CommunityError(
        operation,
        "INVALID_RESPONSE",
        isCommunityWrite(operation) ? "uncertain" : "rejected",
        response.status,
      );
    }
    return result.data.data;
  } catch (error: unknown) {
    if (error instanceof CommunityError) throw error;
    if (!axios.isAxiosError<unknown>(error) || error.response === undefined) {
      throw new CommunityError(
        operation,
        "TRANSPORT_FAILURE",
        isCommunityWrite(operation) ? "uncertain" : "rejected",
      );
    }
    const { status, data, headers } = error.response;
    throw classifyCommunityFailure(
      operation,
      status,
      data,
      headers["retry-after"],
    );
  }
}

export const communitySignal = (signal?: AbortSignal) =>
  signal === undefined ? {} : { signal };
