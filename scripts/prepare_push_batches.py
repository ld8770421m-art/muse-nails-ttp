#!/usr/bin/env python3
"""Group project files into JSON batches for push_files MCP tool calls."""
import json
import subprocess
from pathlib import Path

PROJECT = Path("/home/z/my-project")

result = subprocess.run(
    ["git", "ls-files"], capture_output=True, text=True, cwd=PROJECT
)
files = [f for f in result.stdout.strip().split("\n") if f]

batches = []
current_batch = []
current_size = 0
MAX_BATCH_SIZE = 200_000

for fpath in sorted(files):
    full_path = PROJECT / fpath
    if not full_path.exists():
        continue
    size = full_path.stat().st_size
    if current_size + size > MAX_BATCH_SIZE and current_batch:
        batches.append(current_batch)
        current_batch = []
        current_size = 0
    current_batch.append(fpath)
    current_size += size

if current_batch:
    batches.append(current_batch)

out_dir = Path("/tmp/push_batches")
out_dir.mkdir(exist_ok=True)

for i, batch in enumerate(batches, 1):
    batch_data = []
    for fpath in batch:
        full_path = PROJECT / fpath
        content = full_path.read_text(encoding="utf-8", errors="replace")
        batch_data.append({"path": fpath, "content": content})
    
    out_file = out_dir / f"batch_{i:02d}.json"
    out_file.write_text(json.dumps(batch_data, ensure_ascii=False))
    
    total_size = sum(len(f["content"]) for f in batch_data)
    print(f"Batch {i}: {len(batch_data)} files, {total_size:,} bytes")
    for f in batch_data:
        print(f"  {f['path']}")

print(f"\nTotal batches: {len(batches)}")
