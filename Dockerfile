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
    curl

# Install Drogon (Use -j2 to avoid OOM memory limit during compilation)
RUN git clone --recursive https://github.com/drogonframework/drogon.git /tmp/drogon && \
    cd /tmp/drogon && \
    mkdir build && cd build && \
    cmake .. -DCMAKE_BUILD_TYPE=Release -DBUILD_TESTING=OFF && \
    make -j2 && \
    make install && \
    rm -rf /tmp/drogon

WORKDIR /app
COPY . .

RUN mkdir -p build && cd build && \
    cmake .. -DCMAKE_BUILD_TYPE=Release && \
    make -j2

# Stage 2: Production Minimal Runtime Image
FROM ubuntu:22.04

RUN apt-get update && apt-get install -y \
    libjsoncpp25 \
    libssl3 \
    libpq5 \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=builder /app/build/taskflow /app/taskflow
COPY --from=builder /app/config /app/config
COPY --from=builder /app/public /app/public

EXPOSE 8080

CMD ["/app/taskflow"]
