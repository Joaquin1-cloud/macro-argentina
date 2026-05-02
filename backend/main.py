"""
Macro Argentina Dashboard — FastAPI backend
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import series, datos
from services.updater import start_scheduler, run_update


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Start background BCRA API updater
    scheduler = start_scheduler()
    yield
    scheduler.shutdown(wait=False)


app = FastAPI(
    title="Macro Argentina API",
    description="API de datos macroeconómicos de Argentina (BCRA + INDEC)",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],   # Restrict to your Vercel domain in production
    allow_methods=["GET"],
    allow_headers=["*"],
)

app.include_router(series.router)
app.include_router(datos.router)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/")
def root():
    return {"message": "Macro Argentina API", "docs": "/docs"}
