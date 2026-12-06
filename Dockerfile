FROM node:22-bookworm-slim AS ocr
WORKDIR /ocrbuild
COPY setup-ocr.sh package.json ./
COPY frontend-tests ./frontend-tests
COPY src/main/resources/static/js ./src/main/resources/static/js
RUN npm test && npm run check
RUN sh setup-ocr.sh
FROM gradle:8.14-jdk21 AS build
WORKDIR /app
COPY --chown=gradle:gradle . .
COPY --from=ocr /ocrbuild/src/main/resources/static/ocr src/main/resources/static/ocr
RUN gradle --no-daemon test bootJar
FROM eclipse-temurin:21-jre
WORKDIR /app
RUN groupadd -r app && useradd -r -g app app
COPY --from=build /app/build/libs/satindex-1.0.0.jar app.jar
USER app
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=60 -XX:+ExitOnOutOfMemoryError"
EXPOSE 8080
ENTRYPOINT ["java","-jar","app.jar"]
