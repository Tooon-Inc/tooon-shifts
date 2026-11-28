import "server-only";

import {
  TooonApiError as SdkApiError,
  TooonClient as SdkClient,
  TooonTransportError,
  type OperationId,
  type OperationResponse,
  type RequestParameters,
} from "@tooon-inc/connect-sdk";

// Tooon API を呼ぶところ。@tooon-inc/connect-sdk を使い、サーバーだけで動きます（キーはブラウザーに出ません）。

export class TooonApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | undefined,
    message: string,
    readonly requestId?: string | null,
  ) {
    super(message);
  }
}

export type CallOptions = {
  // 同じ操作を送り直しても1回分になる
  idempotencyKey?: string;
  // なぜ変えたか。Tooonの変更の記録に残り、Webhookでも届く
  reason?: string;
};

let client: SdkClient | undefined;

const sdk = () => {
  const key = process.env.TOOON_API_KEY;
  if (!key) {
    throw new TooonApiError(0, "missing_key", "TOOON_API_KEY がありません。.env を見てください（見本データで動かすなら npm run demo）。");
  }
  const origin = (process.env.TOOON_BASE_URL || "https://tooon.app").replace(/\/+$/, "");
  return (client ??= new SdkClient({ apiKey: key, baseUrl: `${origin}/api` }));
};

// SDK のエラーには本文を載せないので、画面に出す言葉はここで決める
const messageFor = (status: number) => {
  if (status === 401) return "Tooon のキーが使えません。TOOON_API_KEY を確かめてください。";
  if (status === 403) return "このキーには、この操作の権限がありません。";
  if (status === 404) return "Tooon に見つかりませんでした。";
  if (status === 409) return "Tooon 側で内容が変わりました。開き直してから、もう一度ためしてください。";
  if (status === 429) return "Tooon が混んでいます。少し待ってから、もう一度ためしてください。";
  if (status === 400 || status === 422) return "Tooon が入力を受け付けませんでした。";
  return `Tooon API でうまくいきませんでした（${status}）。`;
};

export async function call<Id extends OperationId>(
  id: Id,
  params: RequestParameters<Id>,
  opts: CallOptions = {},
): Promise<OperationResponse<Id>> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await sdk().request(id, params, {
        idempotencyKey: opts.idempotencyKey,
        changeReason: opts.reason?.trim() ? opts.reason : undefined,
      });
    } catch (error) {
      // 1分に60回まで。429 は Retry-After のぶん待って、2回まで送り直す（SDK は自分では送り直さない）
      if (error instanceof SdkApiError && error.status === 429 && attempt < 2) {
        const wait = Number(error.retryAfter ?? "3");
        await new Promise((resolve) => setTimeout(resolve, (Number.isFinite(wait) ? wait : 3) * 1000));
        continue;
      }
      if (error instanceof SdkApiError) {
        throw new TooonApiError(error.status, error.code, messageFor(error.status), error.requestId);
      }
      if (error instanceof TooonTransportError) {
        throw new TooonApiError(0, error.code, "Tooon につながりませんでした。少し待ってから、もう一度ためしてください。");
      }
      throw error;
    }
  }
}

// 一覧はページごとに返るので、nextCursor を最後までたどる
export async function listAll<T>(
  load: (cursor: string | undefined) => Promise<{ data: unknown[]; nextCursor?: string | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  let cursor: string | undefined;
  do {
    const page = await load(cursor);
    rows.push(...(page.data as T[]));
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return rows;
}
