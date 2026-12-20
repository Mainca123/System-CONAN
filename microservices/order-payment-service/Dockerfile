FROM --platform=$BUILDPLATFORM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /build
COPY pom.xml .
COPY common-lib/pom.xml common-lib/pom.xml
COPY identity-service/pom.xml identity-service/pom.xml
COPY catalog-service/pom.xml catalog-service/pom.xml
COPY order-payment-service/pom.xml order-payment-service/pom.xml
COPY common-lib/src common-lib/src
COPY order-payment-service/src order-payment-service/src
RUN mvn -B -pl order-payment-service -am -Dmaven.test.skip=true package

FROM eclipse-temurin:17-jre-jammy
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build --chown=10001:10001 /build/order-payment-service/target/quarkus-app/ ./
USER 10001:10001
EXPOSE 8083
ENTRYPOINT ["java", "-jar", "quarkus-run.jar"]
