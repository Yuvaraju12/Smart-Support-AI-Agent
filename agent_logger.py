
import logging
from pathlib import Path
from logging.handlers import RotatingFileHandler

BASE_DIR = Path(__file__).resolve().parent

LOG_DIR = BASE_DIR / "logs"
LOG_DIR.mkdir(exist_ok=True)

logger = logging.getLogger("ReActAgent")
logger.setLevel(logging.INFO)
logger.propagate = False

formatter = logging.Formatter(
    "%(asctime)s | %(levelname)s | %(message)s"
)

if not logger.handlers:

    file_handler = RotatingFileHandler(
        LOG_DIR / "agent.log",
        maxBytes=1_000_000,
        backupCount=3,
        encoding="utf-8",
    )

    file_handler.setFormatter(formatter)

    console_handler = logging.StreamHandler()
    console_handler.setFormatter(formatter)

    logger.addHandler(file_handler)
    logger.addHandler(console_handler)


if __name__ == "__main__":

    print("===== LOGGING SYSTEM STARTED =====")

    logger.info("Agent started successfully")
    logger.info("Calculator tool executed")
    logger.warning("Invalid order ID")
    logger.error("Simulated API timeout")
    logger.info("Agent execution completed")

    print("Log file:", LOG_DIR / "agent.log")
