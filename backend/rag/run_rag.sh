#!/bin/bash
# Run the RAG service for SubterraGPT

# Navigate to rag directory
cd "$(dirname "$0")"

# Create virtual environment if it doesn't exist
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
source venv/bin/activate

# Install dependencies
echo "Installing dependencies..."
pip install -r requirements.txt -q

# Set environment variables
export CHROMA_PERSIST_DIR="./chroma_data"
export RAG_PORT="${RAG_PORT:-8001}"

# Run the service
echo "Starting RAG service on port $RAG_PORT..."
python3 rag_service.py
