FROM gradle:8.14-jdk21 AS build

WORKDIR /app

COPY settings.gradle build.gradle gradle.properties ./
COPY gradle gradle
COPY src src

RUN gradle clean bootJar -x test --no-daemon

FROM eclipse-temurin:21-jre-alpine

WORKDIR /app

COPY --from=build /app/build/libs/messenger-service-0.0.1-SNAPSHOT.jar app.jar

EXPOSE 8081
ENTRYPOINT ["java", "-jar", "app.jar"]
