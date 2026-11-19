# Stage 1: Build C++ Application
FROM ubuntu:22.04 AS builder

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y \
    build-essential \
    cmake \
    git \
    libjsoncpp-dev \
    uuid-dev \
    zlib1g-dev \
    openssl \
    libssl-dev \
    libpq-dev \
    postgresql-client \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install Drogon (Hugging Face Spaces Free CPU provides 16GB RAM & 2 vCPU)
RUN git clone --depth 1 --recursive https://github.com/drogonframework/drogon.git /tmp/drogon && \
    cd /tmp/drogon && \
    mkdir build && cd build && \
    cmake .. -DCMAKE_BUILD_TYPE=Release -DBUILD_TESTING=OFF && \
    make -j$(nproc) && \
    make install && \
    rm -rf /tmp/drogon

WORKDIR /app
COPY . .

RUN mkdir -p build && cd build && \
    cmake .. -DCMAKE_BUILD_TYPE=Release && \
    make -j$(nproc)

# Stage 2: Production Minimal Runtime Image (Hugging Face Spaces Compatible)
FROM ubuntu:22.04

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y \
    libjsoncpp25 \
    libssl3 \
    libpq5 \
    ca-certificates \
    python3 \
    && rm -rf /var/lib/apt/lists/*

# Hugging Face Spaces runs containers as UID 1000
RUN useradd -m -u 1000 user

WORKDIR /app

COPY --from=builder /app/build/taskflow /app/taskflow
COPY --from=builder /app/config /app/config
COPY --from=builder /app/public /app/public
COPY --from=builder /app/entrypoint.sh /app/entrypoint.sh

RUN mkdir -p /app/uploads && \
    chmod +x /app/entrypoint.sh && \
    chown -R user:user /app

USER user

ENV PORT=7860
EXPOSE 7860

ENTRYPOINT ["/app/entrypoint.sh"]
