# syntax=docker/dockerfile:1

FROM maven:3.9.9-eclipse-temurin-21 AS builder
WORKDIR /workspace

COPY backend/pom.xml ./pom.xml
RUN mvn -B dependency:go-offline

COPY backend/src ./src
RUN mvn -B package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl fontconfig \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system enterpriseone \
    && useradd --system --gid enterpriseone --home /app enterpriseone

COPY --from=builder /workspace/target/*.jar app.jar
RUN chown -R enterpriseone:enterpriseone /app

USER enterpriseone
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=45s --retries=3 \
  CMD curl -fsS http://localhost:8080/api/v1/health || exit 1

ENTRYPOINT ["java", "-Djava.awt.headless=true", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar"]
