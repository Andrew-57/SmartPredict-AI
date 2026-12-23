"""SmartPredict AI FastAPI application entrypoint and factory."""

from __future__ import annotations

import logging
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import router
from app.core.config import Settings, get_settings
from app.core.logging_config import configure_logging
from app.ml.predictor import ModelNotReadyError, ModelPredictor
from app.services.analytics import AnalyticsService
from app.services.history_store import HistoryStore

logger = logging.getLogger(__name__)


def create_app(custom_settings: Settings | None = None) -> FastAPI:
    """Create and configure the FastAPI application instance."""
    settings = custom_settings or get_settings()
    configure_logging(level=settings.log_level, json_output=True)

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        logger.info(
            "Starting %s v%s (environment=%s)",
            settings.app_name,
            settings.app_version,
            settings.environment,
        )
        application.state.predictor.load()
        application.state.analytics.load()
        application.state.history_store.initialize()
        yield
        logger.info("Shutting down %s", settings.app_name)

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "Educational full-stack machine learning API that estimates student "
            "academic performance categories from seven study and lifestyle parameters."
        ),
        lifespan=lifespan,
    )

    app.state.settings = settings
    app.state.predictor = ModelPredictor(artifacts_dir=settings.resolved_model_dir)
    app.state.analytics = AnalyticsService(data_path=settings.resolved_data_path)
    app.state.history_store = HistoryStore(
        db_path=settings.resolved_history_db_path,
        database_url=settings.database_url,
        enabled=settings.enable_history,
        retention_days=settings.history_retention_days,
        max_records=settings.history_max_records,
    )

    # Restrictive CORS configured solely through environment variables
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Accept", "X-Request-ID"],
    )

    @app.middleware("http")
    async def request_guard_and_logging(request: Request, call_next):
        request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
        # Cap request ID length to avoid log injection / bloat
        request_id = request_id[:64]

        # Enforce maximum request body size before reading full payload
        content_length = request.headers.get("content-length")
        if content_length is not None:
            try:
                if int(content_length) > settings.max_request_body_bytes:
                    return JSONResponse(
                        status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                        content={
                            "error": "payload_too_large",
                            "message": (
                                f"Request body exceeds maximum size of "
                                f"{settings.max_request_body_bytes} bytes."
                            ),
                        },
                        headers={"X-Request-ID": request_id},
                    )
            except ValueError:
                return JSONResponse(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    content={
                        "error": "invalid_content_length",
                        "message": "Invalid Content-Length header.",
                    },
                    headers={"X-Request-ID": request_id},
                )

        # Streaming body guard for chunked requests without Content-Length
        if request.method in {"POST", "PUT", "PATCH"} and content_length is None:
            body_bytes = await request.body()
            if len(body_bytes) > settings.max_request_body_bytes:
                return JSONResponse(
                    status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                    content={
                        "error": "payload_too_large",
                        "message": (
                            f"Request body exceeds maximum size of "
                            f"{settings.max_request_body_bytes} bytes."
                        ),
                    },
                    headers={"X-Request-ID": request_id},
                )

        start = time.perf_counter()
        response = await call_next(request)
        duration_ms = round((time.perf_counter() - start) * 1000.0, 2)

        response.headers["X-Request-ID"] = request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if not request.url.path.startswith("/docs") and request.url.path != "/openapi.json":
            response.headers["Cache-Control"] = "no-store"

        logger.info(
            "http_request",
            extra={
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status_code": response.status_code,
                "duration_ms": duration_ms,
            },
        )
        return response

    @app.exception_handler(ModelNotReadyError)
    async def model_not_ready_handler(request: Request, exc: ModelNotReadyError):
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "error": "model_unavailable",
                "message": "The prediction model is currently unavailable. Please try again later.",
            },
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError):
        errors = []
        for err in exc.errors():
            loc_parts = [str(part) for part in err.get("loc", []) if part != "body"]
            field_name = ".".join(loc_parts) if loc_parts else "request"
            errors.append(
                {
                    "field": field_name,
                    "message": err.get("msg", "Invalid value."),
                }
            )
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            content={
                "error": "validation_error",
                "message": "One or more input fields failed validation.",
                "details": errors,
            },
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception):
        logger.exception("Unhandled server exception on %s %s", request.method, request.url.path)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "error": "internal_server_error",
                "message": "An unexpected error occurred while processing the request.",
            },
        )

    app.include_router(router, prefix=settings.api_prefix)
    return app


app = create_app()
