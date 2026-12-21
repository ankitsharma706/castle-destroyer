import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  resetAtMs: number;
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  maxKeys?: number;
}

interface KeyBucket {
  timestamps: number[];
  lastTouchedMs: number;
}

/**
 * Memory-bounded sliding-window rate limiter.
 * Tracks individual request timestamps inside the trailing `windowMs` interval
 * so boundary rollovers cannot double the effective burst rate, and caps tracked keys.
 */
export class SlidingWindowRateLimiter {
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly maxKeys: number;
  private readonly buckets = new Map<string, KeyBucket>();

  constructor(options: RateLimiterOptions) {
    this.windowMs = Math.max(1_000, options.windowMs);
    this.maxRequests = Math.max(1, options.maxRequests);
    this.maxKeys = Math.max(16, options.maxKeys ?? 1024);
  }

  private pruneBucket(bucket: KeyBucket, nowMs: number): number[] {
    const cutoff = nowMs - this.windowMs;
    if (bucket.timestamps.length === 0) return bucket.timestamps;
    let firstValidIdx = 0;
    while (firstValidIdx < bucket.timestamps.length && bucket.timestamps[firstValidIdx] <= cutoff) {
      firstValidIdx += 1;
    }
    if (firstValidIdx > 0) {
      bucket.timestamps = bucket.timestamps.slice(firstValidIdx);
    }
    return bucket.timestamps;
  }

  private evictIfNeeded(nowMs: number): void {
    if (this.buckets.size < this.maxKeys) return;

    // First remove buckets with no timestamps inside the active window.
    for (const [key, bucket] of this.buckets.entries()) {
      this.pruneBucket(bucket, nowMs);
      if (bucket.timestamps.length === 0) {
        this.buckets.delete(key);
        if (this.buckets.size < this.maxKeys) return;
      }
    }

    // If still at capacity, evict the least-recently-touched entry.
    let oldestKey: string | null = null;
    let oldestTouch = Infinity;
    for (const [key, bucket] of this.buckets.entries()) {
      if (bucket.lastTouchedMs < oldestTouch) {
        oldestTouch = bucket.lastTouchedMs;
        oldestKey = key;
      }
    }
    if (oldestKey !== null) {
      this.buckets.delete(oldestKey);
    }
  }

  consume(rawKey: string, nowMs = Date.now()): RateLimitResult {
    const key = rawKey.trim().slice(0, 128) || 'anonymous';
    let bucket = this.buckets.get(key);
    if (!bucket) {
      this.evictIfNeeded(nowMs);
      bucket = { timestamps: [], lastTouchedMs: nowMs };
      this.buckets.set(key, bucket);
    }

    const active = this.pruneBucket(bucket, nowMs);
    bucket.lastTouchedMs = nowMs;

    if (active.length >= this.maxRequests) {
      const oldestActive = active[0] ?? nowMs;
      const resetAtMs = oldestActive + this.windowMs;
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000)),
        resetAtMs,
      };
    }

    active.push(nowMs);
    const oldestActive = active[0] ?? nowMs;
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - active.length),
      retryAfterSeconds: 0,
      resetAtMs: oldestActive + this.windowMs,
    };
  }

  get trackedKeyCount(): number {
    return this.buckets.size;
  }

  exportSnapshot(nowMs = Date.now()): Record<string, number[]> {
    const out: Record<string, number[]> = {};
    for (const [key, bucket] of this.buckets.entries()) {
      const valid = this.pruneBucket(bucket, nowMs);
      if (valid.length > 0) {
        out[key] = [...valid];
      }
    }
    return out;
  }
}

export interface SharedQuotaStoreOptions {
  namespace?: string;
  kvUrl?: string;
  kvToken?: string;
  filePath?: string;
  maxKeys?: number;
}

interface PersistedQuotaFile {
  version: 1;
  buckets: Record<string, { timestamps: number[]; lastTouchedMs: number }>;
}

/**
 * Coordinates sliding-window rate limits across worker instances / serverless cold starts.
 * Uses optional REST Redis/KV (RATE_LIMIT_KV_URL + RATE_LIMIT_KV_TOKEN) when configured,
 * and falls back cleanly to an atomic temp-file persisted store in os.tmpdir().
 */
export class SharedSlidingWindowStore {
  private readonly namespace: string;
  private readonly kvUrl: string | null;
  private readonly kvToken: string | null;
  private readonly filePath: string;
  private readonly maxKeys: number;
  private readonly memoryFallback: Map<string, SlidingWindowRateLimiter> = new Map();

  constructor(options: SharedQuotaStoreOptions = {}) {
    this.namespace = options.namespace ?? 'castle-destroyer-rl';
    this.kvUrl = options.kvUrl || process.env.RATE_LIMIT_KV_URL || null;
    this.kvToken = options.kvToken || process.env.RATE_LIMIT_KV_TOKEN || null;
    this.filePath =
      options.filePath ||
      path.join(os.tmpdir(), `${this.namespace.replace(/[^a-z0-9_-]/gi, '_')}.json`);
    this.maxKeys = Math.max(32, options.maxKeys ?? 1024);
  }

  private async tryKvConsume(
    bucketName: string,
    key: string,
    windowMs: number,
    maxRequests: number,
    nowMs: number,
  ): Promise<RateLimitResult | null> {
    if (!this.kvUrl || !this.kvToken) return null;
    const memberKey = `${this.namespace}:${bucketName}:${key}`;
    const cutoff = nowMs - windowMs;
    const uniqueMember = `${nowMs}:${Math.random().toString(36).slice(2, 10)}`;

    try {
      const response = await fetch(`${this.kvUrl.replace(/\/+$/, '')}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.kvToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['ZREMRANGEBYSCORE', memberKey, 0, cutoff],
          ['ZCARD', memberKey],
          ['ZRANGE', memberKey, 0, 0, 'WITHSCORES'],
        ]),
      });
      if (!response.ok) return null;
      const results = (await response.json()) as Array<{ result?: unknown }>;
      const count = Number(results?.[1]?.result ?? 0);
      if (!Number.isFinite(count)) return null;

      if (count >= maxRequests) {
        const range = Array.isArray(results?.[2]?.result) ? results[2].result : [];
        const oldestScore = Number(range[1] ?? nowMs);
        const resetAtMs = (Number.isFinite(oldestScore) ? oldestScore : nowMs) + windowMs;
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000)),
          resetAtMs,
        };
      }

      const addResp = await fetch(`${this.kvUrl.replace(/\/+$/, '')}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.kvToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['ZADD', memberKey, nowMs, uniqueMember],
          ['PEXPIRE', memberKey, windowMs + 5_000],
        ]),
      });
      if (!addResp.ok) return null;

      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - (count + 1)),
        retryAfterSeconds: 0,
        resetAtMs: nowMs + windowMs,
      };
    } catch {
      return null;
    }
  }

  private consumeFromFile(
    bucketName: string,
    rawKey: string,
    windowMs: number,
    maxRequests: number,
    nowMs: number,
  ): RateLimitResult {
    const compositeKey = `${bucketName}:${rawKey.trim().slice(0, 128) || 'anonymous'}`;
    let state: PersistedQuotaFile = { version: 1, buckets: {} };

    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<PersistedQuotaFile>;
        if (parsed && parsed.version === 1 && parsed.buckets && typeof parsed.buckets === 'object') {
          state = { version: 1, buckets: { ...parsed.buckets } };
        }
      }
    } catch {
      state = { version: 1, buckets: {} };
    }

    const cutoff = nowMs - windowMs;
    const existing = state.buckets[compositeKey] ?? { timestamps: [], lastTouchedMs: nowMs };
    const active = Array.isArray(existing.timestamps)
      ? existing.timestamps.filter((t) => typeof t === 'number' && Number.isFinite(t) && t > cutoff)
      : [];

    // Enforce bounded key growth inside the persisted quota table too.
    const keys = Object.keys(state.buckets);
    if (!state.buckets[compositeKey] && keys.length >= this.maxKeys) {
      keys
        .sort((a, b) => (state.buckets[a]?.lastTouchedMs ?? 0) - (state.buckets[b]?.lastTouchedMs ?? 0))
        .slice(0, Math.max(1, keys.length - this.maxKeys + 1))
        .forEach((oldKey) => {
          delete state.buckets[oldKey];
        });
    }

    let result: RateLimitResult;
    if (active.length >= maxRequests) {
      const oldest = active[0] ?? nowMs;
      const resetAtMs = oldest + windowMs;
      state.buckets[compositeKey] = { timestamps: active, lastTouchedMs: nowMs };
      result = {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000)),
        resetAtMs,
      };
    } else {
      active.push(nowMs);
      const oldest = active[0] ?? nowMs;
      state.buckets[compositeKey] = { timestamps: active, lastTouchedMs: nowMs };
      result = {
        allowed: true,
        remaining: Math.max(0, maxRequests - active.length),
        retryAfterSeconds: 0,
        resetAtMs: oldest + windowMs,
      };
    }

    try {
      const tmpPath = `${this.filePath}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(state), 'utf8');
      fs.renameSync(tmpPath, this.filePath);
    } catch {
      // Fallback to in-memory limiter if tmp filesystem is read-only.
      const limiterKey = `${bucketName}:${windowMs}:${maxRequests}`;
      let limiter = this.memoryFallback.get(limiterKey);
      if (!limiter) {
        limiter = new SlidingWindowRateLimiter({
          windowMs,
          maxRequests,
          maxKeys: this.maxKeys,
        });
        this.memoryFallback.set(limiterKey, limiter);
      }
      return limiter.consume(rawKey, nowMs);
    }

    return result;
  }

  async consume(
    bucketName: string,
    key: string,
    options: { windowMs: number; maxRequests: number },
    nowMs = Date.now(),
  ): Promise<RateLimitResult> {
    const kvResult = await this.tryKvConsume(
      bucketName,
      key,
      options.windowMs,
      options.maxRequests,
      nowMs,
    );
    if (kvResult) return kvResult;
    return this.consumeFromFile(
      bucketName,
      key,
      options.windowMs,
      options.maxRequests,
      nowMs,
    );
  }
}

