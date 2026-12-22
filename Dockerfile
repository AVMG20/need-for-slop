# syntax=docker/dockerfile:1

# 1. Client: bun builds web/ into web/dist.
FROM oven/bun:1.4 AS web
WORKDIR /app/web
COPY web/package.json web/bun.lock ./
RUN bun install --frozen-lockfile
COPY web/ ./
RUN bun run build

# 2. Server: static Go binary with the client embedded.
FROM golang:1.26 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
COPY --from=web /app/web/dist ./web/dist
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/nitrorush . && mkdir -p /out/data

# 3. Runtime: distroless, nonroot, SQLite in /data.
FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/nitrorush /nitrorush
COPY --from=build --chown=nonroot:nonroot /out/data /data
ENV DATA_DIR=/data \
    APP_ENV=production \
    DEV_LOGIN=false \
    PORT=8080
EXPOSE 8080
USER nonroot:nonroot
ENTRYPOINT ["/nitrorush"]
