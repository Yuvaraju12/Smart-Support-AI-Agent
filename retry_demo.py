
import time
import random

MAX_ATTEMPTS = 3
TIMEOUT_SECONDS = 2


def fake_api():
    """Simulate a slow or temporarily failing API."""
    delay = random.uniform(0.5, 3.5)
    time.sleep(delay)

    if delay > TIMEOUT_SECONDS:
        raise TimeoutError("API request timed out")

    if random.random() < 0.3:
        raise ConnectionError("Temporary connection failure")

    return {"status": "success", "data": 42}


def call_api_with_retries():
    for attempt in range(1, MAX_ATTEMPTS + 1):
        print(f"Attempt {attempt}/{MAX_ATTEMPTS}")

        start = time.monotonic()

        try:
            # Demo only: detects an overlong operation
            # after it returns; it cannot interrupt sleep.
            result = fake_api()
            elapsed = time.monotonic() - start

            if elapsed > TIMEOUT_SECONDS:
                raise TimeoutError("Operation took too long")

            return result

        except (TimeoutError, ConnectionError) as exc:
            print("Error:", exc)

            if attempt == MAX_ATTEMPTS:
                raise RuntimeError(
                    "API failed after all attempts"
                ) from exc

            time.sleep(0.5 * attempt)


if __name__ == "__main__":
    try:
        print("Result:", call_api_with_retries())
    except RuntimeError as exc:
        print(exc)