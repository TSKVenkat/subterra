FROM python:3.11-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY pyproject.toml ./
RUN pip install --no-cache-dir .

# Copy source
COPY models/ ./models/
COPY inference/ ./inference/
COPY langgraph/ ./langgraph/
COPY training/ ./training/

# Create directories
RUN mkdir -p saved_models logs

ENV PYTHONUNBUFFERED=1

EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:8000/health || exit 1

CMD ["uvicorn", "inference.service:app", "--host", "0.0.0.0", "--port", "8000"]
