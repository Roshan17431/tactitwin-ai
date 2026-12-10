"""Serve the built frontend from the same origin as the simulation API."""

from pathlib import Path

from fastapi.staticfiles import StaticFiles

from .main import app

frontend = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if not (frontend / "index.html").is_file():
    raise RuntimeError("Build the frontend with npm --prefix frontend run build before starting the hosted app.")

app.mount("/", StaticFiles(directory=frontend, html=True), name="frontend")
