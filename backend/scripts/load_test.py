"""Lightweight async concurrency & rate-limit load tester for Nexora AI.

Example usage:
    python scripts/load_test.py --url http://127.0.0.1:8000/api/v1/health --requests 500 --concurrency 100
"""

import argparse
import asyncio
from collections import Counter
import statistics
import time

import httpx


async def _worker(
    client: httpx.AsyncClient,
    url: str,
    semaphore: asyncio.Semaphore,
    latencies: list[float],
    statuses: Counter[int],
) -> None:
    async with semaphore:
        started = time.perf_counter()
        try:
            res = await client.get(url)
            statuses[res.status_code] += 1
        except Exception:
            statuses[0] += 1
        latencies.append((time.perf_counter() - started) * 1000)


async def run_benchmark(url: str, total_requests: int, concurrency: int) -> None:
    semaphore = asyncio.Semaphore(concurrency)
    latencies: list[float] = []
    statuses: Counter[int] = Counter()

    limits = httpx.Limits(
        max_connections=concurrency + 20,
        max_keepalive_connections=concurrency,
    )
    started = time.perf_counter()
    async with httpx.AsyncClient(timeout=15.0, limits=limits) as client:
        tasks = [
            _worker(client, url, semaphore, latencies, statuses)
            for _ in range(total_requests)
        ]
        await asyncio.gather(*tasks)

    total_sec = max(0.001, time.perf_counter() - started)
    ordered = sorted(latencies)
    p50 = statistics.median(ordered) if ordered else 0.0
    p95 = ordered[int(len(ordered) * 0.95) - 1] if ordered else 0.0

    print(f"Target:      {url}")
    print(f"Requests:    {total_requests} (concurrency={concurrency})")
    print(f"Elapsed:     {total_sec:.2f}s ({total_requests / total_sec:.1f} req/s)")
    print(f"Statuses:    {dict(statuses)}")
    print(f"Latency p50: {p50:.1f} ms | p95: {p95:.1f} ms | max: {max(ordered, default=0.0):.1f} ms")


def main() -> None:
    parser = argparse.ArgumentParser(description="Concurrent load benchmark for Nexora AI")
    parser.add_argument(
        "--url",
        default="http://127.0.0.1:8000/api/v1/health",
        help="Target endpoint URL",
    )
    parser.add_argument("--requests", type=int, default=400, help="Total requests")
    parser.add_argument("--concurrency", type=int, default=100, help="Concurrent clients")
    args = parser.parse_args()
    asyncio.run(run_benchmark(args.url, args.requests, args.concurrency))


if __name__ == "__main__":
    main()
