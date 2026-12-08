# syntax=docker/dockerfile:1
# All-in-one production image (React SPA + Quarkus Backend) for Render / single-service PaaS

FROM node:22-alpine AS frontend
WORKDIR /frontend

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

FROM maven:3.9.9-eclipse-temurin-17 AS backend
WORKDIR /src

COPY backend/pom.xml ./pom.xml
RUN mvn -B -ntp dependency:go-offline

COPY backend/src ./src
COPY --from=frontend /frontend/dist ./src/main/resources/META-INF/resources
RUN mvn -B -ntp package -DskipTests

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app

RUN addgroup -S app && adduser -S app -G app

COPY --from=backend --chown=app:app /src/target/quarkus-app/lib/ ./lib/
COPY --from=backend --chown=app:app /src/target/quarkus-app/*.jar ./
COPY --from=backend --chown=app:app /src/target/quarkus-app/app/ ./app/
COPY --from=backend --chown=app:app /src/target/quarkus-app/quarkus/ ./quarkus/

USER app
EXPOSE 8080

ENV JAVA_OPTS="-XX:MaxRAMPercentage=70.0 -XX:+UseG1GC -Djava.security.egd=file:/dev/./urandom"

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD sh -c 'wget -qO- "http://127.0.0.1:${PORT:-8080}/q/health/ready" >/dev/null || exit 1'

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar quarkus-run.jar"]
