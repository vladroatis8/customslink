# =============================================================
# Dockerfile pentru document-service (cu Gemini API)
# Simplificat: fără Tesseract, fără OCR — Gemini citește PDF nativ
# =============================================================

FROM eclipse-temurin:17-jre

WORKDIR /app

# Creează directorul pentru uploads
RUN mkdir -p /app/uploads

# Copiază JAR-ul
COPY target/*.jar app.jar

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]
