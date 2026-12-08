import logging
import sys

from app.api.services.optimization_service import execute_optimization


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
)


def main():
    if len(sys.argv) != 2:
        logging.error("Usage: optimization_worker.py <run_id>")
        return 2

    try:
        run_id = int(sys.argv[1])
    except ValueError:
        logging.error("Run ID must be an integer.")
        return 2

    logging.info("Starting optimization worker for run %s", run_id)

    try:
        execute_optimization(run_id)
        logging.info("Optimization run %s finished.", run_id)
        return 0

    except Exception:
        logging.exception("Optimization run %s failed.", run_id)
        return 1


if __name__ == "__main__":
    sys.exit(main())
