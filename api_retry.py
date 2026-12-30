
import asyncio
import httpx

MAX_ATTEMPTS = 3
TIMEOUT_SECONDS = 2.0


async def fetch_data():
    timeout = httpx.Timeout(TIMEOUT_SECONDS)

    async with httpx.AsyncClient(timeout=timeout) as client:
        response = await client.get(
            "https://httpbin.org/get"
        )
        response.raise_for_status()
        return response.json()


async def call_api_with_retries():
    for attempt in range(1, MAX_ATTEMPTS + 1):
        print(f"Attempt {attempt}/{MAX_ATTEMPTS}")

        try:
            result = await fetch_data()
            return result

        except (httpx.TimeoutException, httpx.TransportError) as exc:
            print(f"Request failed: {type(exc).__name__}")

            if attempt == MAX_ATTEMPTS:
                raise RuntimeError(
                    "API failed after all attempts"
                ) from exc

            delay = 0.5 * (2 ** (attempt - 1))
            print(f"Retrying in {delay:.1f} seconds...")
            await asyncio.sleep(delay)


if __name__ == "__main__":
    try:
        result = asyncio.run(call_api_with_retries())
        print("Result:", result)
    except RuntimeError as exc:
        print(exc)
        