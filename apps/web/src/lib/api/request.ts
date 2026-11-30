type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
type TokenSource = () =>
  string | null | undefined | Promise<string | null | undefined>;

export interface ApiClientOptions {
  baseUrl: string;
  getToken?: TokenSource;
  fetch?: typeof globalThis.fetch;
}

export type ApiRequest = <T>(
  method: HttpMethod,
  path: string,
  body?: unknown,
) => Promise<T>;

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

interface SuccessEnvelope<T> {
  success: true;
  data?: T;
}

function unwrapSuccessEnvelope<T>(payload: unknown): T {
  if (
    payload !== null &&
    typeof payload === "object" &&
    (payload as { success?: unknown }).success === true
  ) {
    return (payload as SuccessEnvelope<T>).data as T;
  }

  return payload as T;
}

async function readErrorMessage(response: Response): Promise<string> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return `Request failed with status ${response.status}`;
  }

  if (payload && typeof payload === "object") {
    const body = payload as Record<string, unknown>;
    if (typeof body.message === "string") return body.message;
    if (Array.isArray(body.message)) {
      const messages = body.message.filter(
        (message): message is string => typeof message === "string",
      );
      if (messages.length > 0) return messages.join(", ");
    }
    if (typeof body.error === "string") return body.error;
  }

  return `Request failed with status ${response.status}`;
}

export function createApiRequest(options: ApiClientOptions): ApiRequest {
  const baseUrl = options.baseUrl.replace(/\/$/, "");
  const fetchImpl = options.fetch ?? globalThis.fetch;

  return async function request<T>(
    method: HttpMethod,
    path: string,
    body?: unknown,
  ): Promise<T> {
    const token = await options.getToken?.();
    const headers: Record<string, string> = {
      accept: "application/json",
      "content-type": "application/json",
    };
    if (token) headers.authorization = `Bearer ${token}`;

    const response = await fetchImpl(`${baseUrl}${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

    if (!response.ok) {
      throw new ApiError(response.status, await readErrorMessage(response));
    }
    if (response.status === 204) return undefined as T;

    const text = await response.text();
    const payload: unknown = text ? JSON.parse(text) : undefined;
    return unwrapSuccessEnvelope<T>(payload);
  };
}
