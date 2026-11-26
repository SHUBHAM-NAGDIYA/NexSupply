
from fastapi import FastAPI
from app.api.routes.optimization import router as optimization_router
from app.api.routes.health import router as health_router
from app.api.routes.network import router as network_router

app = FastAPI(
    title="NexSupply Optimization API",
    description="Stochastic supply-chain network design and disruption recovery API",
    version="1.0.0",
)


app.include_router(health_router)
app.include_router(network_router)
app.include_router(optimization_router)


@app.get("/")
def root():
    return {
        "message": "Welcome to NexSupply Optimization API",
        "version": "1.0.0",
        "docs": "/docs",
    }
