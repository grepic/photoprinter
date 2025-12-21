#!/bin/bash

# Wait for MinIO to be ready
echo "Waiting for MinIO..."
until curl -f http://localhost:9000/minio/health/live; do
    sleep 2
done

echo "MinIO is ready!"

# Create bucket using mc (MinIO Client)
docker run --rm --network snapprint-network \
    --entrypoint /bin/sh \
    minio/mc -c "
    mc alias set myminio http://minio:9000 minioadmin minioadmin123
    mc mb myminio/snapprint
    mc anonymous set download myminio/snapprint
    echo 'Bucket created successfully!'
"
