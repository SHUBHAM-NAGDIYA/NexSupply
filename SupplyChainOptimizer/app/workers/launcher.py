
import os
import subprocess
import sys
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[2]
LOG_DIR = PROJECT_ROOT / "logs" / "workers"


def launch_optimization_worker(run_id: int) -> int:
    LOG_DIR.mkdir(parents=True, exist_ok=True)

    log_path = LOG_DIR / f"optimization_{run_id}.log"

    worker_env = os.environ.copy()
    worker_env["PYTHONIOENCODING"] = "utf-8"
    worker_env["PYTHONUTF8"] = "1"

    with open(log_path, "a", encoding="utf-8") as log_file:
        process = subprocess.Popen(
            [
                sys.executable,
                "-m",
                "app.workers.optimization_worker",
                str(run_id),
            ],
            cwd=str(PROJECT_ROOT),
            stdin=subprocess.DEVNULL,
            stdout=log_file,
            stderr=subprocess.STDOUT,
            env=worker_env,
        )

    return process.pid
