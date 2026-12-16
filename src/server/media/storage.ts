import "server-only";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/server/env";
import { config } from "@/server/config";

function mediaBucket() {
  return createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: { persistSession: false },
    },
  ).storage.from(env.MEDIA_BUCKET);
}

export function incomingKey(branchId: string): string {
  return `incoming/${branchId}/${randomUUID()}`;
}

// 서명된 업로드 URL. 만료 시간은 Supabase가 고정으로 정함 (현재 2시간)
export async function createSignedUploadUrl(
  key: string,
): Promise<{ url: string; token: string }> {
  const { data, error } = await mediaBucket().createSignedUploadUrl(key);
  if (error) throw error;
  return { url: data.signedUrl, token: data.token };
}

// 읽기용 서명 URL. 기본 만료는 config.share.signedMediaUrlSeconds
export async function createSignedUrls(
  keys: string[],
  expiresInSeconds: number = config.share.signedMediaUrlSeconds,
): Promise<Record<string, string>> {
  if (keys.length === 0) return {};
  const { data, error } = await mediaBucket().createSignedUrls(
    keys,
    expiresInSeconds,
  );
  if (error) throw error;
  const result: Record<string, string> = {};
  data.forEach((row, i) => {
    const key = keys[i];
    if (key && row.signedUrl) result[key] = row.signedUrl;
  });
  return result;
}

export async function downloadObject(key: string): Promise<Buffer> {
  const { data, error } = await mediaBucket().download(key);
  if (error) throw error;
  return Buffer.from(await data.arrayBuffer());
}

export async function uploadObject(
  key: string,
  body: Buffer,
  contentType: string,
): Promise<void> {
  const { error } = await mediaBucket().upload(key, body, {
    contentType,
    upsert: true,
  });
  if (error) throw error;
}

export async function removeObject(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const { error } = await mediaBucket().remove(keys);
  if (error) throw error;
}
