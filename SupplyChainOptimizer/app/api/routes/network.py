
from pathlib import Path

import pandas as pd
from fastapi import APIRouter, HTTPException

router = APIRouter(
    prefix="/api/v1",
    tags=["Network"],
)

# Resolve project root independently of the working directory
PROJECT_ROOT = Path(__file__).resolve().parents[3]
DATA_DIR = PROJECT_ROOT / "data" / "raw"


def load_csv(filename: str) -> list[dict]:
    """Load a network dataset from the raw data directory."""
    file_path = DATA_DIR / filename

    if not file_path.exists():
        raise FileNotFoundError(f"Dataset not found: {filename}")

    return pd.read_csv(file_path).to_dict(orient="records")


@router.get("/network")
def get_network():
    """Return the complete supply-chain network configuration."""

    try:
        return {
            "suppliers": load_csv("suppliers.csv"),
            "warehouses": load_csv("warehouses.csv"),
            "regions": load_csv("regions.csv"),
            "inbound_costs": load_csv("inbound_costs.csv"),
            "outbound_costs": load_csv("outbound_costs.csv"),
        }

    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=500,
            detail=str(exc),
        ) from exc

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Unable to load supply-chain network data.",
        ) from exc
