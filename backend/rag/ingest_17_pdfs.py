#!/usr/bin/env python3
"""
Ingestion Script for PDFs starting with "17"
Scans a directory for PDFs with filenames starting with "17" and ingests them into ChromaDB.
"""

import os
import sys
import glob
import requests
import argparse
from pathlib import Path

# Default RAG service URL
RAG_SERVICE_URL = os.environ.get("RAG_SERVICE_URL", "http://localhost:8001")

def ingest_pdf(file_path: str) -> dict:
    """Ingest a single PDF file into the RAG service."""
    try:
        with open(file_path, 'rb') as f:
            files = {'file': (os.path.basename(file_path), f, 'application/pdf')}
            # Increased timeout to 600s (10 min) to allow for model loading on first run
            response = requests.post(f"{RAG_SERVICE_URL}/ingest", files=files, timeout=3000)
            response.raise_for_status()
            return response.json()
    except requests.exceptions.RequestException as e:
        return {"error": str(e), "filename": file_path}


def find_17_pdfs(directory: str) -> list:
    """Find all PDFs in directory with filenames starting with '17'."""
    pdf_files = []
    
    # Search for PDFs starting with "17"
    patterns = [
        os.path.join(directory, "17*.pdf"),
        os.path.join(directory, "17*.PDF"),
        os.path.join(directory, "**", "17*.pdf"),
        os.path.join(directory, "**", "17*.PDF"),
    ]
    
    for pattern in patterns:
        pdf_files.extend(glob.glob(pattern, recursive=True))
    
    # Remove duplicates and sort
    return sorted(list(set(pdf_files)))


def main():
    global RAG_SERVICE_URL
    
    parser = argparse.ArgumentParser(description="Ingest PDFs starting with '17' into RAG service")
    parser.add_argument(
        "--directory", "-d",
        default=os.path.expanduser("~/Downloads"),
        help="Directory to scan for PDFs (default: ~/Downloads)"
    )
    parser.add_argument(
        "--rag-url",
        default=RAG_SERVICE_URL,
        help=f"RAG service URL (default: {RAG_SERVICE_URL})"
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="List files without ingesting"
    )
    
    args = parser.parse_args()
    
    # Update RAG URL if provided
    RAG_SERVICE_URL = args.rag_url
    
    print(f"Scanning directory: {os.path.abspath(args.directory)}")
    print(f"RAG Service URL: {RAG_SERVICE_URL}")
    print("-" * 50)
    
    # Find PDFs
    pdfs = find_17_pdfs(args.directory)
    
    if not pdfs:
        print("No PDFs starting with '17' found.")
        return
    
    print(f"Found {len(pdfs)} PDF(s) starting with '17':")
    for pdf in pdfs:
        print(f"  - {pdf}")
    
    if args.dry_run:
        print("\n[DRY RUN] No files ingested.")
        return
    
    print("\n" + "-" * 50)
    print("Starting ingestion...")
    
    # Check if RAG service is running
    try:
        health = requests.get(f"{RAG_SERVICE_URL}/health", timeout=5)
        health.raise_for_status()
        print(f"RAG service is healthy: {health.json()}")
    except requests.exceptions.RequestException as e:
        print(f"ERROR: RAG service not available at {RAG_SERVICE_URL}")
        print(f"       Please start the RAG service first: python rag_service.py")
        print(f"       Error: {e}")
        sys.exit(1)
    
    # Ingest each PDF
    success_count = 0
    error_count = 0
    
    for i, pdf_path in enumerate(pdfs, 1):
        print(f"\n[{i}/{len(pdfs)}] Ingesting: {os.path.basename(pdf_path)}")
        if i == 1:
            print("  (This may take a few minutes if the embedding model is loading for the first time...)")
        result = ingest_pdf(pdf_path)
        
        if "error" in result:
            print(f"  ERROR: {result['error']}")
            error_count += 1
        else:
            print(f"  SUCCESS: {result.get('chunks_created', 0)} chunks created")
            print(f"  Document ID: {result.get('document_id', 'N/A')}")
            success_count += 1
    
    # Summary
    print("\n" + "=" * 50)
    print("INGESTION SUMMARY")
    print("=" * 50)
    print(f"  Total files: {len(pdfs)}")
    print(f"  Successful:  {success_count}")
    print(f"  Failed:      {error_count}")
    
    if error_count > 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
